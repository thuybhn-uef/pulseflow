import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { HmacSessionSigner, ScryptPasswordHasher } from '../../../backend/src/infrastructure/auth/crypto.js';
import { parseCookies, serializeCookie } from '../../../backend/src/bff/cookies.js';

afterEach(() => vi.unstubAllEnvs());

describe('scrypt passwords', () => {
  const hasher = new ScryptPasswordHasher();
  it('uses independent 16-byte salts and never stores a plaintext password', () => {
    const first = hasher.hash('correct horse battery');
    const second = hasher.hash('correct horse battery');
    expect(first).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    expect(first).not.toContain('correct horse battery');
    expect(first).not.toBe(second);
    expect(hasher.verify('correct horse battery', first)).toBe(true);
    expect(hasher.verify('wrong password', first)).toBe(false);
  });
  it('supports Unicode and the 128-character upper boundary', () => {
    const password = 'ấ'.repeat(128);
    expect(hasher.verify(password, hasher.hash(password))).toBe(true);
  });
  it.each(['', 'plain-password', 'scrypt$bad$bad', `scrypt$${'0'.repeat(32)}$00`, `scrypt$${'g'.repeat(32)}$${'0'.repeat(128)}`])('rejects malformed hashes %s without throwing', hash => {
    expect(hasher.verify('password', hash)).toBe(false);
  });
});

describe('HMAC session and OAuth state signing', () => {
  let now = new Date('2026-12-07T12:00:00Z');
  const signer = () => new HmacSessionSigner({ secret: 'test-secret', now: () => now });
  it('round trips authenticated and guest identities', () => {
    for (const session of [{ userId: 'user-1', isGuest: false }, { userId: 'guest_123', isGuest: true }]) {
      expect(signer().verifySession(signer().signSession(session))).toEqual(session);
    }
  });
  it('rejects payload/signature tampering and another signing secret', () => {
    const token = signer().signSession({ userId: 'user-1', isGuest: false });
    const [body, signature] = token.split('.');
    const tampered = Buffer.from(Buffer.from(body!, 'base64url').toString().replace('user-1', 'user-2')).toString('base64url');
    expect(signer().verifySession(`${tampered}.${signature}`)).toBeNull();
    expect(signer().verifySession(`${body}.${signature![0] === 'A' ? 'B' : 'A'}${signature!.slice(1)}`)).toBeNull();
    expect(new HmacSessionSigner({ secret: 'other-secret' }).verifySession(token)).toBeNull();
  });
  it.each(['', 'bad.cookie', 'a.b.c', '%bad', 'x'.repeat(5000)])('rejects malformed cookie %s', token => {
    expect(signer().verifySession(token)).toBeNull();
  });
  it('enforces 30-day sessions and 10-minute OAuth state expiry on the server', () => {
    now = new Date('2026-12-07T12:00:00Z');
    const session = signer().signSession({ userId: 'user-1', isGuest: false });
    const state = signer().signOAuthState({ state: 'nonce', provider: 'google', guestId: 'guest_1' });
    now = new Date(now.getTime() + 600_000);
    expect(signer().verifyOAuthState(state)).toBeNull();
    expect(signer().verifySession(session)).not.toBeNull();
    now = new Date('2027-01-06T12:00:00Z');
    expect(signer().verifySession(session)).toBeNull();
  });
  it('separates OAuth state and session token purposes', () => {
    const token = signer().signOAuthState({ state: 'nonce', provider: 'facebook', guestId: null });
    expect(signer().verifySession(token)).toBeNull();
    expect(signer().verifyOAuthState(token)).toEqual({ state: 'nonce', provider: 'facebook', guestId: null });
    expect(signer().verifyOAuthState(signer().signSession({ userId: 'user-1', isGuest: false }))).toBeNull();
  });
  it('validates signed session payload shapes and guest flags', () => {
    expect(signer().verifySession(signer().signSession({ userId: 'guest_1', isGuest: false }))).toBeNull();
    expect(signer().verifySession(signer().signSession({ userId: '', isGuest: false }))).toBeNull();
  });
  it('persists a generated development secret and reuses it after restart', () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('AUTH_SESSION_SECRET', '');
    const root = resolve('tests/.tmp');
    mkdirSync(root, { recursive: true });
    const directory = mkdtempSync(join(root, 'auth-secret-'));
    try {
      const secretPath = join(directory, '.session-secret');
      const first = new HmacSessionSigner({ secretPath });
      const token = first.signSession({ userId: 'user-1', isGuest: false });
      expect(readFileSync(secretPath, 'utf8').length).toBeGreaterThanOrEqual(32);
      expect(new HmacSessionSigner({ secretPath }).verifySession(token)?.userId).toBe('user-1');
    } finally {
      if (!directory.startsWith(root + sep)) throw new Error('Unsafe cleanup path');
      rmSync(directory, { recursive: true });
    }
  });
  it('keeps in-memory secrets ephemeral and uses the configured env secret', () => {
    vi.stubEnv('AUTH_SESSION_SECRET', '');
    const first = new HmacSessionSigner({ inMemory: true });
    const token = first.signSession({ userId: 'user-1', isGuest: false });
    expect(new HmacSessionSigner({ inMemory: true }).verifySession(token)).toBeNull();
    vi.stubEnv('AUTH_SESSION_SECRET', 'environment-secret');
    const configured = new HmacSessionSigner({ inMemory: true });
    expect(new HmacSessionSigner({ secret: 'environment-secret' }).verifySession(configured.signSession({ userId: 'user-1', isGuest: false }))).not.toBeNull();
  });
});

describe('cookie utilities', () => {
  it('parses values with equals signs and ignores malformed encoding and duplicate keys', () => {
    const cookies = parseCookies('pf_session=abc%3Ddef; broken; pf_session=evil; bad=%QQ; __proto__=safe');
    expect(cookies.pf_session).toBe('abc=def');
    expect(cookies.bad).toBeUndefined();
    expect(cookies.__proto__).toBe('safe');
    expect(Object.getPrototypeOf(cookies)).toBeNull();
    expect(Object.keys(parseCookies(undefined))).toEqual([]);
  });
  it('serializes session security flags and clears cookies with Max-Age=0', () => {
    expect(serializeCookie('pf_session', 'signed.value', 2_592_000, true)).toBe('pf_session=signed.value; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000; Secure');
    expect(serializeCookie('pf_session', '', 0, false)).toBe('pf_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    expect(() => serializeCookie('bad\r\nname', '', 0, false)).toThrow();
  });
});

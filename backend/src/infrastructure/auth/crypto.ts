import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AuthSession, OAuthState } from '../../domain/entities/auth.js';
import type { IPasswordHasher, ISessionSigner } from '../../domain/ports/auth.js';

export class ScryptPasswordHasher implements IPasswordHasher {
  hash(password: string): string {
    const salt = randomBytes(16);
    return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
  }
  verify(password: string, hash: string): boolean {
    const match = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(hash);
    if (!match) return false;
    const expected = Buffer.from(match[2]!, 'hex');
    return timingSafeEqual(scryptSync(password, Buffer.from(match[1]!, 'hex'), expected.length), expected);
  }
}

export const DEFAULT_SECRET_PATH = fileURLToPath(new URL('../../../data/.session-secret', import.meta.url));

export function resolveSessionSecret(inMemory: boolean, secretPath = DEFAULT_SECRET_PATH): string {
  if (process.env.AUTH_SESSION_SECRET) return process.env.AUTH_SESSION_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SESSION_SECRET must be configured in production');
  const generated = randomBytes(32).toString('base64url');
  if (inMemory) return generated;
  mkdirSync(dirname(secretPath), { recursive: true });
  try { writeFileSync(secretPath, generated, { flag: 'wx', mode: 0o600 }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  const secret = readFileSync(secretPath, 'utf8').trim();
  if (!secret) throw new Error('Session secret file is empty');
  return secret;
}

export class HmacSessionSigner implements ISessionSigner {
  private readonly secret: string;
  constructor(options: { secret?: string; inMemory?: boolean; secretPath?: string; now?: () => Date } = {}) {
    this.secret = options.secret ?? resolveSessionSecret(options.inMemory ?? false, options.secretPath ?? DEFAULT_SECRET_PATH);
    this.now = options.now ?? (() => new Date());
  }
  private readonly now: () => Date;
  private sign(payload: object, purpose: string, maxAge: number): string {
    const encoded = Buffer.from(JSON.stringify({ payload, purpose, expiresAt: this.now().getTime() + maxAge * 1000 })).toString('base64url');
    return `${encoded}.${createHmac('sha256', this.secret).update(encoded).digest('base64url')}`;
  }
  private verify(value: string, purpose: string): unknown {
    if (value.length > 4096) return null;
    const match = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/.exec(value);
    if (!match) return null;
    const expected = createHmac('sha256', this.secret).update(match[1]!).digest('base64url');
    if (!timingSafeEqual(Buffer.from(match[2]!), Buffer.from(expected))) return null;
    try {
      const parsed = JSON.parse(Buffer.from(match[1]!, 'base64url').toString('utf8'));
      return parsed && parsed.purpose === purpose && Number.isFinite(parsed.expiresAt) && parsed.expiresAt > this.now().getTime() ? parsed.payload : null;
    } catch { return null; }
  }
  signSession(session: AuthSession): string { return this.sign(session, 'session', 2_592_000); }
  verifySession(value: string): AuthSession | null {
    const payload = this.verify(value, 'session') as Partial<AuthSession> | null;
    return payload && typeof payload.userId === 'string' && payload.userId.length > 0 && payload.userId.length <= 200 && typeof payload.isGuest === 'boolean'
      && payload.isGuest === payload.userId.startsWith('guest_') ? payload as AuthSession : null;
  }
  signOAuthState(state: OAuthState): string { return this.sign(state, 'oauth_state', 600); }
  verifyOAuthState(value: string): OAuthState | null {
    const payload = this.verify(value, 'oauth_state') as Partial<OAuthState> | null;
    return payload && typeof payload.state === 'string' && payload.state.length > 0 && (payload.provider === 'google' || payload.provider === 'facebook')
      && (payload.guestId === null || (typeof payload.guestId === 'string' && payload.guestId.startsWith('guest_'))) ? payload as OAuthState : null;
  }
}

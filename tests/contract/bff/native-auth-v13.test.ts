import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { HmacSessionSigner } from '../../../backend/src/infrastructure/auth/crypto.js';

let app: ReturnType<typeof buildApp>;
let now: Date;
const secret = 'v13-native-auth-contract-secret';
beforeEach(() => {
  now = new Date('2026-12-08T12:00:00.000Z');
  app = buildApp({ databasePath: ':memory:', seed: false, sessionSecret: secret, clock: { now: () => now },
    emailSender: { getDeliveryInfo: () => ({ configured: false, provider: 'dev_preview' }),
      send: async () => ({ delivery: 'dev_preview', provider: 'dev_preview' }) } });
});
afterEach(async () => { await app.close(); });

function sessionCookie(response: { headers: Record<string, unknown> }): string {
  const raw = response.headers['set-cookie'];
  const cookies = Array.isArray(raw) ? raw : [raw];
  return String(cookies.find(cookie => String(cookie).startsWith('pf_session='))).split(';')[0]!;
}
async function member(email = 'native@example.com') {
  const registered = await app.inject({ method: 'POST', url: '/bff/v1/auth/register',
    payload: { name: 'Native Member', email, password: 'Password123!' } });
  expect(registered.statusCode).toBe(201);
  const verified = await app.inject({ method: 'POST', url: '/bff/v1/auth/verify-email',
    payload: { email, code: registered.json().data.devPreviewCode } });
  expect(verified.statusCode).toBe(200);
  const data = verified.json().data;
  expect(data.accessToken).toEqual(expect.any(String));
  expect(sessionCookie(verified)).toBe(`pf_session=${data.accessToken}`);
  expect(String(verified.headers['set-cookie'])).toContain('HttpOnly');
  return { ...data, cookie: sessionCookie(verified) };
}

describe('V13 iOS native Bearer sessions', () => {
  it('returns the signed member token from verification and login and uses it without a guest cookie on all native routes', async () => {
    const verified = await member();
    const login = await app.inject({ method: 'POST', url: '/bff/v1/auth/login',
      payload: { email: verified.user.email, password: 'Password123!' } });
    expect(login.statusCode).toBe(200);
    const data = login.json().data;
    expect(data).toMatchObject({ user: verified.user, mergedFromGuest: false, dashboard: expect.any(Object), liveActivity: expect.any(Object) });
    expect(sessionCookie(login)).toBe(`pf_session=${data.accessToken}`);
    const headers = { authorization: `Bearer ${data.accessToken}` };
    const me = await app.inject({ method: 'GET', url: '/bff/v1/auth/me', headers });
    expect(me.json().data).toMatchObject({ authenticated: true, isGuest: false, user: verified.user });
    expect(me.headers['set-cookie']).toBeUndefined();
    const poured = await app.inject({ method: 'POST', url: '/bff/v1/intakes', headers, payload: { drinkType: 'water', volumeMl: 250 } });
    expect(poured.statusCode).toBe(201);
    expect(poured.headers['set-cookie']).toBeUndefined();
    const dashboard = await app.inject({ method: 'GET', url: '/bff/v1/dashboard', headers });
    expect(dashboard.statusCode).toBe(200);
    expect(dashboard.json().data.recentIntakes).toEqual([poured.json().data.intake]);
    const exported = await app.inject({ method: 'GET', url: '/bff/v1/auth/export', headers });
    expect(exported.statusCode).toBe(200);
    expect(exported.json().data.intakes).toEqual([poured.json().data.intake]);
    expect(exported.headers['set-cookie']).toBeUndefined();
    const deleted = await app.inject({ method: 'DELETE', url: '/bff/v1/auth/account', headers });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json().data).toEqual({ deleted: true });
    const staleMe = await app.inject({ method: 'GET', url: '/bff/v1/auth/me', headers });
    expect(staleMe.json().data).toMatchObject({ authenticated: false, isGuest: true, user: null });
    for (const [method, url] of [['GET', '/bff/v1/auth/export'], ['DELETE', '/bff/v1/auth/account']] as const) {
      expect((await app.inject({ method, url, headers })).statusCode).toBe(401);
    }
    const staleDashboard = await app.inject({ method: 'GET', url: '/bff/v1/dashboard', headers });
    expect(staleDashboard.json().data.recentIntakes).toEqual([]);
  });

  it('prioritizes Bearer over a different member cookie and dev identity, and falls back to cookie for invalid Bearer', async () => {
    const first = await member();
    const second = await member('second@example.com');
    const headers = { authorization: `Bearer ${first.accessToken}`, cookie: second.cookie, 'x-user-id': 'dev-user' };
    const prioritized = await app.inject({ method: 'GET', url: '/bff/v1/auth/me', headers });
    expect(prioritized.json().data.user.id).toBe(first.user.id);
    expect(prioritized.headers['set-cookie']).toBeUndefined();
    const fallback = await app.inject({ method: 'GET', url: '/bff/v1/auth/me', headers: { ...headers, authorization: 'Bearer invalid' } });
    expect(fallback.json().data.user.id).toBe(second.user.id);
    expect(fallback.headers['set-cookie']).toBeUndefined();
  });

  it.each(['Bearer invalid', 'Basic invalid', 'Bearer', 'Bearer invalid trailing'])(
    'does not authorize a member export or account deletion with %s', async authorization => {
      for (const [method, url] of [['GET', '/bff/v1/auth/export'], ['DELETE', '/bff/v1/auth/account']] as const) {
        const response = await app.inject({ method, url, headers: { authorization } });
        expect(response.statusCode).toBe(401);
        expect(response.json()).toMatchObject({ ok: false, data: null, error: { code: 'UNAUTHORIZED' } });
      }
    });

  it('rejects a valid signed token for a nonexistent member, but accepts a signed guest token without setting cookies', async () => {
    const signer = new HmacSessionSigner({ secret, now: () => now });
    const memberToken = signer.signSession({ userId: 'missing', isGuest: false });
    expect((await app.inject({ method: 'GET', url: '/bff/v1/auth/export', headers: { authorization: `Bearer ${memberToken}` } })).statusCode).toBe(401);
    const guestToken = signer.signSession({ userId: 'guest_native', isGuest: true });
    const response = await app.inject({ method: 'GET', url: '/bff/v1/auth/me', headers: { authorization: `Bearer ${guestToken}` } });
    expect(response.json().data).toMatchObject({ guestId: 'guest_native', isGuest: true });
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('rejects expired member tokens', async () => {
    const account = await member();
    now = new Date(now.getTime() + 31 * 86_400_000);
    const response = await app.inject({ method: 'GET', url: '/bff/v1/auth/export', headers: { authorization: `Bearer ${account.accessToken}` } });
    expect(response.statusCode).toBe(401);
  });

  it('permits Authorization in CORS preflights', async () => {
    const response = await app.inject({ method: 'OPTIONS', url: '/bff/v1/auth/export', headers: {
      origin: 'http://localhost:3000', 'access-control-request-method': 'GET', 'access-control-request-headers': 'Authorization' } });
    expect(response.statusCode).toBe(204);
    expect(response.headers['access-control-allow-headers']?.toLowerCase().split(',').map(value => value.trim())).toContain('authorization');
  });
});

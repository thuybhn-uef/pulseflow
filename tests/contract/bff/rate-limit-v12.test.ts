import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';

const apps: ReturnType<typeof buildApp>[] = [];
afterEach(async () => { await Promise.all(apps.splice(0).map(app => app.close())); });
function create(rateLimit?: Parameters<typeof buildApp>[0]) {
  const app = buildApp({ databasePath: ':memory:', seed: false, sessionSecret: 'v12-rate-limit-test-secret', ...rateLimit });
  apps.push(app);
  return app;
}

describe('V12 rate limiting HTTP contract', () => {
  it('shares the auth bucket across all six auth endpoints and returns the standard 429 envelope', async () => {
    const app = create({ rateLimit: { authMax: 6 } });
    for (const endpoint of ['register', 'login', 'verify-email', 'resend-verification', 'forgot-password', 'reset-password']) {
      const response = await app.inject({ method: 'POST', url: `/bff/v1/auth/${endpoint}`, payload: {} });
      expect(response.statusCode).toBe(400);
      expect(response.headers['x-ratelimit-limit']).toBe('6');
      expect(response.headers['x-ratelimit-reset']).toMatch(/^\d+$/);
    }
    const blocked = await app.inject({ method: 'POST', url: '/bff/v1/auth/login', payload: {} });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers['x-ratelimit-remaining']).toBe('0');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.json()).toMatchObject({ ok: false, data: null, meta: { layer: 'bff', version: 'v1' },
      error: { code: 'RATE_LIMITED', message: 'Too many requests, please slow down',
        details: [{ retryAfterSec: Number(blocked.headers['retry-after']) }] } });
  });

  it('counts POST, PATCH and DELETE together in the write bucket', async () => {
    const app = create({ rateLimit: { writeMax: 3 } });
    const post = await app.inject({ method: 'POST', url: '/bff/v1/auth/logout' });
    expect(post.statusCode).toBe(200);
    expect(post.headers['x-ratelimit-remaining']).toBe('2');
    const patch = await app.inject({ method: 'PATCH', url: '/bff/v1/settings', payload: {} });
    expect(patch.headers['x-ratelimit-remaining']).toBe('1');
    const deletion = await app.inject({ method: 'DELETE', url: '/bff/v1/auth/account' });
    expect(deletion.statusCode).toBe(401);
    expect(deletion.headers['x-ratelimit-remaining']).toBe('0');
    const blocked = await app.inject({ method: 'POST', url: '/bff/v1/auth/logout' });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe('RATE_LIMITED');
  });

  it('limits reads, exempts health with a query string, and resets using a fake clock', async () => {
    let now = new Date('2026-12-08T00:00:00Z');
    const app = create({ rateLimit: { readMax: 1 }, clock: { now: () => now } });
    const read = await app.inject('/bff/v1/auth/me');
    expect(read.statusCode).toBe(200);
    expect(read.headers['x-ratelimit-remaining']).toBe('0');
    const blocked = await app.inject('/bff/v1/landing');
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers['retry-after']).toBe('60');
    expect(blocked.headers['x-ratelimit-reset']).toBe(String(now.getTime() / 1000 + 60));
    for (let n = 0; n < 3; n++) {
      const health = await app.inject('/bff/v1/health?probe=1');
      expect(health.statusCode).toBe(200);
      expect(health.headers['x-ratelimit-limit']).toBeUndefined();
    }
    now = new Date(now.getTime() + 60_000);
    expect((await app.inject('/bff/v1/auth/me')).statusCode).toBe(200);
  });

  it('uses production defaults when explicitly enabled and stays disabled for memory databases otherwise', async () => {
    const enabled = create({ rateLimit: true });
    const disabled = create();
    for (let n = 0; n < 16; n++) {
      const checked = await enabled.inject({ method: 'POST', url: '/bff/v1/auth/login', payload: {} });
      expect(checked.statusCode).toBe(n < 15 ? 400 : 429);
      expect(checked.headers['x-ratelimit-limit']).toBe('15');
      const unchecked = await disabled.inject({ method: 'POST', url: '/bff/v1/auth/login', payload: {} });
      expect(unchecked.statusCode).toBe(400);
      expect(unchecked.headers['x-ratelimit-limit']).toBeUndefined();
    }
    expect((await enabled.inject('/bff/v1/auth/me')).headers['x-ratelimit-limit']).toBe('180');
    expect((await enabled.inject({ method: 'POST', url: '/bff/v1/auth/logout' })).headers['x-ratelimit-limit']).toBe('60');
  });

  it('shares the anonymous scope despite new guest cookies and isolates IP and member scope', async () => {
    const app = create({ rateLimit: { readMax: 1 } });
    const first = await app.inject({ url: '/bff/v1/auth/me', remoteAddress: '192.0.2.1' });
    const cookie = String(first.headers['set-cookie']).split(';')[0]!;
    expect((await app.inject({ url: '/bff/v1/auth/me', remoteAddress: '192.0.2.1', headers: { cookie } })).statusCode).toBe(429);
    expect((await app.inject({ url: '/bff/v1/auth/me', remoteAddress: '192.0.2.1' })).statusCode).toBe(429);
    expect((await app.inject({ url: '/bff/v1/auth/me', remoteAddress: '192.0.2.2' })).statusCode).toBe(200);
    expect((await app.inject({ url: '/bff/v1/auth/me', remoteAddress: '192.0.2.1', headers: { 'x-user-id': 'member-1' } })).statusCode).toBe(200);
  });
});

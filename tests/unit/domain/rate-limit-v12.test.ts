import { afterEach, describe, expect, it, vi } from 'vitest';
import { RateLimiter } from '../../../backend/src/bff/rate-limit.js';

afterEach(() => vi.unstubAllEnvs());

describe('V12 bounded fixed-window rate limiter', () => {
  it('resets exactly at the expiry using an injected clock', () => {
    let now = 100_000;
    const limiter = new RateLimiter({ authMax: 2, windowMs: 1000 }, () => now);
    expect(limiter.check('auth', '127.0.0.1', 'guest')).toMatchObject({ allowed: true, remaining: 1, reset: 101 });
    expect(limiter.check('auth', '127.0.0.1', 'guest')).toMatchObject({ allowed: true, remaining: 0 });
    expect(limiter.check('auth', '127.0.0.1', 'guest')).toMatchObject({ allowed: false, retryAfterSec: 1 });
    now = 100_999;
    expect(limiter.check('auth', '127.0.0.1', 'guest').allowed).toBe(false);
    now = 101_000;
    expect(limiter.check('auth', '127.0.0.1', 'guest')).toMatchObject({ allowed: true, remaining: 1, reset: 102 });
  });

  it('isolates all three buckets, IPs, and member scopes', () => {
    const limiter = new RateLimiter({ authMax: 1, writeMax: 1, readMax: 1 });
    expect(limiter.check('auth', 'ip1', 'member1').allowed).toBe(true);
    expect(limiter.check('auth', 'ip1', 'member1').allowed).toBe(false);
    expect(limiter.check('write', 'ip1', 'member1').allowed).toBe(true);
    expect(limiter.check('read', 'ip1', 'member1').allowed).toBe(true);
    expect(limiter.check('auth', 'ip2', 'member1').allowed).toBe(true);
    expect(limiter.check('auth', 'ip1', 'member2').allowed).toBe(true);
  });

  it('prunes expired keys and rejects new scopes when storage is saturated', () => {
    let now = 0;
    const limiter = new RateLimiter({ maxEntries: 2, authMax: 1, windowMs: 1000 }, () => now);
    limiter.check('auth', 'ip', 'one');
    limiter.check('auth', 'ip', 'two');
    expect(limiter.check('auth', 'ip', 'three').allowed).toBe(false);
    expect(limiter.size).toBe(2);
    expect(limiter.check('auth', 'ip', 'one').allowed).toBe(false);
    now = 1000;
    expect(limiter.check('auth', 'ip', 'three').allowed).toBe(true);
    expect(limiter.size).toBe(1);
  });

  it('caps storage at 20,000 entries even if configured higher', () => {
    const limiter = new RateLimiter({ maxEntries: 100_000 }, () => 0);
    for (let n = 0; n < 20_001; n++) limiter.check('read', 'ip', String(n));
    expect(limiter.size).toBe(20_000);
    expect(limiter.check('read', 'ip', 'overflow').allowed).toBe(false);
  });

  it('reads environment overrides and rejects invalid configuration', () => {
    vi.stubEnv('RATE_LIMIT_AUTH_MAX', '3');
    vi.stubEnv('RATE_LIMIT_WRITE_MAX', '4');
    vi.stubEnv('RATE_LIMIT_READ_MAX', '5');
    expect(new RateLimiter().config).toMatchObject({ authMax: 3, writeMax: 4, readMax: 5, windowMs: 60_000 });
    expect(new RateLimiter({ authMax: NaN, writeMax: -1, readMax: 0, windowMs: Infinity }).config)
      .toMatchObject({ authMax: 15, writeMax: 60, readMax: 180, windowMs: 60_000 });
  });
});

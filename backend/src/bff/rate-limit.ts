import type { FastifyInstance } from 'fastify';
import { RateLimitError } from '../domain/entities/auth.js';
import type { Clock } from '../domain/ports/repositories.js';

export interface RateLimitConfig {
  authMax: number;
  writeMax: number;
  readMax: number;
  windowMs: number;
  maxEntries: number;
}
type Bucket = 'auth' | 'write' | 'read';
interface Window { count: number; resetAt: number }

export function positiveInteger(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
}

/** Fixed windows with bounded storage; saturation rejects new keys rather than evicting live limits. */
export class RateLimiter {
  readonly config: RateLimitConfig;
  private readonly windows = new Map<string, Window>();
  private nextPruneAt = 0;

  constructor(config: Partial<RateLimitConfig> = {}, private readonly now: () => number = Date.now) {
    this.config = {
      authMax: positiveInteger(config.authMax ?? process.env.RATE_LIMIT_AUTH_MAX, 15),
      writeMax: positiveInteger(config.writeMax ?? process.env.RATE_LIMIT_WRITE_MAX, 60),
      readMax: positiveInteger(config.readMax ?? process.env.RATE_LIMIT_READ_MAX, 180),
      windowMs: positiveInteger(config.windowMs, 60_000),
      maxEntries: Math.min(20_000, positiveInteger(config.maxEntries, 20_000)),
    };
  }

  get size(): number { return this.windows.size; }

  check(bucket: Bucket, clientIp: string, sessionScope: string) {
    const now = this.now();
    if (now >= this.nextPruneAt) {
      for (const [key, value] of this.windows) if (value.resetAt <= now) this.windows.delete(key);
      this.nextPruneAt = now + Math.min(1000, this.config.windowMs);
    }
    const key = JSON.stringify([bucket, clientIp, sessionScope]);
    let window = this.windows.get(key);
    if (window && window.resetAt <= now) { this.windows.delete(key); window = undefined; }
    const limit = this.config[`${bucket}Max`];
    if (!window && this.windows.size < this.config.maxEntries) {
      window = { count: 0, resetAt: now + this.config.windowMs };
      this.windows.set(key, window);
    }
    const allowed = window !== undefined && window.count < limit;
    if (allowed) window!.count++;
    const resetAt = window?.resetAt ?? now + this.config.windowMs;
    return { allowed, limit, remaining: window ? Math.max(0, limit - window.count) : 0,
      reset: Math.ceil(resetAt / 1000), retryAfterSec: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
  }
}

export function registerRateLimit(app: FastifyInstance, clock: Clock, config: Partial<RateLimitConfig>): void {
  const limiter = new RateLimiter(config, () => clock.now().getTime());
  app.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0]!;
    if (!path.startsWith('/bff/v1/') || (request.method === 'GET' && path === '/bff/v1/health')) return;
    let bucket: Bucket;
    if (request.method === 'POST' && /^\/bff\/v1\/auth\/(register|login|verify-email|resend-verification|forgot-password|reset-password)$/.test(path)) bucket = 'auth';
    else if (['POST', 'PATCH', 'DELETE'].includes(request.method)) bucket = 'write';
    else if (request.method === 'GET') bucket = 'read';
    else return;
    // Anonymous clients share a scope even when they discard or rotate guest cookies.
    const scope = request.authSession.isGuest ? 'guest' : request.authSession.userId;
    const result = limiter.check(bucket, request.ip, scope);
    reply.header('X-RateLimit-Limit', result.limit).header('X-RateLimit-Remaining', result.remaining)
      .header('X-RateLimit-Reset', result.reset);
    if (!result.allowed) {
      reply.header('Retry-After', result.retryAfterSec);
      throw new RateLimitError('Too many requests, please slow down', result.retryAfterSec);
    }
  });
}

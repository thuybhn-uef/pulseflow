import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../../backend/src/bff/app.js';
import { EmailSender } from '../../../backend/src/infrastructure/auth/email-sender.js';
import type { EmailMessage } from '../../../backend/src/domain/entities/auth.js';

function sessionCookie(res: { headers: Record<string, unknown> }): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
  const match = list.map(String).find(c => c.startsWith('pf_session='));
  return match ? match.split(';')[0]! : '';
}

describe('V5 Email OTP Verification & Forgot/Reset Password HTTP contract', () => {
  let app: FastifyInstance;
  let now: Date;
  let sentMessages: EmailMessage[];

  beforeEach(async () => {
    now = new Date('2026-12-07T08:00:00.000Z');
    sentMessages = [];
    app = buildApp({
      dbPath: ':memory:',
      clock: { now: () => now },
      sessionSecret: 'v5-contract-test-secret-32-chars-ok',
      allowDevPreview: true,
      emailSender: {
        getDeliveryInfo: () => ({ configured: false, provider: 'dev_preview' }),
        send: async msg => {
          sentMessages.push(msg);
          return { delivery: 'dev_preview', provider: 'dev_preview' };
        },
      },
    });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('enforces full Register -> 403 unverified Login -> 6-digit OTP Verify -> atomic Guest Otti merge', async () => {
    const me = await app.inject({ method: 'GET', url: '/bff/v1/auth/me' });
    expect(me.statusCode).toBe(200);
    expect(me.json().data.emailDelivery).toEqual({ configured: false, provider: 'dev_preview' });
    const guestCookie = sessionCookie(me);
    expect(guestCookie).toContain('pf_session=');

    // Log water as guest so Otti earns shells
    const poured = await app.inject({
      method: 'POST',
      url: '/bff/v1/intakes',
      headers: { cookie: guestCookie },
      payload: { drinkType: 'water', volumeMl: 250 },
    });
    expect(poured.statusCode).toBe(201);
    expect(poured.json().data.dashboard.companion.shells).toBe(25);

    // Register starts verification and preserves guest cookie (does not log in yet)
    const reg = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/register',
      headers: { cookie: guestCookie },
      payload: { name: 'Minh Otti', email: 'Minh@Example.com', password: 'Password123!' },
    });
    expect(reg.statusCode).toBe(201);
    const regData = reg.json().data;
    expect(regData).toMatchObject({
      verificationRequired: true,
      email: 'minh@example.com',
      expiresInSec: 600,
      cooldownSec: 60,
      delivery: 'dev_preview',
    });
    expect(regData.devPreviewCode).toMatch(/^\d{6}$/);
    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0]!.to).toBe('minh@example.com');

    // Login before verification returns 403 EMAIL_NOT_VERIFIED
    const unverifiedLogin = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/login',
      payload: { email: 'minh@example.com', password: 'Password123!' },
    });
    expect(unverifiedLogin.statusCode).toBe(403);
    expect(unverifiedLogin.json().error.code).toBe('EMAIL_NOT_VERIFIED');

    // Verify with wrong code returns 400
    const badCode = regData.devPreviewCode === '000000' ? '111111' : '000000';
    const wrongVerify = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/verify-email',
      headers: { cookie: guestCookie },
      payload: { email: 'minh@example.com', code: badCode },
    });
    expect(wrongVerify.statusCode).toBe(400);

    // Verify with real code activates account, sets real session cookie, and merges guest Otti
    const okVerify = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/verify-email',
      headers: { cookie: guestCookie },
      payload: { email: 'minh@example.com', code: regData.devPreviewCode },
    });
    expect(okVerify.statusCode).toBe(200);
    const verifyData = okVerify.json().data;
    expect(verifyData.mergedFromGuest).toBe(true);
    expect(verifyData.user).toMatchObject({ name: 'Minh Otti', email: 'minh@example.com', emailVerified: true });
    expect(verifyData.dashboard.hydration.effectiveHydrationMl).toBe(250);
    expect(verifyData.dashboard.companion.shells).toBe(25);
    const userCookie = sessionCookie(okVerify);
    expect(userCookie).toContain('pf_session=');

    // Re-registering a verified email returns 409 CONFLICT
    const dup = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/register',
      payload: { name: 'Other', email: 'minh@example.com', password: 'Password123!' },
    });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error.code).toBe('CONFLICT');
  });

  it('enforces resend cooldown (429 RATE_LIMITED) and 5-attempt OTP lockout', async () => {
    const reg = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/register',
      payload: { name: 'Rate Test', email: 'rate@example.com', password: 'Password123!' },
    });
    const code = reg.json().data.devPreviewCode as string;

    // Immediate resend fails with 429 RATE_LIMITED
    const tooSoon = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/resend-verification',
      payload: { email: 'rate@example.com' },
    });
    expect(tooSoon.statusCode).toBe(429);
    expect(tooSoon.json().error.code).toBe('RATE_LIMITED');

    // Advance 61s -> resend succeeds with fresh code
    now = new Date(now.getTime() + 61_000);
    const resent = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/resend-verification',
      payload: { email: 'rate@example.com' },
    });
    expect(resent.statusCode).toBe(200);
    const freshCode = resent.json().data.devPreviewCode as string;
    const wrongCode = freshCode === '999999' ? '888888' : '999999';

    // 5 failed attempts lock out the OTP even if the 6th uses the right code
    for (let i = 0; i < 5; i++) {
      const fail = await app.inject({
        method: 'POST',
        url: '/bff/v1/auth/verify-email',
        payload: { email: 'rate@example.com', code: wrongCode },
      });
      expect(fail.statusCode).toBe(400);
    }
    const locked = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/verify-email',
      payload: { email: 'rate@example.com', code: freshCode },
    });
    expect(locked.statusCode).toBe(400);
    expect(code).toMatch(/^\d{6}$/);
  });

  it('completes Forgot Password -> Reset Password and hides unknown emails cleanly', async () => {
    // Unknown email returns 200 without sending mail or leaking devPreviewCode
    const ghost = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/forgot-password',
      payload: { email: 'nobody@example.com' },
    });
    expect(ghost.statusCode).toBe(200);
    expect(ghost.json().data.devPreviewCode).toBeUndefined();
    expect(sentMessages).toHaveLength(0);

    // Register & verify real user
    const reg = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/register',
      payload: { name: 'Reset User', email: 'reset@example.com', password: 'OldPassword1!' },
    });
    await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/verify-email',
      payload: { email: 'reset@example.com', code: reg.json().data.devPreviewCode },
    });

    // Request password reset
    const forgot = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/forgot-password',
      payload: { email: 'reset@example.com' },
    });
    expect(forgot.statusCode).toBe(200);
    const resetCode = forgot.json().data.devPreviewCode as string;
    expect(resetCode).toMatch(/^\d{6}$/);

    // Reset password with OTP
    const reset = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/reset-password',
      payload: { email: 'reset@example.com', code: resetCode, newPassword: 'NewPassword2!' },
    });
    expect(reset.statusCode).toBe(200);
    expect(reset.json().data).toEqual({ reset: true });

    // Old password fails 401, new password succeeds 200
    const oldLogin = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/login',
      payload: { email: 'reset@example.com', password: 'OldPassword1!' },
    });
    expect(oldLogin.statusCode).toBe(401);

    const newLogin = await app.inject({
      method: 'POST',
      url: '/bff/v1/auth/login',
      payload: { email: 'reset@example.com', password: 'NewPassword2!' },
    });
    expect(newLogin.statusCode).toBe(200);
    expect(newLogin.json().data.user.email).toBe('reset@example.com');
  });

  it('EmailSender selects Resend, SMTP, or dev_preview accurately and sends Resend payload', async () => {
    const mockFetch = vi.fn(async () => new Response(JSON.stringify({ id: 'em_1' }), { status: 200 }));
    const resend = new EmailSender({ RESEND_API_KEY: 're_test_123', MAIL_FROM: 'PulseFlow <hi@pulseflow.app>' }, mockFetch as unknown as typeof fetch);
    expect(resend.getDeliveryInfo()).toEqual({ configured: true, provider: 'resend' });
    const res = await resend.send({ to: 'u@example.com', subject: 'Code', html: '<p>123456</p>', text: '123456' });
    expect(res).toEqual({ delivery: 'sent', provider: 'resend' });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const smtp = new EmailSender({ SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: '465', SMTP_USER: 'me@gmail.com', SMTP_PASS: 'apppass' });
    expect(smtp.getDeliveryInfo()).toEqual({ configured: true, provider: 'smtp' });

    const dev = new EmailSender({ NODE_ENV: 'test', MAIL_DEV_PREVIEW: 'false' });
    expect(dev.getDeliveryInfo()).toEqual({ configured: false, provider: 'dev_preview' });
    expect(await dev.send({ to: 'u@example.com', subject: 'Code', html: '<p>123456</p>', text: '123456' })).toEqual({ delivery: 'dev_preview', provider: 'dev_preview' });
  });
});

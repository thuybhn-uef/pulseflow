import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { openDatabase } from '../../../backend/src/infrastructure/db/database.js';
import { DATA_TABLES, rowCount, seedActivity, seedMember, seedOtp } from '../../support/v12-db.js';

let directory: string;
let app: ReturnType<typeof buildApp>;
let db: ReturnType<typeof openDatabase>;
const now = new Date('2026-12-08T12:00:00.000Z');
function cookie(response: { headers: Record<string, unknown> }): string {
  const raw = response.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : [String(raw)];
  return list.map(String).find(value => value.startsWith('pf_session='))!.split(';')[0]!;
}

beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'pulseflow-v12-account-'));
  const path = join(directory, 'test.sqlite');
  app = buildApp({ databasePath: path, seed: false, maintenance: false, clock: { now: () => now },
    sessionSecret: 'v12-account-deletion-test-secret', emailSender: {
      getDeliveryInfo: () => ({ configured: false, provider: 'dev_preview' }),
      send: async () => ({ delivery: 'dev_preview', provider: 'dev_preview' }),
    } });
  await app.ready();
  db = openDatabase(path);
});
afterEach(async () => { db.close(); await app.close(); rmSync(directory, { recursive: true, force: true }); });

describe('V12 DELETE /bff/v1/auth/account', () => {
  it('deletes a signed-in member and all data, clears the cookie, and invalidates the old session', async () => {
    const registered = await app.inject({ method: 'POST', url: '/bff/v1/auth/register',
      payload: { name: 'Member', email: 'member@example.com', password: 'valid password' } });
    expect(registered.statusCode).toBe(201);
    const verified = await app.inject({ method: 'POST', url: '/bff/v1/auth/verify-email',
      payload: { email: 'member@example.com', code: registered.json().data.devPreviewCode } });
    expect(verified.statusCode).toBe(200);
    const memberId = verified.json().data.user.id as string;
    const session = cookie(verified);
    seedActivity(db, memberId, now.toISOString());
    seedOtp(db, 'member-reset-otp', now.toISOString());
    db.prepare("INSERT INTO oauth_accounts VALUES ('oauth',?,'google','provider-id','member@example.com',?)")
      .run(memberId, now.toISOString());
    seedMember(db, 'other');
    seedActivity(db, 'other', now.toISOString());

    const response = await app.inject({ method: 'DELETE', url: '/bff/v1/auth/account', headers: { cookie: session } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ ok: true, data: { deleted: true }, error: null,
      meta: { timestamp: now.toISOString(), layer: 'bff', version: 'v1' } });
    expect(String(response.headers['set-cookie'])).toMatch(/^pf_session=;.*Max-Age=0(?:;|$)/);
    for (const table of DATA_TABLES) {
      expect(rowCount(db, table, memberId)).toBe(0);
      expect(rowCount(db, table, 'other')).toBe(1);
    }
    expect(db.prepare('SELECT id FROM users WHERE id = ?').get(memberId)).toBeUndefined();
    expect(db.prepare('SELECT * FROM oauth_accounts WHERE user_id = ?').get(memberId)).toBeUndefined();
    expect(db.prepare("SELECT * FROM email_otps WHERE email = 'member@example.com'").all()).toHaveLength(0);
    for (const headers of [{}, { cookie: session }]) {
      const me = await app.inject({ url: '/bff/v1/auth/me', headers });
      expect(me.statusCode).toBe(200);
      expect(me.json().data).toMatchObject({ authenticated: false, isGuest: true, user: null });
    }
    const staleDelete = await app.inject({ method: 'DELETE', url: '/bff/v1/auth/account', headers: { cookie: session } });
    expect(staleDelete.statusCode).toBe(401);
  });

  it('rejects guests with the standard 401 envelope and leaves their records intact', async () => {
    const me = await app.inject('/bff/v1/auth/me');
    const id = me.json().data.guestId as string;
    seedActivity(db, id, now.toISOString());
    const response = await app.inject({ method: 'DELETE', url: '/bff/v1/auth/account', headers: { cookie: cookie(me) } });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ ok: false, data: null,
      error: { code: 'UNAUTHORIZED', message: 'Sign in required to delete account', details: [] } });
    for (const table of DATA_TABLES) expect(rowCount(db, table, id)).toBe(1);
  });
});

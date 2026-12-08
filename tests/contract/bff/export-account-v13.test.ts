import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { HmacSessionSigner } from '../../../backend/src/infrastructure/auth/crypto.js';
import { openDatabase } from '../../../backend/src/infrastructure/db/database.js';
import { seedActivity, seedMember } from '../../support/v12-db.js';

const now = new Date('2026-12-08T12:00:00.000Z');
const secret = 'v13-export-contract-secret';
let app: ReturnType<typeof buildApp>;
let directory: string;
let db: ReturnType<typeof openDatabase>;
let token: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'pulseflow-v13-export-'));
  const databasePath = join(directory, 'test.sqlite');
  app = buildApp({ databasePath, seed: false, sessionSecret: secret, clock: { now: () => now }, maintenance: false, rateLimit: false });
  db = openDatabase(databasePath);
  seedMember(db, 'member');
  seedActivity(db, 'member', '2025-01-01T00:00:00.000Z');
  seedMember(db, 'other');
  seedActivity(db, 'other', now.toISOString());
  token = new HmacSessionSigner({ secret, now: () => now }).signSession({ userId: 'member', isGuest: false });
});
afterEach(async () => {
  await app.close();
  db.close();
  rmSync(directory, { recursive: true, force: true });
});

describe('V13 GET account export contract', () => {
  it.each(['bearer', 'cookie'])('exports all personal tables with attachment headers and a success envelope via %s', async method => {
    const headers = method === 'bearer' ? { authorization: `Bearer ${token}` } : { cookie: `pf_session=${token}` };
    const response = await app.inject({ method: 'GET', url: '/bff/v1/auth/export', headers });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-disposition']).toBe('attachment; filename=pulseflow-data.json');
    expect(response.headers['content-type']).toBe('application/json; charset=utf-8');
    const body = response.json();
    expect(body).toMatchObject({ ok: true, error: null, meta: { timestamp: now.toISOString(), layer: 'bff', version: 'v1' } });
    expect(Object.keys(body.data).sort()).toEqual(['exportedAt', 'user', 'settings', 'companion', 'progression',
      'intakes', 'eyeBreaks', 'focusSessions', 'dailyTasks'].sort());
    expect(body.data).toMatchObject({ exportedAt: now.toISOString(), user: { id: 'member', email: 'member@example.com', emailVerified: true },
      settings: { dailyWaterGoalMl: 2200 }, companion: { activeSpecies: 'sea_otter', dailyRewards: { '2025-01-01': { drink: 5 } } },
      progression: { currentStreak: 0, xp: 0, claimedQuests: {} },
      intakes: [{ id: 'member-intake', loggedAt: '2025-01-01T00:00:00.000Z' }],
      eyeBreaks: [{ id: 'member-eye', durationSec: 20 }], focusSessions: [{ id: 'member-focus', durationMin: 25 }],
      dailyTasks: [{ id: 'member-task', title: 'Code' }] });
    for (const key of ['intakes', 'eyeBreaks', 'focusSessions', 'dailyTasks']) expect(body.data[key]).toHaveLength(1);
    expect(body.data.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(body.data)).not.toContain('other@example.com');
  });

  it('returns a 401 error envelope for guests without an attachment header', async () => {
    const response = await app.inject({ method: 'GET', url: '/bff/v1/auth/export' });
    expect(response.statusCode).toBe(401);
    expect(response.headers['content-disposition']).toBeUndefined();
    expect(response.json()).toMatchObject({ ok: false, data: null,
      error: { code: 'UNAUTHORIZED', message: 'Sign in required to export account data', details: [] } });
  });
});

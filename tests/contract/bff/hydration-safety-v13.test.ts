import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';

let app: ReturnType<typeof buildApp>;
const now = new Date(2026, 11, 8, 12);
const headers = { 'x-user-id': 'safety-user' };
beforeEach(() => { app = buildApp({ databasePath: ':memory:', seed: false, clock: { now: () => now } }); });
afterEach(async () => { await app.close(); });
async function drink(volumeMl: number, loggedAt?: string) {
  const response = await app.inject({ method: 'POST', url: '/bff/v1/intakes', headers,
    payload: { drinkType: 'water', volumeMl, ...loggedAt ? { loggedAt } : {} } });
  expect(response.statusCode).toBe(201);
  return response.json().data;
}

describe('V13 hydration safety HTTP contract', () => {
  it('includes the complete safety contract on an empty dashboard and pauses rewards only above the hourly maximum', async () => {
    const empty = await app.inject({ method: 'GET', url: '/bff/v1/dashboard', headers });
    expect(empty.json().data.hydration.safety).toEqual({ minRecommendedMl: 1500, idealMinMl: 2000, idealMaxMl: 2500,
      hourlySafeMaxMl: 1000, dailyCautionMl: 3500, dailyHighRiskMl: 4500, lastHourVolumeMl: 0, status: 'ok', rewardPaused: false });
    const safe = await drink(1000);
    expect(safe.shellsEarned).toBe(5);
    const fast = await drink(20);
    expect(fast.shellsEarned).toBe(0);
    expect(fast.dashboard.hydration.safety).toMatchObject({ lastHourVolumeMl: 1020, status: 'pacing_fast', rewardPaused: true });
    expect(fast.dashboard.companion.shells).toBe(safe.dashboard.companion.shells);
    expect(fast.dashboard.recentIntakes).toHaveLength(2);
  });

  it('retains all honest records through daily caution and high risk with no further shell rewards', async () => {
    const earlier = new Date(2026, 11, 8, 8).toISOString();
    await drink(2000, earlier);
    const before = await drink(1250, earlier);
    const caution = await drink(250);
    expect(caution.shellsEarned).toBe(0);
    expect(caution.dashboard.hydration.safety).toMatchObject({ status: 'overhydration_caution', lastHourVolumeMl: 250 });
    const high = await drink(1000);
    expect(high.shellsEarned).toBe(0);
    expect(high.dashboard.hydration).toMatchObject({ rawVolumeMl: 4500, safety: { status: 'overhydration_high', rewardPaused: true } });
    expect(high.dashboard.recentIntakes).toHaveLength(4);
    expect(high.dashboard.companion.shells).toBe(before.dashboard.companion.shells);
  });
});

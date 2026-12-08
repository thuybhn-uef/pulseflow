import { describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { DEFAULT_SETTINGS } from '../../../backend/src/domain/entities/models.js';
import { bffContractContext } from '../../support/bff-contract.js';

const context = bffContractContext();
const { url, keys, envelope, dashboardShape, liveShape, synchronized } = context;

describe('all ten backward-compatible V2 BFF endpoints', () => {
  it('GET health reports all four layers including a real SQLite readiness probe', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/health') }));
    expect(data).toEqual({ status: 'healthy', database: 'ok', storage: { driver: 'sqlite', persistent: false, maintenanceEnabled: false }, service: 'pulseflow-bff', layers: { bff: 'ready', application: 'ready', domain: 'ready', infrastructure: 'sqlite-ready' } });
  });

  it('GET landing returns the exact surface aggregation and clearly describes demo behavior', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/landing') }));
    keys(data, ['brand', 'drinkCatalog', 'previewLiveActivity', 'architectureSummary', 'faqs']);
    keys(data.brand, ['name', 'tagline', 'version']);
    expect(data.brand.name).toBe('PulseFlow');
    expect(data.drinkCatalog).toHaveLength(12);
    expect(data.architectureSummary).toHaveLength(4);
    expect(data.faqs.some((faq: any) => faq.answer.includes('interactive web demo'))).toBe(true);
    liveShape(data.previewLiveActivity);
  });

  it('GET dashboard returns the exact shared shape, defaults and six-day historical streak', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    dashboardShape(data);
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
    expect(data.hydration).toMatchObject({ rawVolumeMl: 0, effectiveHydrationMl: 0, goalMl: 2200, percent: 0, remainingMl: 2200, nextReminderInMin: 45, expectedByNowMl: 639 });
    expect(data.energy).toMatchObject({ score: 15, state: 'Low Battery', hydrationPoints: 0, eyeBreakPoints: 0, caffeinePoints: 15 });
    expect(data.weeklyStreak.map((day: any) => day.goalMet)).toEqual([true, true, true, true, true, true, false]);
  });

  it('GET live-activity provides all three island sizes, lock screen and actionable widget', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/live-activity') }));
    liveShape(data);
    expect(data.dynamicIsland.compact).toMatchObject({ leadingText: '0%', trailingText: '20m', progress: 0 });
    // 2026-12-07 is Monday. Historical Tue..Sun are complete, today is not.
    expect(data.dynamicIsland.expanded.weeklyCompletedDays).toEqual([false, true, true, true, true, true, true]);
  });

  it.each([
    ['water', 250, 250, 0], ['electrolyte', 350, 368, 0], ['coconut_water', 330, 347, 0], ['iced_tea_vn', 300, 285, 20], ['milk_tea', 400, 360, 55], ['ca_phe_sua_da', 200, 170, 150], ['bac_xiu', 220, 198, 75], ['herbal_tea', 250, 250, 0],
    ['green_tea', 250, 238, 35], ['matcha', 240, 221, 70], ['espresso', 60, 51, 125], ['cold_brew', 250, 213, 165],
  ] as const)('POST intakes logs %s with contracted calculations and synchronized snapshots', async (drinkType, volumeMl, effectiveHydrationMl, caffeineMg) => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType, volumeMl } }), 201);
    keys(data, ['intake', 'shellsEarned', 'dashboard', 'liveActivity']);
    expect(data.intake).toMatchObject({ drinkType, volumeMl, effectiveHydrationMl, caffeineMg, loggedAt: context.now.toISOString() });
    expect(data.shellsEarned).toBe(5);
    expect(data.dashboard.companion.shells).toBe(25);
    expect(data.dashboard.hydration.effectiveHydrationMl).toBe(effectiveHydrationMl);
    expect(data.dashboard.caffeine.activeCaffeineMg).toBe(caffeineMg);
    synchronized(data);
  });

  it('POST intakes respects custom zero caffeine and DELETE intakes undoes exactly that record', async () => {
    const created = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'espresso', volumeMl: 60, customCaffeineMg: 0 } }), 201).data;
    expect(created.intake.caffeineMg).toBe(0);
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${created.intake.id}`) }));
    keys(data, ['deletedId', 'dashboard', 'liveActivity']);
    expect(data.deletedId).toBe(created.intake.id);
    expect(data.dashboard.recentIntakes).toEqual([]);
    synchronized(data);
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${created.intake.id}`) }), 404);
  });

  it('POST eye-breaks/complete defaults to 20s and returns both updated surfaces', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} }), 201);
    keys(data, ['eyeBreak', 'shellsEarned', 'dashboard', 'liveActivity']);
    keys(data.eyeBreak, ['id', 'durationSec', 'completedAt']);
    expect(data.eyeBreak).toMatchObject({ durationSec: 20, completedAt: context.now.toISOString() });
    expect(data.shellsEarned).toBe(10);
    expect(data.dashboard.companion.shells).toBe(30);
    expect(data.dashboard.eyeBreak).toMatchObject({ completedToday: 1, nextBreakInSec: 1200, lastBreakAt: context.now.toISOString() });
    expect(data.dashboard.energy.eyeBreakPoints).toBe(13);
    synchronized(data);
  });

  it('POST eye-breaks/complete also accepts an omitted body and a custom valid duration', async () => {
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete') }), 201).data.eyeBreak.durationSec).toBe(20);
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: { durationSec: 30 } }), 201).data.eyeBreak.durationSec).toBe(30);
  });

  it('PATCH settings supports all fields, updates derived data and propagates disabled Live Activity', async () => {
    const patch = { dailyWaterGoalMl: 1800, caffeineLimitMg: 200, sleepTime: '22:30', eyeBreakIntervalMin: 30, reminderIntervalMin: 60, liveActivityEnabled: false, soundEnabled: false, wakeTime: '08:00', onboardingCompleted: true };
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: patch }));
    keys(data, ['settings', 'dashboard', 'liveActivity']);
    expect(data.settings).toEqual(patch);
    expect(data.dashboard.hydration.goalMl).toBe(1800);
    expect(data.dashboard.caffeine).toMatchObject({ limitMg: 200, sleepTime: '22:30', safeCutoffTime: '15:53' });
    expect(data.dashboard.eyeBreak.nextBreakInSec).toBe(1800);
    expect(data.liveActivity.enabled).toBe(false);
    synchronized(data);
  });

  it('PATCH settings supports an empty subset and preserves unspecified fields', async () => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { soundEnabled: false } }));
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: {} }));
    expect(data.settings).toEqual({ ...DEFAULT_SETTINGS, soundEnabled: false });
  });

  it('POST day/reset removes todayâ€™s logs/breaks while retaining settings and historical streak', async () => {
    await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 500 } });
    await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} });
    await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { soundEnabled: false } });
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') }));
    keys(data, ['reset', 'dashboard', 'liveActivity']);
    expect(data.reset).toBe(true);
    expect(data.dashboard.hydration.effectiveHydrationMl).toBe(0);
    expect(data.dashboard.eyeBreak.completedToday).toBe(0);
    expect(data.dashboard.settings.soundEnabled).toBe(false);
    expect(data.dashboard.weeklyStreak.filter((day: any) => day.goalMet)).toHaveLength(6);
    synchronized(data);
  });
});

describe('validation, errors and isolation', () => {
  it.each([
    {}, { drinkType: 'soda', volumeMl: 250 }, { drinkType: 'water' },
    { drinkType: 'water', volumeMl: 19 }, { drinkType: 'water', volumeMl: 2001 },
    { drinkType: 'water', volumeMl: 250.5 }, { drinkType: 'water', volumeMl: '250' },
    { drinkType: 'water', volumeMl: 250, customCaffeineMg: -1 },
    { drinkType: 'water', volumeMl: 250, customCaffeineMg: 601 },
    { drinkType: 'water', volumeMl: 250, customCaffeineMg: 1.5 },
    { drinkType: 'water', volumeMl: 250, extra: true },
  ])('rejects invalid intake %j without writing', async payload => {
    const body = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload }), 400);
    expect(body.error.details.length).toBeGreaterThan(0);
    expect((await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).json().data.recentIntakes).toEqual([]);
  });

  it.each([
    { dailyWaterGoalMl: 499 }, { dailyWaterGoalMl: 6001 }, { dailyWaterGoalMl: 1000.5 },
    { caffeineLimitMg: 49 }, { caffeineLimitMg: 601 },
    { sleepTime: '24:00' }, { sleepTime: '23:60' }, { sleepTime: '9:00' },
    { eyeBreakIntervalMin: 4 }, { eyeBreakIntervalMin: 61 },
    { reminderIntervalMin: 14 }, { reminderIntervalMin: 181 },
    { liveActivityEnabled: 1 }, { soundEnabled: 'false' }, { unknown: 100 }, { sleepTime: null },
  ])('rejects invalid settings %j without changing defaults', async payload => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload }), 400);
    expect((await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).json().data.settings).toEqual(DEFAULT_SETTINGS);
  });

  it.each([{ durationSec: 4 }, { durationSec: 301 }, { durationSec: 5.5 }, { durationSec: '20' }, { durationSec: null }, { unknown: true }])('rejects invalid eye-break %j', async payload => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload }), 400);
  });

  it.each([20, 2000])('accepts the inclusive volume boundary %i', async volumeMl => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl, customCaffeineMg: 600 } }), 201);
  });

  it.each([5, 300])('accepts inclusive eye-break boundary %i', async durationSec => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: { durationSec } }), 201);
  });

  it.each([
    { dailyWaterGoalMl: 500, caffeineLimitMg: 50, sleepTime: '00:00', eyeBreakIntervalMin: 5, reminderIntervalMin: 15 },
    { dailyWaterGoalMl: 6000, caffeineLimitMg: 600, sleepTime: '23:59', eyeBreakIntervalMin: 60, reminderIntervalMin: 180 },
  ])('accepts inclusive settings boundaries %j', async payload => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload }));
  });

  it('isolates all data using optional x-user-id and forbids cross-user Undo', async () => {
    const alice = { 'x-user-id': 'alice' };
    const bob = { 'x-user-id': 'bob' };
    const { intake } = envelope(await context.app.inject({ method: 'POST', url: url('/intakes'), headers: alice, payload: { drinkType: 'water', volumeMl: 500 } }), 201).data;
    envelope(await context.app.inject({ method: 'DELETE', url: url(`/intakes/${intake.id}`), headers: bob }), 404);
    envelope(await context.app.inject({ method: 'POST', url: url('/day/reset'), headers: bob }));
    const data = envelope(await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: alice })).data;
    expect(data.hydration.effectiveHydrationMl).toBe(500);
    expect(data.weeklyStreak.filter((day: any) => day.goalMet)).toHaveLength(0);
    expect(envelope(await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: bob })).data.recentIntakes).toEqual([]);
  });

  it('rejects empty user IDs', async () => {
    envelope(await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: { 'x-user-id': '  ' } }), 400);
  });

  it('returns NOT_FOUND for a missing intake and an unknown route', async () => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url('/intakes/missing') }), 404);
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/missing') }), 404);
  });

  it('normalizes malformed JSON, unsupported content types and oversized requests', async () => {
    envelope(await context.app.inject({ method: 'POST', url: url('/intakes'), headers: { 'content-type': 'application/json' }, payload: '{bad' }), 400);
    envelope(await context.app.inject({ method: 'POST', url: url('/intakes'), headers: { 'content-type': 'application/xml' }, payload: '<intake />' }), 400);
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, padding: 'x'.repeat(20_000) } }), 400);
  });

  it('returns a sanitized INTERNAL_ERROR envelope for unexpected failures', async () => {
    await context.app.close();
    context.app = buildApp({ databasePath: ':memory:', clock: { now: () => new Date(context.now) }, ids: { next: () => { throw new Error('private credential and SQL'); } } });
    const result = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 500);
    expect(result.error.message).toBe('An internal error occurred');
    expect(JSON.stringify(result)).not.toContain('credential');
  });

  it('recomputes caffeine decay and eye countdown as real time advances', async () => {
    await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'cold_brew', volumeMl: 250, customCaffeineMg: 200 } });
    context.now = new Date(context.now.getTime() + 5 * 3_600_000);
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    expect(data.caffeine.activeCaffeineMg).toBe(100);
    expect(data.eyeBreak.nextBreakInSec).toBe(0);
    expect(data.hydration.nextReminderInMin).toBe(0);
  });

  it('caps surface hydration progress while retaining the actual amount', async () => {
    await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { dailyWaterGoalMl: 500 } });
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 2000 } }), 201);
    expect(data.dashboard.hydration).toMatchObject({ effectiveHydrationMl: 2000, percent: 100, remainingMl: 0 });
    expect(data.liveActivity.dynamicIsland.compact.progress).toBe(1);
    synchronized(data);
  });
});

describe('CORS contract', () => {
  it.each(['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3005', 'http://127.0.0.1:3005'])('allows frontend origin %s and required methods/headers', async origin => {
    const response = await context.app.inject({ method: 'OPTIONS', url: url('/intakes'), headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,x-user-id' } });
    expect(response.statusCode).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(origin);
    expect(response.headers['access-control-allow-methods']).toBe('GET, POST, PATCH, DELETE, OPTIONS');
    expect(String(response.headers['access-control-allow-headers']).toLowerCase()).toContain('x-user-id');
    const get = await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: { origin } });
    expect(get.headers['access-control-allow-origin']).toBe(origin);
  });

  it('does not grant CORS access to another origin', async () => {
    const response = await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: { origin: 'https://untrusted.example' } });
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

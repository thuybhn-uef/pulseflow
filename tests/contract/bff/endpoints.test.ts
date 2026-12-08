import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { DEFAULT_SETTINGS } from '../../../backend/src/domain/entities/models.js';

let now: Date;
let app: ReturnType<typeof buildApp>;
beforeEach(() => {
  now = new Date(2026, 11, 7, 12);
  app = buildApp({ databasePath: ':memory:', clock: { now: () => new Date(now) } });
});
afterEach(async () => { await app.close(); });

const url = (path: string) => `/bff/v1${path}`;
function keys(value: object, expected: string[]) {
  expect(Object.keys(value).sort()).toEqual(expected.sort());
}
function envelope(response: Awaited<ReturnType<typeof app.inject>>, status = 200) {
  expect(response.statusCode).toBe(status);
  expect(response.headers['content-type']).toBe('application/json; charset=utf-8');
  const body = response.json();
  keys(body, ['ok', 'data', 'meta', 'error']);
  expect(body.meta).toEqual({ timestamp: now.toISOString(), layer: 'bff', version: 'v1' });
  expect(body.ok).toBe(status < 400);
  if (status < 400) expect(body.error).toBeNull();
  else {
    expect(body.data).toBeNull();
    keys(body.error, ['code', 'message', 'details']);
    expect(body.error.message).toEqual(expect.any(String));
    expect(Array.isArray(body.error.details)).toBe(true);
    expect(body.error.code).toBe(status === 400 ? 'VALIDATION_ERROR' : status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR');
  }
  return body;
}

// Independent field assertions copied from the locked contract, not implementation schemas.
function companionShape(data: any) {
  keys(data, ['name', 'species', 'mood', 'level', 'xp', 'nextLevelXp', 'shells', 'equippedAccessory', 'unlockedAccessories', 'accessories', 'speechBubble',
    'unlockedSpecies', 'speciesCatalog', 'activeHabitat', 'unlockedHabitats', 'habitatCatalog', 'pairedSpecies', 'pairCatalog']);
  expect(data.name).toBe('Otti');
  expect(data.species).toBe('sea_otter');
  expect(['chill', 'hydrated', 'zoomies', 'overcaffeinated']).toContain(data.mood);
  expect(data.nextLevelXp).toBe(40);
  expect(data.xp).toBeGreaterThanOrEqual(0);
  expect(data.xp).toBeLessThan(40);
  expect(data.accessories).toHaveLength(6);
  for (const item of data.accessories) keys(item, ['id', 'label', 'costShells', 'unlocked', 'equipped']);
  expect(data.accessories.filter((a: any) => a.equipped).map((a: any) => a.id)).toEqual([data.equippedAccessory]);
}
function taskShape(data: any) {
  keys(data, ['id', 'title', 'done', 'focusMinutes', 'createdAt', 'completedAt']);
  expect(typeof data.done).toBe('boolean');
  expect(data.focusMinutes).toBeGreaterThanOrEqual(0);
}
function focusShape(data: any) {
  keys(data, ['id', 'durationMin', 'taskId', 'taskTitle', 'completedAt']);
  expect(data.durationMin).toBeGreaterThanOrEqual(1);
  expect(data.durationMin).toBeLessThanOrEqual(120);
}
function dashboardShape(data: any) {
  keys(data, ['energy', 'hydration', 'caffeine', 'eyeBreak', 'weeklyStreak', 'recentIntakes', 'drinkCatalog', 'settings', 'companion', 'sugar', 'focus', 'tasks', 'progression']);
  keys(data.energy, ['score', 'state', 'hydrationPoints', 'eyeBreakPoints', 'caffeinePoints', 'nextActionTip', 'isInsufficientData']);
  keys(data.hydration, ['rawVolumeMl', 'effectiveHydrationMl', 'goalMl', 'percent', 'remainingMl', 'nextReminderInMin', 'expectedByNowMl']);
  keys(data.caffeine, ['totalLoggedMg', 'activeCaffeineMg', 'limitMg', 'projectedAtBedtimeMg', 'sleepTime', 'safeCutoffTime', 'status', 'decayCurve', 'activeRangeMg', 'projectedRangeAtBedtimeMg', 'cutoffPassed']);
  keys(data.eyeBreak, ['completedToday', 'targetToday', 'intervalMin', 'nextBreakInSec', 'lastBreakAt']);
  keys(data.settings, ['dailyWaterGoalMl', 'caffeineLimitMg', 'sleepTime', 'eyeBreakIntervalMin', 'reminderIntervalMin', 'liveActivityEnabled', 'soundEnabled', 'wakeTime', 'onboardingCompleted']);
  keys(data.sugar, ['totalSugarG', 'limitG', 'status']);
  keys(data.focus, ['completedSessionsToday', 'totalFocusMinutesToday', 'recentSessions']);
  expect(data.tasks.length).toBeLessThanOrEqual(3);
  for (const task of data.tasks) taskShape(task);
  for (const session of data.focus.recentSessions) focusShape(session);
  companionShape(data.companion);
  expect(data.energy.score).toBeGreaterThanOrEqual(0);
  expect(data.energy.score).toBeLessThanOrEqual(100);
  expect(['Peak Flow', 'Steady Rhythm', 'Recharge Soon', 'Low Battery', 'No Data Yet', 'Caffeine Caution']).toContain(data.energy.state);
  expect(data.caffeine.decayCurve).toHaveLength(7);
  expect(data.caffeine.decayCurve.map((point: any) => point.hourOffset)).toEqual([0, 2, 4, 6, 8, 10, 12]);
  for (const point of data.caffeine.decayCurve) keys(point, ['hourOffset', 'label', 'mg', 'lowMg', 'highMg']);
  expect(data.weeklyStreak).toHaveLength(7);
  for (const day of data.weeklyStreak) keys(day, ['date', 'dayLabel', 'hydrationPct', 'goalMet', 'isToday']);
  expect(data.drinkCatalog).toHaveLength(12);
  for (const drink of data.drinkCatalog) keys(drink, ['type', 'label', 'region', 'hydrationFactor', 'defaultVolumeMl', 'defaultCaffeineMg', 'caffeineRangeMg', 'accentColor', 'defaultSugarG', 'sugarRangeG']);
  for (const intake of data.recentIntakes) keys(intake, ['id', 'drinkType', 'label', 'volumeMl', 'effectiveHydrationMl', 'caffeineMg', 'accentColor', 'loggedAt', 'sugarG']);
}
function liveShape(data: any) {
  keys(data, ['enabled', 'updatedAt', 'dynamicIsland', 'lockScreen', 'homeWidget', 'companion']);
  keys(data.companion, ['name', 'mood', 'equippedAccessory', 'shells', 'level', 'species', 'unlockedSpecies', 'speciesCatalog', 'activeHabitat', 'unlockedHabitats', 'habitatCatalog', 'pairedSpecies', 'pairCatalog']);
  keys(data.dynamicIsland, ['minimal', 'compact', 'expanded']);
  keys(data.dynamicIsland.minimal, ['hydrationPct', 'accentColor', 'statusIcon']);
  keys(data.dynamicIsland.compact, ['leadingText', 'trailingText', 'progress', 'accentColor']);
  keys(data.dynamicIsland.expanded, ['title', 'energyScore', 'energyState', 'effectiveHydrationMl', 'goalMl', 'hydrationPct', 'activeCaffeineMg', 'caffeineStatus', 'nextEyeBreakMin', 'nextDrinkReminderMin', 'weeklyCompletedDays', 'quickActionLabel', 'focusMinutesToday', 'tasksCompleted', 'tasksTotal', 'sugarG', 'sugarStatus']);
  keys(data.lockScreen, ['headline', 'subline', 'hydrationPct', 'energyScore', 'nextBreakMin', 'caffeineMg', 'theme']);
  keys(data.homeWidget, ['hydrationPct', 'effectiveHydrationMl', 'goalMl', 'energyScore', 'nextCountdownLabel', 'quickLogDrink']);
  expect(data.homeWidget.quickLogDrink).toEqual({ drinkType: 'water', volumeMl: 250, label: '+250ml' });
  expect(data.dynamicIsland.expanded.title).toBe('PulseFlow Rhythm');
  expect(data.dynamicIsland.expanded.quickActionLabel).toBe('+250ml Water');
  expect(data.dynamicIsland.expanded.weeklyCompletedDays).toHaveLength(7);
  expect(data.dynamicIsland.expanded.weeklyCompletedDays.every((day: unknown) => typeof day === 'boolean')).toBe(true);
  expect(data.lockScreen.theme).toBe('frosted-obsidian');
  expect(data.updatedAt).toBe(now.toISOString());
}
function synchronized(data: any) {
  dashboardShape(data.dashboard);
  liveShape(data.liveActivity);
  expect(data.liveActivity.homeWidget.hydrationPct).toBe(data.dashboard.hydration.percent);
  expect(data.liveActivity.dynamicIsland.expanded.energyScore).toBe(data.dashboard.energy.score);
  expect(data.liveActivity.dynamicIsland.expanded.activeCaffeineMg).toBe(data.dashboard.caffeine.activeCaffeineMg);
  expect(data.liveActivity.dynamicIsland.expanded.nextEyeBreakMin).toBe(Math.ceil(data.dashboard.eyeBreak.nextBreakInSec / 60));
  expect(data.liveActivity.dynamicIsland.expanded).toMatchObject({
    focusMinutesToday: data.dashboard.focus.totalFocusMinutesToday,
    tasksCompleted: data.dashboard.tasks.filter((task: any) => task.done).length,
    tasksTotal: data.dashboard.tasks.length, sugarG: data.dashboard.sugar.totalSugarG, sugarStatus: data.dashboard.sugar.status,
  });
  expect(data.liveActivity.enabled).toBe(data.dashboard.settings.liveActivityEnabled);
  for (const field of ['name', 'mood', 'equippedAccessory', 'shells', 'level']) expect(data.liveActivity.companion[field]).toEqual(data.dashboard.companion[field]);
}

describe('all four new V3 BFF endpoints', () => {
  it('POST tasks creates a trimmed record with synchronized snapshots and no task reward', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: '  Build API  ' } }), 201);
    keys(data, ['task', 'dashboard', 'liveActivity']);
    taskShape(data.task);
    expect(data.task).toMatchObject({ title: 'Build API', done: false, focusMinutes: 0, createdAt: now.toISOString(), completedAt: null });
    expect(data.dashboard.tasks).toEqual([data.task]);
    expect(data.dashboard.companion.shells).toBe(20);
    synchronized(data);
  });

  it('PATCH tasks changes title/done, rewards the first completion, and DELETE tasks returns deletedId', async () => {
    const created = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Review' } }), 201).data;
    const taskUrl = url(`/tasks/${created.task.id}`);
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { title: '  Reviewed  ', done: true } }));
    keys(data, ['task', 'shellsEarned', 'dashboard', 'liveActivity']);
    expect(data).toMatchObject({ task: { title: 'Reviewed', done: true, completedAt: now.toISOString() }, shellsEarned: 15 });
    expect(data.dashboard.companion.shells).toBe(35);
    synchronized(data);
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: {} })).data.task).toEqual(data.task);
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: true } })).data.shellsEarned).toBe(0);
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: false } }));
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: true } })).data.shellsEarned).toBe(0);
    const removed = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: taskUrl })).data;
    keys(removed, ['deletedId', 'dashboard', 'liveActivity']);
    expect(removed.deletedId).toBe(created.task.id);
    expect(removed.dashboard.tasks).toEqual([]);
    expect(removed.dashboard.companion.shells).toBe(35);
    synchronized(removed);
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: taskUrl }), 404);
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: true } }), 404);
  });

  it('POST focus/complete links a task, accumulates minutes and returns combined focus/task shells', async () => {
    const { task } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Ship V3' } }), 201).data;
    const request = (payload: object) => app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload });
    const first = envelope(await request({ durationMin: 25, taskId: task.id }), 201).data;
    keys(first, ['focusSession', 'shellsEarned', 'dashboard', 'liveActivity']);
    focusShape(first.focusSession);
    expect(first).toMatchObject({ focusSession: { durationMin: 25, taskId: task.id, taskTitle: 'Ship V3', completedAt: now.toISOString() }, shellsEarned: 15 });
    expect(first.dashboard.tasks[0]).toMatchObject({ done: false, focusMinutes: 25 });
    synchronized(first);
    const completed = envelope(await request({ durationMin: 15, taskId: task.id, taskTitle: 'Finish release', markTaskDone: true }), 201).data;
    expect(completed).toMatchObject({ shellsEarned: 30, focusSession: { taskTitle: 'Finish release' } });
    expect(completed.dashboard.tasks[0]).toMatchObject({ done: true, focusMinutes: 40, completedAt: now.toISOString() });
    expect(completed.dashboard.focus).toEqual({ completedSessionsToday: 2, totalFocusMinutesToday: 40,
      recentSessions: [completed.focusSession, first.focusSession] });
    expect(completed.liveActivity.dynamicIsland.expanded).toMatchObject({ focusMinutesToday: 40, tasksCompleted: 1, tasksTotal: 1 });
    synchronized(completed);
  });

  it.each([1, 1.5, 120])('accepts focus duration %s without a linked task', async durationMin => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload: { durationMin } }), 201);
    expect(data).toMatchObject({ focusSession: { durationMin, taskId: null, taskTitle: null }, shellsEarned: 15 });
    synchronized(data);
  });

  it('accepts a 120-character standalone focus title without creating a daily task', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'),
      payload: { durationMin: 25, taskTitle: 'x'.repeat(120), markTaskDone: true } }), 201);
    expect(data.focusSession.taskTitle).toBe('x'.repeat(120));
    expect(data.dashboard.tasks).toEqual([]);
    synchronized(data);
  });

  it('returns the exact max-three validation error, counts completed tasks, and frees a slot after deletion', async () => {
    const records = [];
    for (const title of ['First', 'Second', 'Third']) {
      records.push(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title } }), 201).data.task);
    }
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url(`/tasks/${records[0].id}`), payload: { done: true } }));
    const failed = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Fourth' } }), 400);
    expect(failed.error.message).toBe('Maximum 3 daily focus tasks reached');
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.tasks.map((task: any) => task.id))
      .toEqual(records.map(task => task.id));
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/tasks/${records[1].id}`) }));
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Replacement' } }), 201);
  });

  it('isolates tasks, linked focus, reward balances and the max-three cap by user', async () => {
    const alice = { 'x-user-id': 'alice' };
    const bob = { 'x-user-id': 'bob' };
    const { task } = envelope(await app.inject({ method: 'POST', url: url('/tasks'), headers: alice, payload: { title: 'Private' } }), 201).data;
    envelope(await app.inject({ method: 'PATCH', url: url(`/tasks/${task.id}`), headers: bob, payload: { done: true } }), 404);
    envelope(await app.inject({ method: 'DELETE', url: url(`/tasks/${task.id}`), headers: bob }), 404);
    envelope(await app.inject({ method: 'POST', url: url('/focus/complete'), headers: bob, payload: { durationMin: 25, taskId: task.id } }), 404);
    for (let i = 0; i < 3; i++) envelope(await app.inject({ method: 'POST', url: url('/tasks'), headers: bob, payload: { title: `Bob ${i}` } }), 201);
    const data = envelope(await app.inject({ method: 'GET', url: url('/dashboard'), headers: bob })).data;
    expect(data).toMatchObject({ companion: { shells: 20 }, focus: { completedSessionsToday: 0 } });
    expect(envelope(await app.inject({ method: 'GET', url: url('/dashboard'), headers: alice })).data.tasks).toEqual([task]);
  });

  it('keeps reward caps through reset, delete/recreate and focus-linked completions', async () => {
    for (let i = 0; i < 7; i++) {
      const { task } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: `Round ${i}` } }), 201).data;
      const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'),
        payload: { durationMin: 25, taskId: task.id, markTaskDone: true } }), 201);
      expect(data.shellsEarned).toBe(i < 3 ? 30 : i < 6 ? 15 : 0);
      const reset = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') })).data;
      expect(reset.dashboard).toMatchObject({ tasks: [], focus: { completedSessionsToday: 0, totalFocusMinutesToday: 0 }, sugar: { totalSugarG: 0 } });
      synchronized(reset);
    }
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.companion.shells).toBe(155);
  });

  it.each([{}, { title: '' }, { title: '   ' }, { title: 'x'.repeat(121) }, { title: 42 }, { title: 'Valid', extra: true }])
    ('strictly rejects invalid task creation %j', async payload => {
      envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload }), 400);
      expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.tasks).toEqual([]);
    });

  it.each([{ title: '' }, { title: '   ' }, { title: 'x'.repeat(121) }, { done: 'true' }, { done: null }, { extra: true }])
    ('strictly rejects invalid task updates %j without mutating the task', async payload => {
      const { task } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Valid' } }), 201).data;
      envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url(`/tasks/${task.id}`), payload }), 400);
      expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.tasks).toEqual([task]);
    });

  it.each([{}, { durationMin: 0 }, { durationMin: 121 }, { durationMin: '25' }, { durationMin: null },
    { durationMin: 25, taskId: '' }, { durationMin: 25, taskId: 1 }, { durationMin: 25, taskTitle: 'x'.repeat(121) },
    { durationMin: 25, markTaskDone: 'true' }, { durationMin: 25, extra: true }])
    ('strictly rejects invalid focus completion %j without rewards', async payload => {
      envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload }), 400);
      expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data).toMatchObject({
        focus: { completedSessionsToday: 0 }, companion: { shells: 20 }, tasks: [] });
    });

  it('returns 404 for a missing linked task without recording focus or rewards', async () => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload: { durationMin: 25, taskId: 'missing' } }), 404);
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data).toMatchObject({
      focus: { completedSessionsToday: 0 }, companion: { shells: 20 } });
  });
});

describe('V3 sugar BFF contract', () => {
  it('scales sugar, overrides explicit zero, aggregates crash risk and updates every surface after Undo', async () => {
    const first = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'milk_tea', volumeMl: 200 } }), 201).data;
    expect(first.intake.sugarG).toBe(18);
    expect(first.dashboard.sugar).toEqual({ totalSugarG: 18, limitG: 36, status: 'low' });
    synchronized(first);
    const second = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'bac_xiu', volumeMl: 220 } }), 201).data;
    expect(second.dashboard.sugar).toEqual({ totalSugarG: 46, limitG: 36, status: 'crash_risk' });
    synchronized(second);
    const zero = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'milk_tea', volumeMl: 400, customSugarG: 0 } }), 201).data;
    expect(zero.intake.sugarG).toBe(0);
    const undone = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${second.intake.id}`) })).data;
    expect(undone.dashboard.sugar.totalSugarG).toBe(18);
    synchronized(undone);
    const reset = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') })).data;
    expect(reset.dashboard.sugar).toEqual({ totalSugarG: 0, limitG: 36, status: 'low' });
    synchronized(reset);
  });

  it.each([0, 12.5, 36, 150])('accepts custom sugar %s grams', async customSugarG => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, customSugarG } }), 201);
    expect(data.intake.sugarG).toBe(customSugarG);
    expect(data.dashboard.sugar.totalSugarG).toBe(customSugarG);
    synchronized(data);
  });

  it.each([-1, 150.1, '20', null])('rejects invalid custom sugar %s', async customSugarG => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, customSugarG } }), 400);
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data).toMatchObject({ recentIntakes: [], sugar: { totalSugarG: 0 }, companion: { shells: 20 } });
  });

  it('counts only todayâ€™s sugar when an intake is backdated', async () => {
    const loggedAt = new Date(2026, 11, 6, 12).toISOString();
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'milk_tea', volumeMl: 400, loggedAt } }), 201);
    expect(data.intake.sugarG).toBe(36);
    expect(data.dashboard.sugar.totalSugarG).toBe(0);
    synchronized(data);
  });
});

describe('all ten backward-compatible V2 BFF endpoints', () => {
  it('GET health reports all four layers including a real SQLite readiness probe', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/health') }));
    expect(data).toEqual({ status: 'healthy', service: 'pulseflow-bff', layers: { bff: 'ready', application: 'ready', domain: 'ready', infrastructure: 'sqlite-ready' } });
  });

  it('GET landing returns the exact surface aggregation and clearly describes demo behavior', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/landing') }));
    keys(data, ['brand', 'drinkCatalog', 'previewLiveActivity', 'architectureSummary', 'faqs']);
    keys(data.brand, ['name', 'tagline', 'version']);
    expect(data.brand.name).toBe('PulseFlow');
    expect(data.drinkCatalog).toHaveLength(12);
    expect(data.architectureSummary).toHaveLength(4);
    expect(data.faqs.some((faq: any) => faq.answer.includes('interactive web demo'))).toBe(true);
    liveShape(data.previewLiveActivity);
  });

  it('GET dashboard returns the exact shared shape, defaults and six-day historical streak', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    dashboardShape(data);
    expect(data.settings).toEqual(DEFAULT_SETTINGS);
    expect(data.hydration).toEqual({ rawVolumeMl: 0, effectiveHydrationMl: 0, goalMl: 2200, percent: 0, remainingMl: 2200, nextReminderInMin: 45, expectedByNowMl: 639 });
    expect(data.energy).toMatchObject({ score: 15, state: 'Low Battery', hydrationPoints: 0, eyeBreakPoints: 0, caffeinePoints: 15 });
    expect(data.weeklyStreak.map((day: any) => day.goalMet)).toEqual([true, true, true, true, true, true, false]);
  });

  it('GET live-activity provides all three island sizes, lock screen and actionable widget', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/live-activity') }));
    liveShape(data);
    expect(data.dynamicIsland.compact).toMatchObject({ leadingText: '0%', trailingText: '20m', progress: 0 });
    // 2026-12-07 is Monday. Historical Tue..Sun are complete, today is not.
    expect(data.dynamicIsland.expanded.weeklyCompletedDays).toEqual([false, true, true, true, true, true, true]);
  });

  it.each([
    ['water', 250, 250, 0], ['electrolyte', 350, 368, 0], ['coconut_water', 330, 347, 0], ['iced_tea_vn', 300, 285, 20], ['milk_tea', 400, 360, 55], ['ca_phe_sua_da', 200, 170, 150], ['bac_xiu', 220, 198, 75], ['herbal_tea', 250, 250, 0],
    ['green_tea', 250, 238, 35], ['matcha', 240, 221, 70], ['espresso', 60, 51, 125], ['cold_brew', 250, 213, 165],
  ] as const)('POST intakes logs %s with contracted calculations and synchronized snapshots', async (drinkType, volumeMl, effectiveHydrationMl, caffeineMg) => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType, volumeMl } }), 201);
    keys(data, ['intake', 'shellsEarned', 'dashboard', 'liveActivity']);
    expect(data.intake).toMatchObject({ drinkType, volumeMl, effectiveHydrationMl, caffeineMg, loggedAt: now.toISOString() });
    expect(data.shellsEarned).toBe(5);
    expect(data.dashboard.companion.shells).toBe(25);
    expect(data.dashboard.hydration.effectiveHydrationMl).toBe(effectiveHydrationMl);
    expect(data.dashboard.caffeine.activeCaffeineMg).toBe(caffeineMg);
    synchronized(data);
  });

  it('POST intakes respects custom zero caffeine and DELETE intakes undoes exactly that record', async () => {
    const created = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'espresso', volumeMl: 60, customCaffeineMg: 0 } }), 201).data;
    expect(created.intake.caffeineMg).toBe(0);
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${created.intake.id}`) }));
    keys(data, ['deletedId', 'dashboard', 'liveActivity']);
    expect(data.deletedId).toBe(created.intake.id);
    expect(data.dashboard.recentIntakes).toEqual([]);
    synchronized(data);
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${created.intake.id}`) }), 404);
  });

  it('POST eye-breaks/complete defaults to 20s and returns both updated surfaces', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} }), 201);
    keys(data, ['eyeBreak', 'shellsEarned', 'dashboard', 'liveActivity']);
    keys(data.eyeBreak, ['id', 'durationSec', 'completedAt']);
    expect(data.eyeBreak).toMatchObject({ durationSec: 20, completedAt: now.toISOString() });
    expect(data.shellsEarned).toBe(10);
    expect(data.dashboard.companion.shells).toBe(30);
    expect(data.dashboard.eyeBreak).toMatchObject({ completedToday: 1, nextBreakInSec: 1200, lastBreakAt: now.toISOString() });
    expect(data.dashboard.energy.eyeBreakPoints).toBe(13);
    synchronized(data);
  });

  it('POST eye-breaks/complete also accepts an omitted body and a custom valid duration', async () => {
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete') }), 201).data.eyeBreak.durationSec).toBe(20);
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: { durationSec: 30 } }), 201).data.eyeBreak.durationSec).toBe(30);
  });

  it('PATCH settings supports all fields, updates derived data and propagates disabled Live Activity', async () => {
    const patch = { dailyWaterGoalMl: 1800, caffeineLimitMg: 200, sleepTime: '22:30', eyeBreakIntervalMin: 30, reminderIntervalMin: 60, liveActivityEnabled: false, soundEnabled: false, wakeTime: '08:00', onboardingCompleted: true };
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: patch }));
    keys(data, ['settings', 'dashboard', 'liveActivity']);
    expect(data.settings).toEqual(patch);
    expect(data.dashboard.hydration.goalMl).toBe(1800);
    expect(data.dashboard.caffeine).toMatchObject({ limitMg: 200, sleepTime: '22:30', safeCutoffTime: '15:53' });
    expect(data.dashboard.eyeBreak.nextBreakInSec).toBe(1800);
    expect(data.liveActivity.enabled).toBe(false);
    synchronized(data);
  });

  it('PATCH settings supports an empty subset and preserves unspecified fields', async () => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { soundEnabled: false } }));
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: {} }));
    expect(data.settings).toEqual({ ...DEFAULT_SETTINGS, soundEnabled: false });
  });

  it('POST day/reset removes todayâ€™s logs/breaks while retaining settings and historical streak', async () => {
    await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 500 } });
    await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} });
    await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { soundEnabled: false } });
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') }));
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
    const body = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload }), 400);
    expect(body.error.details.length).toBeGreaterThan(0);
    expect((await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).json().data.recentIntakes).toEqual([]);
  });

  it.each([
    { dailyWaterGoalMl: 499 }, { dailyWaterGoalMl: 6001 }, { dailyWaterGoalMl: 1000.5 },
    { caffeineLimitMg: 49 }, { caffeineLimitMg: 601 },
    { sleepTime: '24:00' }, { sleepTime: '23:60' }, { sleepTime: '9:00' },
    { eyeBreakIntervalMin: 4 }, { eyeBreakIntervalMin: 61 },
    { reminderIntervalMin: 14 }, { reminderIntervalMin: 181 },
    { liveActivityEnabled: 1 }, { soundEnabled: 'false' }, { unknown: 100 }, { sleepTime: null },
  ])('rejects invalid settings %j without changing defaults', async payload => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload }), 400);
    expect((await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).json().data.settings).toEqual(DEFAULT_SETTINGS);
  });

  it.each([{ durationSec: 4 }, { durationSec: 301 }, { durationSec: 5.5 }, { durationSec: '20' }, { durationSec: null }, { unknown: true }])('rejects invalid eye-break %j', async payload => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload }), 400);
  });

  it.each([20, 2000])('accepts the inclusive volume boundary %i', async volumeMl => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl, customCaffeineMg: 600 } }), 201);
  });

  it.each([5, 300])('accepts inclusive eye-break boundary %i', async durationSec => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: { durationSec } }), 201);
  });

  it.each([
    { dailyWaterGoalMl: 500, caffeineLimitMg: 50, sleepTime: '00:00', eyeBreakIntervalMin: 5, reminderIntervalMin: 15 },
    { dailyWaterGoalMl: 6000, caffeineLimitMg: 600, sleepTime: '23:59', eyeBreakIntervalMin: 60, reminderIntervalMin: 180 },
  ])('accepts inclusive settings boundaries %j', async payload => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload }));
  });

  it('isolates all data using optional x-user-id and forbids cross-user Undo', async () => {
    const alice = { 'x-user-id': 'alice' };
    const bob = { 'x-user-id': 'bob' };
    const { intake } = envelope(await app.inject({ method: 'POST', url: url('/intakes'), headers: alice, payload: { drinkType: 'water', volumeMl: 500 } }), 201).data;
    envelope(await app.inject({ method: 'DELETE', url: url(`/intakes/${intake.id}`), headers: bob }), 404);
    envelope(await app.inject({ method: 'POST', url: url('/day/reset'), headers: bob }));
    const data = envelope(await app.inject({ method: 'GET', url: url('/dashboard'), headers: alice })).data;
    expect(data.hydration.effectiveHydrationMl).toBe(500);
    expect(data.weeklyStreak.filter((day: any) => day.goalMet)).toHaveLength(0);
    expect(envelope(await app.inject({ method: 'GET', url: url('/dashboard'), headers: bob })).data.recentIntakes).toEqual([]);
  });

  it('rejects empty user IDs', async () => {
    envelope(await app.inject({ method: 'GET', url: url('/dashboard'), headers: { 'x-user-id': '  ' } }), 400);
  });

  it('returns NOT_FOUND for a missing intake and an unknown route', async () => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url('/intakes/missing') }), 404);
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/missing') }), 404);
  });

  it('normalizes malformed JSON, unsupported content types and oversized requests', async () => {
    envelope(await app.inject({ method: 'POST', url: url('/intakes'), headers: { 'content-type': 'application/json' }, payload: '{bad' }), 400);
    envelope(await app.inject({ method: 'POST', url: url('/intakes'), headers: { 'content-type': 'application/xml' }, payload: '<intake />' }), 400);
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, padding: 'x'.repeat(20_000) } }), 400);
  });

  it('returns a sanitized INTERNAL_ERROR envelope for unexpected failures', async () => {
    await app.close();
    app = buildApp({ databasePath: ':memory:', clock: { now: () => new Date(now) }, ids: { next: () => { throw new Error('private credential and SQL'); } } });
    const result = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 500);
    expect(result.error.message).toBe('An internal error occurred');
    expect(JSON.stringify(result)).not.toContain('credential');
  });

  it('recomputes caffeine decay and eye countdown as real time advances', async () => {
    await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'cold_brew', volumeMl: 250, customCaffeineMg: 200 } });
    now = new Date(now.getTime() + 5 * 3_600_000);
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    expect(data.caffeine.activeCaffeineMg).toBe(100);
    expect(data.eyeBreak.nextBreakInSec).toBe(0);
    expect(data.hydration.nextReminderInMin).toBe(0);
  });

  it('caps surface hydration progress while retaining the actual amount', async () => {
    await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { dailyWaterGoalMl: 500 } });
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 2000 } }), 201);
    expect(data.dashboard.hydration).toMatchObject({ effectiveHydrationMl: 2000, percent: 100, remainingMl: 0 });
    expect(data.liveActivity.dynamicIsland.compact.progress).toBe(1);
    synchronized(data);
  });
});

describe('CORS contract', () => {
  it.each(['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3005', 'http://127.0.0.1:3005'])('allows frontend origin %s and required methods/headers', async origin => {
    const response = await app.inject({ method: 'OPTIONS', url: url('/intakes'), headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,x-user-id' } });
    expect(response.statusCode).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(origin);
    expect(response.headers['access-control-allow-methods']).toBe('GET, POST, PATCH, DELETE, OPTIONS');
    expect(String(response.headers['access-control-allow-headers']).toLowerCase()).toContain('x-user-id');
    const get = await app.inject({ method: 'GET', url: url('/dashboard'), headers: { origin } });
    expect(get.headers['access-control-allow-origin']).toBe(origin);
  });

  it('does not grant CORS access to another origin', async () => {
    const response = await app.inject({ method: 'GET', url: url('/dashboard'), headers: { origin: 'https://untrusted.example' } });
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('V2 companion and rhythm contract behavior', () => {
  it('POST companion/accessories unlocks, charges once, auto-equips, then equips an owned item', async () => {
    const request = (action: string, accessoryId: string) => app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action, accessoryId } });
    const { data } = envelope(await request('unlock', 'sunglasses'));
    keys(data, ['companion', 'dashboard', 'liveActivity']);
    companionShape(data.companion);
    expect(data.companion).toEqual(data.dashboard.companion);
    expect(data.companion).toMatchObject({ shells: 5, equippedAccessory: 'sunglasses', unlockedAccessories: ['none', 'sunglasses'] });
    synchronized(data);
    expect(envelope(await request('unlock', 'sunglasses')).data.companion.shells).toBe(5);
    const equipped = envelope(await request('equip', 'none')).data;
    expect(equipped.companion).toMatchObject({ shells: 5, equippedAccessory: 'none' });
    synchronized(equipped);
  });

  it('returns exact insufficient-shell message and never spends on a rejected unlock/equip', async () => {
    const failed = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action: 'unlock', accessoryId: 'boba_float' } }), 400);
    expect(failed.error.message).toBe('Not enough shells');
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action: 'equip', accessoryId: 'headphones' } }), 400);
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    expect(data.companion).toMatchObject({ shells: 20, unlockedAccessories: ['none'], equippedAccessory: 'none' });
  });

  it.each([{}, { action: 'buy', accessoryId: 'sunglasses' }, { action: 'unlock', accessoryId: 'cape' }, { action: 'equip' }, { action: 'equip', accessoryId: 'none', extra: true }])('validates accessory requests %j', async payload => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload }), 400);
  });

  it('preserves unlocked items and shells across Undo and Reset without resetting daily caps', async () => {
    await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action: 'unlock', accessoryId: 'sunglasses' } });
    for (let i = 0; i < 9; i++) {
      const drink = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 201).data;
      expect(drink.shellsEarned).toBe(i < 8 ? 5 : 0);
      const undone = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${drink.intake.id}`) })).data;
      expect(undone.dashboard.companion.shells).toBe(drink.dashboard.companion.shells);
    }
    for (let i = 0; i < 9; i++) {
      const result = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} }), 201).data;
      expect(result.shellsEarned).toBe(i < 8 ? 10 : 0);
    }
    const reset = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') })).data;
    expect(reset.dashboard.companion).toMatchObject({ shells: 125, level: 4, xp: 0, equippedAccessory: 'sunglasses' });
    const after = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 201).data;
    expect(after.shellsEarned).toBe(0);
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} }), 201).data.shellsEarned).toBe(0);
    now = new Date(2026, 11, 8, 8);
    expect(envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 201).data.shellsEarned).toBe(5);
  });

  it('requires at least 20 seconds before an eye break earns shells', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: { durationSec: 5 } }), 201);
    expect(data.shellsEarned).toBe(0);
    expect(data.dashboard.companion.shells).toBe(20);
  });

  it('accepts backdated ISO timestamps with offsets and distinguishes total from active caffeine', async () => {
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: {
      drinkType: 'ca_phe_sua_da', volumeMl: 200, customCaffeineMg: 400,
      loggedAt: new Date(now.getTime() - 10 * 3_600_000).toISOString().replace('Z', '+00:00'),
    } }), 201);
    expect(data.intake.loggedAt).toBe(new Date(now.getTime() - 10 * 3_600_000).toISOString());
    expect(data.dashboard.caffeine).toMatchObject({ totalLoggedMg: 400, activeCaffeineMg: 100, status: 'caution' });
    expect(data.dashboard.energy.state).toBe('Caffeine Caution');
    synchronized(data);
  });

  it.each(['not-a-date', '2026-02-30T10:00:00Z', '2026-12-07', '2099-01-01T00:00:00Z'])('rejects invalid/future loggedAt %s without earning shells', async loggedAt => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, loggedAt } }), 400);
    const data = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data;
    expect(data.companion.shells).toBe(20);
    expect(data.recentIntakes).toEqual([]);
  });

  it('never returns Peak Flow on any surface while caffeine is caution', async () => {
    await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 2000 } });
    for (let i = 0; i < 8; i++) await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} });
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'espresso', volumeMl: 60, customCaffeineMg: 600 } }), 201);
    expect(data.dashboard.caffeine.status).toBe('caution');
    expect(data.dashboard.energy.state).toBe('Caffeine Caution');
    expect(data.dashboard.energy.score).toBeLessThanOrEqual(60);
    expect(data.liveActivity.dynamicIsland.expanded.energyState).toBe('Caffeine Caution');
    expect(data.dashboard.companion.mood).toBe('overcaffeinated');
    expect(data.dashboard.caffeine.cutoffPassed).toBe(true);
    synchronized(data);
  });

  it('shows No Data Yet early in the morning and updates pacing after settings changes', async () => {
    now = new Date(2026, 11, 7, 9);
    const { data } = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    expect(data.energy).toMatchObject({ state: 'No Data Yet', isInsufficientData: true });
    expect(data.hydration.expectedByNowMl).toBe(213);
    const changed = envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { wakeTime: '09:00', onboardingCompleted: true } })).data;
    expect(changed.dashboard.hydration.expectedByNowMl).toBe(176);
    expect(changed.settings.onboardingCompleted).toBe(true);
  });

  it.each([{ wakeTime: '24:00' }, { wakeTime: '7:30' }, { onboardingCompleted: 1 }])('validates new settings %j', async payload => {
    envelope(await app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload }), 400);
  });

  it('isolates companion balances and accessory ownership between users', async () => {
    envelope(await app.inject({ method: 'POST', url: url('/companion/accessories'), headers: { 'x-user-id': 'alice' }, payload: { action: 'unlock', accessoryId: 'sunglasses' } }));
    const { data } = envelope(await app.inject({ method: 'GET', url: url('/dashboard'), headers: { 'x-user-id': 'bob' } }));
    expect(data.companion).toMatchObject({ shells: 20, unlockedAccessories: ['none'], equippedAccessory: 'none' });
  });
});

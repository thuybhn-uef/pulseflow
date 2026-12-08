import { afterEach, beforeEach, expect } from 'vitest';
import { buildApp } from '../../backend/src/bff/app.js';

export function bffContractContext() {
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
    keys(data.hydration, ['rawVolumeMl', 'effectiveHydrationMl', 'goalMl', 'percent', 'remainingMl', 'nextReminderInMin', 'expectedByNowMl', 'safety']);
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

  return { get app() { return app; }, set app(value: ReturnType<typeof buildApp>) { app = value; },
    get now() { return now; }, set now(value: Date) { now = value; },
    url, keys, envelope, companionShape, taskShape, focusShape, dashboardShape, liveShape, synchronized };
}

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';
import { shiftDays } from '../../../backend/src/domain/services/time.js';

let app: ReturnType<typeof buildApp>;
let now: Date;
const member = { 'x-user-id': 'v7-member' };
const cookieFrom = (response: { headers: Record<string, unknown> }) => {
  const values = response.headers['set-cookie'];
  return (Array.isArray(values) ? values : [String(values)]).find(value => value.startsWith('pf_session='))!.split(';')[0]!;
};

beforeEach(() => {
  now = new Date(2026, 11, 7, 12);
  app = buildApp({ databasePath: ':memory:', seed: false, clock: { now: () => new Date(now) },
    emailSender: { getDeliveryInfo: () => ({ configured: false, provider: 'dev_preview' }),
      send: async () => ({ delivery: 'dev_preview', provider: 'dev_preview' }) } });
});
afterEach(async () => { await app.close(); });

async function post(path: string, payload?: object, headers: Record<string, string> = member, status = 200) {
  const response = await app.inject({ method: 'POST', url: `/bff/v1${path}`, headers, payload });
  expect(response.statusCode, response.body).toBe(status);
  return response.json();
}
async function dashboard(headers: Record<string, string> = member) {
  const response = await app.inject({ method: 'GET', url: '/bff/v1/dashboard', headers });
  expect(response.statusCode).toBe(200);
  return response.json().data;
}
async function earnShells() {
  for (let i = 0; i < 8; i++) await post('/eye-breaks/complete', {}, member, 201);
}

describe('V7 HTTP progression contract and member gates', () => {
  it.each(['/checkin', '/streak/freeze/buy', '/companion/accessories'])('blocks guest cookie on %s even with a dev member header', async path => {
    const me = await app.inject({ method: 'GET', url: '/bff/v1/auth/me' });
    const cookie = cookieFrom(me);
    const body = await post(path, {}, { ...member, cookie }, 401);
    expect(body).toMatchObject({ ok: false, data: null, error: { code: 'UNAUTHORIZED',
      message: 'Sign in required to unlock accessories, check-in streaks, and streak shields' } });
    expect((await dashboard({ cookie })).progression.checkedInToday).toBe(false);
  });

  it('returns the complete initial progression shape', async () => {
    const p = (await dashboard()).progression;
    expect(Object.keys(p).sort()).toEqual(['checkedInToday', 'checkinDayInCycle', 'currentStreak', 'longestStreak',
      'streakFreezes', 'streakFreezeCost', 'streakStatus', 'lastBrokenStreak', 'xp', 'level', 'xpInCurrentLevel', 'nextLevelXp', 'dailyQuests'].sort());
    expect(p).toMatchObject({ checkedInToday: false, checkinDayInCycle: 1, currentStreak: 0, longestStreak: 0,
      streakFreezes: 0, streakFreezeCost: 30, streakStatus: 'new', lastBrokenStreak: 0, xp: 0, level: 1, xpInCurrentLevel: 0, nextLevelXp: 60 });
    expect(p.dailyQuests.map((q: any) => [q.id, q.xp, q.shells, q.completed, q.claimed])).toEqual([
      ['checkin', 15, 5, false, false], ['hydration', 25, 10, false, false], ['focus', 30, 15, false, false], ['wellness', 20, 10, false, false],
    ]);
  });

  it('continues Day 1/2, saves Day 4 using one shield, then reports a broken streak after two missed days', async () => {
    const first = (await post('/checkin')).data;
    expect(first).toMatchObject({ checkedIn: true, alreadyCheckedIn: false, dayInCycle: 1, xpEarned: 15,
      shellsEarned: 5, freezeEarned: false, usedFreeze: false, previousStreakBroken: 0 });
    expect(first.dashboard.progression).toMatchObject({ currentStreak: 1, xp: 15, streakStatus: 'active', checkedInToday: true });
    expect(first.dashboard.companion.shells).toBe(25);
    const repeat = (await post('/checkin')).data;
    expect(repeat).toMatchObject({ alreadyCheckedIn: true, xpEarned: 0, shellsEarned: 0, freezeEarned: false });
    expect(repeat.dashboard.progression.xp).toBe(15);
    expect((await post('/quests/checkin/claim')).data).toMatchObject({ alreadyClaimed: true, shellsEarned: 0 });
    now = shiftDays(now, 1);
    expect((await dashboard()).progression.streakStatus).toBe('at_risk');
    const second = (await post('/checkin')).data;
    expect(second).toMatchObject({ dayInCycle: 2, xpEarned: 20, shellsEarned: 5 });
    expect((await post('/streak/freeze/buy')).data.streakFreezes).toBe(1);
    now = shiftDays(now, 2);
    expect((await dashboard()).progression).toMatchObject({ currentStreak: 2, streakStatus: 'at_risk', streakFreezes: 1 });
    const saved = (await post('/checkin')).data;
    expect(saved).toMatchObject({ dayInCycle: 3, usedFreeze: true, previousStreakBroken: 0 });
    expect(saved.dashboard.progression).toMatchObject({ currentStreak: 3, streakStatus: 'saved_by_freeze', streakFreezes: 0 });
    expect((await dashboard()).progression.streakStatus).toBe('saved_by_freeze');
    expect((await post('/checkin')).data.usedFreeze).toBe(false);
    now = shiftDays(now, 3);
    expect((await dashboard()).progression).toMatchObject({ currentStreak: 0, lastBrokenStreak: 3, longestStreak: 3, streakStatus: 'broken' });
    // Reading a broken streak repeatedly must not erase the previous streak.
    await dashboard();
    const restarted = (await post('/checkin')).data;
    expect(restarted).toMatchObject({ dayInCycle: 1, previousStreakBroken: 3, usedFreeze: false, xpEarned: 15 });
    expect(restarted.dashboard.progression).toMatchObject({ currentStreak: 1, longestStreak: 3, lastBrokenStreak: 3 });
  });

  it('breaks a one-day-missed streak without a shield', async () => {
    await post('/checkin');
    now = shiftDays(now, 2);
    const result = (await post('/checkin')).data;
    expect(result).toMatchObject({ previousStreakBroken: 1, dayInCycle: 1, usedFreeze: false });
    expect(result.dashboard.progression.currentStreak).toBe(1);
  });

  it('grants exact escalating rewards, Day 7 free shield, and wraps the cycle on Day 8', async () => {
    const rewards = [[15, 5], [20, 5], [25, 10], [25, 10], [30, 15], [35, 15], [50, 25], [15, 5]];
    let xp = 0;
    let shells = 20;
    for (let i = 0; i < rewards.length; i++) {
      const [xpEarned, shellsEarned] = rewards[i]!;
      const data = (await post('/checkin')).data;
      xp += xpEarned!;
      shells += shellsEarned!;
      expect(data).toMatchObject({ dayInCycle: i % 7 + 1, xpEarned, shellsEarned, freezeEarned: i === 6 });
      expect(data.dashboard.progression).toMatchObject({ xp, currentStreak: i + 1, streakFreezes: i >= 6 ? 1 : 0 });
      expect(data.dashboard.companion.shells).toBe(shells);
      expect(data.liveActivity.companion.shells).toBe(shells);
      expect((await post('/checkin')).data).toMatchObject({ xpEarned: 0, shellsEarned: 0, freezeEarned: false });
      now = shiftDays(now, 1);
    }
  });

  it('deducts exactly 30 shells per shield and rejects insufficient funds or exceeding three', async () => {
    const insufficient = await post('/streak/freeze/buy', {}, member, 400);
    expect(insufficient.error).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Not enough shells' });
    expect((await dashboard()).companion.shells).toBe(20);
    await earnShells();
    for (let i = 1; i <= 3; i++) {
      const data = (await post('/streak/freeze/buy')).data;
      expect(data.streakFreezes).toBe(i);
      expect(data.dashboard.companion.shells).toBe(100 - i * 30);
    }
    const capped = await post('/streak/freeze/buy', {}, member, 400);
    expect(capped.error.code).toBe('VALIDATION_ERROR');
    expect((await dashboard()).progression.streakFreezes).toBe(3);
    expect((await dashboard()).companion.shells).toBe(10);
  });

  it('caps Day 7 free shields at three', async () => {
    await earnShells();
    for (let i = 0; i < 3; i++) await post('/streak/freeze/buy');
    for (let day = 1; day <= 7; day++) {
      const data = (await post('/checkin')).data;
      if (day === 7) expect(data).toMatchObject({ xpEarned: 50, shellsEarned: 25, freezeEarned: false,
        dashboard: { progression: { streakFreezes: 3 } } });
      now = shiftDays(now, 1);
    }
  });

  it('does not save two missed days even when a shield is available', async () => {
    await earnShells();
    await post('/streak/freeze/buy');
    await post('/checkin');
    now = shiftDays(now, 3);
    const data = (await post('/checkin')).data;
    expect(data).toMatchObject({ previousStreakBroken: 1, usedFreeze: false, dayInCycle: 1 });
    expect(data.dashboard.progression.streakFreezes).toBe(1);
  });

  it('auto-awards hydration, focus and wellness XP while claiming bonus shells once', async () => {
    const below = (await post('/intakes', { drinkType: 'water', volumeMl: 1000 }, member, 201)).data;
    expect(below.dashboard.progression.xp).toBe(0);
    // Cross the quest threshold at a safe pace so both drink rewards still apply in V13.
    now = new Date(now.getTime() + 61 * 60_000);
    const water = (await post('/intakes', { drinkType: 'water', volumeMl: 119 }, member, 201)).data;
    expect(water.dashboard.progression.xp).toBe(25);
    expect(water.dashboard.companion.shells).toBe(30);
    const focus = (await post('/focus/complete', { durationMin: 25 }, member, 201)).data;
    expect(focus.dashboard.progression.xp).toBe(55);
    expect(focus.dashboard.companion.shells).toBe(45);
    const wellness = (await post('/eye-breaks/complete', {}, member, 201)).data;
    expect(wellness.dashboard.progression.xp).toBe(75);
    expect(wellness.dashboard.companion.shells).toBe(55);
    let balance = 55;
    for (const [id, shells] of [['hydration', 10], ['focus', 15], ['wellness', 10]] as const) {
      const data = (await post(`/quests/${id}/claim`)).data;
      balance += shells;
      expect(data).toMatchObject({ questId: id, alreadyClaimed: false, shellsEarned: shells });
      expect(data.dashboard.companion.shells).toBe(balance);
      expect(data.dashboard.progression.xp).toBe(75);
      expect(data.dashboard.progression.dailyQuests.find((q: any) => q.id === id)).toMatchObject({ completed: true, claimed: true });
      expect((await post(`/quests/${id}/claim`)).data).toMatchObject({ alreadyClaimed: true, shellsEarned: 0 });
    }
    expect((await dashboard()).progression.xp).toBe(75);
  });

  it('completes wellness through a task and retains XP/claims through undo, deletion and reset', async () => {
    const task = (await post('/tasks', { title: 'Ship' }, member, 201)).data.task;
    const done = await app.inject({ method: 'PATCH', url: `/bff/v1/tasks/${task.id}`, headers: member, payload: { done: true } });
    expect(done.statusCode).toBe(200);
    expect(done.json().data.dashboard.progression.xp).toBe(20);
    await post('/quests/wellness/claim');
    await post('/day/reset');
    const empty = await dashboard();
    expect(empty.progression).toMatchObject({ xp: 20 });
    expect(empty.progression.dailyQuests.find((q: any) => q.id === 'wellness')).toMatchObject({ current: 0, completed: false, claimed: true });
    await post('/eye-breaks/complete', {}, member, 201);
    expect((await dashboard()).progression.xp).toBe(20);
    expect((await post('/quests/wellness/claim')).data.shellsEarned).toBe(0);
    now = shiftDays(now, 1);
    const tomorrow = (await post('/eye-breaks/complete', {}, member, 201)).data;
    expect(tomorrow.dashboard.progression.xp).toBe(40);
    expect((await post('/quests/wellness/claim')).data.shellsEarned).toBe(10);
  });

  it('rejects incomplete/unknown claims and isolates quest rewards by user', async () => {
    expect((await post('/quests/focus/claim', {}, member, 400)).error.code).toBe('VALIDATION_ERROR');
    expect((await post('/quests/invalid/claim', {}, member, 400)).error.code).toBe('VALIDATION_ERROR');
    await post('/focus/complete', { durationMin: 25 }, member, 201);
    const other = { 'x-user-id': 'other-member' };
    expect((await post('/quests/focus/claim', {}, other, 400)).error.code).toBe('VALIDATION_ERROR');
    expect((await dashboard(other)).progression.xp).toBe(0);
  });

  it('awards wellness for completing an older task today and respects local midnight for check-in', async () => {
    now = new Date(2026, 11, 7, 23, 59, 59);
    const task = (await post('/tasks', { title: 'Finish tomorrow' }, member, 201)).data.task;
    await post('/checkin');
    now = new Date(2026, 11, 8, 0, 0, 1);
    const checkin = (await post('/checkin')).data;
    expect(checkin).toMatchObject({ alreadyCheckedIn: false, dayInCycle: 2 });
    expect(checkin.dashboard.progression.xp).toBe(35);
    const completed = await app.inject({ method: 'PATCH', url: `/bff/v1/tasks/${task.id}`, headers: member, payload: { done: true } });
    expect(completed.statusCode).toBe(200);
    expect(completed.json().data.dashboard.progression.xp).toBe(55);
    expect((await post('/quests/wellness/claim')).data).toMatchObject({ shellsEarned: 10, alreadyClaimed: false });
  });

  it('handles simultaneous check-in and claim requests idempotently', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => post('/checkin')));
    expect(results.filter(result => !result.data.alreadyCheckedIn)).toHaveLength(1);
    await post('/focus/complete', { durationMin: 25 }, member, 201);
    const claims = await Promise.all(Array.from({ length: 6 }, () => post('/quests/focus/claim')));
    expect(claims.filter(result => !result.data.alreadyClaimed)).toHaveLength(1);
    expect((await dashboard()).progression.xp).toBe(45);
    expect((await dashboard()).companion.shells).toBe(55);
  });

  it('merges guest XP and shell claims on verify-email and later login without awarding them twice', async () => {
    const guest = { cookie: cookieFrom(await app.inject({ method: 'GET', url: '/bff/v1/auth/me' })) };
    await post('/focus/complete', { durationMin: 25 }, guest, 201);
    await post('/quests/focus/claim', {}, guest);
    const registration = (await post('/auth/register', { name: 'V7 Member', email: 'v7@example.com', password: 'Password123!' }, guest, 201)).data;
    const verified = await app.inject({ method: 'POST', url: '/bff/v1/auth/verify-email', headers: guest,
      payload: { email: 'v7@example.com', code: registration.devPreviewCode } });
    expect(verified.statusCode, verified.body).toBe(200);
    expect(verified.json().data).toMatchObject({ mergedFromGuest: true, dashboard: { progression: { xp: 30 } } });
    const account = { cookie: cookieFrom(verified) };
    expect((await post('/quests/focus/claim', {}, account)).data).toMatchObject({ alreadyClaimed: true, shellsEarned: 0 });
    expect((await post('/checkin', {}, account)).data.dashboard.progression.xp).toBe(45);
    const anotherGuest = { cookie: cookieFrom(await app.inject({ method: 'GET', url: '/bff/v1/auth/me' })) };
    await post('/eye-breaks/complete', {}, anotherGuest, 201);
    const login = await app.inject({ method: 'POST', url: '/bff/v1/auth/login', headers: anotherGuest,
      payload: { email: 'v7@example.com', password: 'Password123!' } });
    expect(login.statusCode, login.body).toBe(200);
    expect(login.json().data).toMatchObject({ mergedFromGuest: true, dashboard: { progression: { xp: 65, currentStreak: 1 } } });
    const loggedIn = { cookie: cookieFrom(login) };
    expect((await dashboard(loggedIn)).progression.xp).toBe(65);
    expect((await post('/quests/wellness/claim', {}, loggedIn)).data.shellsEarned).toBe(10);
    const retry = await post('/auth/login', { email: 'v7@example.com', password: 'Password123!' }, anotherGuest);
    expect(retry.data.dashboard.progression.xp).toBe(65);
  });
});

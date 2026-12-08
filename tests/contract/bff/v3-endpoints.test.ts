import { describe, expect, it } from 'vitest';
import { bffContractContext } from '../../support/bff-contract.js';

const context = bffContractContext();
const { url, keys, envelope, taskShape, focusShape, synchronized } = context;

describe('all four new V3 BFF endpoints', () => {
  it('POST tasks creates a trimmed record with synchronized snapshots and no task reward', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: '  Build API  ' } }), 201);
    keys(data, ['task', 'dashboard', 'liveActivity']);
    taskShape(data.task);
    expect(data.task).toMatchObject({ title: 'Build API', done: false, focusMinutes: 0, createdAt: context.now.toISOString(), completedAt: null });
    expect(data.dashboard.tasks).toEqual([data.task]);
    expect(data.dashboard.companion.shells).toBe(20);
    synchronized(data);
  });

  it('PATCH tasks changes title/done, rewards the first completion, and DELETE tasks returns deletedId', async () => {
    const created = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Review' } }), 201).data;
    const taskUrl = url(`/tasks/${created.task.id}`);
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { title: '  Reviewed  ', done: true } }));
    keys(data, ['task', 'shellsEarned', 'dashboard', 'liveActivity']);
    expect(data).toMatchObject({ task: { title: 'Reviewed', done: true, completedAt: context.now.toISOString() }, shellsEarned: 15 });
    expect(data.dashboard.companion.shells).toBe(35);
    synchronized(data);
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: {} })).data.task).toEqual(data.task);
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: true } })).data.shellsEarned).toBe(0);
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: false } }));
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: true } })).data.shellsEarned).toBe(0);
    const removed = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: taskUrl })).data;
    keys(removed, ['deletedId', 'dashboard', 'liveActivity']);
    expect(removed.deletedId).toBe(created.task.id);
    expect(removed.dashboard.tasks).toEqual([]);
    expect(removed.dashboard.companion.shells).toBe(35);
    synchronized(removed);
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: taskUrl }), 404);
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: taskUrl, payload: { done: true } }), 404);
  });

  it('POST focus/complete links a task, accumulates minutes and returns combined focus/task shells', async () => {
    const { task } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Ship V3' } }), 201).data;
    const request = (payload: object) => context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload });
    const first = envelope(await request({ durationMin: 25, taskId: task.id }), 201).data;
    keys(first, ['focusSession', 'shellsEarned', 'dashboard', 'liveActivity']);
    focusShape(first.focusSession);
    expect(first).toMatchObject({ focusSession: { durationMin: 25, taskId: task.id, taskTitle: 'Ship V3', completedAt: context.now.toISOString() }, shellsEarned: 15 });
    expect(first.dashboard.tasks[0]).toMatchObject({ done: false, focusMinutes: 25 });
    synchronized(first);
    const completed = envelope(await request({ durationMin: 15, taskId: task.id, taskTitle: 'Finish release', markTaskDone: true }), 201).data;
    expect(completed).toMatchObject({ shellsEarned: 30, focusSession: { taskTitle: 'Finish release' } });
    expect(completed.dashboard.tasks[0]).toMatchObject({ done: true, focusMinutes: 40, completedAt: context.now.toISOString() });
    expect(completed.dashboard.focus).toEqual({ completedSessionsToday: 2, totalFocusMinutesToday: 40,
      recentSessions: [completed.focusSession, first.focusSession] });
    expect(completed.liveActivity.dynamicIsland.expanded).toMatchObject({ focusMinutesToday: 40, tasksCompleted: 1, tasksTotal: 1 });
    synchronized(completed);
  });

  it.each([1, 1.5, 120])('accepts focus duration %s without a linked task', async durationMin => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload: { durationMin } }), 201);
    expect(data).toMatchObject({ focusSession: { durationMin, taskId: null, taskTitle: null }, shellsEarned: 15 });
    synchronized(data);
  });

  it('accepts a 120-character standalone focus title without creating a daily task', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'),
      payload: { durationMin: 25, taskTitle: 'x'.repeat(120), markTaskDone: true } }), 201);
    expect(data.focusSession.taskTitle).toBe('x'.repeat(120));
    expect(data.dashboard.tasks).toEqual([]);
    synchronized(data);
  });

  it('returns the exact max-three validation error, counts completed tasks, and frees a slot after deletion', async () => {
    const records = [];
    for (const title of ['First', 'Second', 'Third']) {
      records.push(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title } }), 201).data.task);
    }
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url(`/tasks/${records[0].id}`), payload: { done: true } }));
    const failed = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Fourth' } }), 400);
    expect(failed.error.message).toBe('Maximum 3 daily focus tasks reached');
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.tasks.map((task: any) => task.id))
      .toEqual(records.map(task => task.id));
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/tasks/${records[1].id}`) }));
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Replacement' } }), 201);
  });

  it('isolates tasks, linked focus, reward balances and the max-three cap by user', async () => {
    const alice = { 'x-user-id': 'alice' };
    const bob = { 'x-user-id': 'bob' };
    const { task } = envelope(await context.app.inject({ method: 'POST', url: url('/tasks'), headers: alice, payload: { title: 'Private' } }), 201).data;
    envelope(await context.app.inject({ method: 'PATCH', url: url(`/tasks/${task.id}`), headers: bob, payload: { done: true } }), 404);
    envelope(await context.app.inject({ method: 'DELETE', url: url(`/tasks/${task.id}`), headers: bob }), 404);
    envelope(await context.app.inject({ method: 'POST', url: url('/focus/complete'), headers: bob, payload: { durationMin: 25, taskId: task.id } }), 404);
    for (let i = 0; i < 3; i++) envelope(await context.app.inject({ method: 'POST', url: url('/tasks'), headers: bob, payload: { title: `Bob ${i}` } }), 201);
    const data = envelope(await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: bob })).data;
    expect(data).toMatchObject({ companion: { shells: 20 }, focus: { completedSessionsToday: 0 } });
    expect(envelope(await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: alice })).data.tasks).toEqual([task]);
  });

  it('keeps reward caps through reset, delete/recreate and focus-linked completions', async () => {
    for (let i = 0; i < 7; i++) {
      const { task } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: `Round ${i}` } }), 201).data;
      const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'),
        payload: { durationMin: 25, taskId: task.id, markTaskDone: true } }), 201);
      expect(data.shellsEarned).toBe(i < 3 ? 30 : i < 6 ? 15 : 0);
      const reset = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') })).data;
      expect(reset.dashboard).toMatchObject({ tasks: [], focus: { completedSessionsToday: 0, totalFocusMinutesToday: 0 }, sugar: { totalSugarG: 0 } });
      synchronized(reset);
    }
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.companion.shells).toBe(155);
  });

  it.each([{}, { title: '' }, { title: '   ' }, { title: 'x'.repeat(121) }, { title: 42 }, { title: 'Valid', extra: true }])
    ('strictly rejects invalid task creation %j', async payload => {
      envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload }), 400);
      expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.tasks).toEqual([]);
    });

  it.each([{ title: '' }, { title: '   ' }, { title: 'x'.repeat(121) }, { done: 'true' }, { done: null }, { extra: true }])
    ('strictly rejects invalid task updates %j without mutating the task', async payload => {
      const { task } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/tasks'), payload: { title: 'Valid' } }), 201).data;
      envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url(`/tasks/${task.id}`), payload }), 400);
      expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data.tasks).toEqual([task]);
    });

  it.each([{}, { durationMin: 0 }, { durationMin: 121 }, { durationMin: '25' }, { durationMin: null },
    { durationMin: 25, taskId: '' }, { durationMin: 25, taskId: 1 }, { durationMin: 25, taskTitle: 'x'.repeat(121) },
    { durationMin: 25, markTaskDone: 'true' }, { durationMin: 25, extra: true }])
    ('strictly rejects invalid focus completion %j without rewards', async payload => {
      envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload }), 400);
      expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data).toMatchObject({
        focus: { completedSessionsToday: 0 }, companion: { shells: 20 }, tasks: [] });
    });

  it('returns 404 for a missing linked task without recording focus or rewards', async () => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/focus/complete'), payload: { durationMin: 25, taskId: 'missing' } }), 404);
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data).toMatchObject({
      focus: { completedSessionsToday: 0 }, companion: { shells: 20 } });
  });
});

describe('V3 sugar BFF contract', () => {
  it('scales sugar, overrides explicit zero, aggregates crash risk and updates every surface after Undo', async () => {
    const first = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'milk_tea', volumeMl: 200 } }), 201).data;
    expect(first.intake.sugarG).toBe(18);
    expect(first.dashboard.sugar).toEqual({ totalSugarG: 18, limitG: 36, status: 'low' });
    synchronized(first);
    const second = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'bac_xiu', volumeMl: 220 } }), 201).data;
    expect(second.dashboard.sugar).toEqual({ totalSugarG: 46, limitG: 36, status: 'crash_risk' });
    synchronized(second);
    const zero = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'milk_tea', volumeMl: 400, customSugarG: 0 } }), 201).data;
    expect(zero.intake.sugarG).toBe(0);
    const undone = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${second.intake.id}`) })).data;
    expect(undone.dashboard.sugar.totalSugarG).toBe(18);
    synchronized(undone);
    const reset = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') })).data;
    expect(reset.dashboard.sugar).toEqual({ totalSugarG: 0, limitG: 36, status: 'low' });
    synchronized(reset);
  });

  it.each([0, 12.5, 36, 150])('accepts custom sugar %s grams', async customSugarG => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, customSugarG } }), 201);
    expect(data.intake.sugarG).toBe(customSugarG);
    expect(data.dashboard.sugar.totalSugarG).toBe(customSugarG);
    synchronized(data);
  });

  it.each([-1, 150.1, '20', null])('rejects invalid custom sugar %s', async customSugarG => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, customSugarG } }), 400);
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data).toMatchObject({ recentIntakes: [], sugar: { totalSugarG: 0 }, companion: { shells: 20 } });
  });

  it('counts only todayâ€™s sugar when an intake is backdated', async () => {
    const loggedAt = new Date(2026, 11, 6, 12).toISOString();
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'milk_tea', volumeMl: 400, loggedAt } }), 201);
    expect(data.intake.sugarG).toBe(36);
    expect(data.dashboard.sugar.totalSugarG).toBe(0);
    synchronized(data);
  });
});

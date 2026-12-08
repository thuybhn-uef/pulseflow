import { describe, expect, it } from 'vitest';
import { bffContractContext } from '../../support/bff-contract.js';

const context = bffContractContext();
const { url, keys, envelope, companionShape, synchronized } = context;

describe('V2 companion and rhythm contract behavior', () => {
  it('POST companion/accessories unlocks, charges once, auto-equips, then equips an owned item', async () => {
    const request = (action: string, accessoryId: string) => context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action, accessoryId } });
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
    const failed = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action: 'unlock', accessoryId: 'boba_float' } }), 400);
    expect(failed.error.message).toBe('Not enough shells');
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action: 'equip', accessoryId: 'headphones' } }), 400);
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    expect(data.companion).toMatchObject({ shells: 20, unlockedAccessories: ['none'], equippedAccessory: 'none' });
  });

  it.each([{}, { action: 'buy', accessoryId: 'sunglasses' }, { action: 'unlock', accessoryId: 'cape' }, { action: 'equip' }, { action: 'equip', accessoryId: 'none', extra: true }])('validates accessory requests %j', async payload => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload }), 400);
  });

  it('preserves unlocked items and shells across Undo and Reset without resetting daily caps', async () => {
    await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/companion/accessories'), payload: { action: 'unlock', accessoryId: 'sunglasses' } });
    for (let i = 0; i < 9; i++) {
      const drink = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 201).data;
      expect(drink.shellsEarned).toBe(i < 8 ? 5 : 0);
      const undone = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'DELETE', url: url(`/intakes/${drink.intake.id}`) })).data;
      expect(undone.dashboard.companion.shells).toBe(drink.dashboard.companion.shells);
    }
    for (let i = 0; i < 9; i++) {
      const result = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} }), 201).data;
      expect(result.shellsEarned).toBe(i < 8 ? 10 : 0);
    }
    const reset = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/day/reset') })).data;
    expect(reset.dashboard.companion).toMatchObject({ shells: 125, level: 4, xp: 0, equippedAccessory: 'sunglasses' });
    const after = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 201).data;
    expect(after.shellsEarned).toBe(0);
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} }), 201).data.shellsEarned).toBe(0);
    context.now = new Date(2026, 11, 8, 8);
    expect(envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250 } }), 201).data.shellsEarned).toBe(5);
  });

  it('requires at least 20 seconds before an eye break earns shells', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: { durationSec: 5 } }), 201);
    expect(data.shellsEarned).toBe(0);
    expect(data.dashboard.companion.shells).toBe(20);
  });

  it('accepts backdated ISO timestamps with offsets and distinguishes total from active caffeine', async () => {
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: {
      drinkType: 'ca_phe_sua_da', volumeMl: 200, customCaffeineMg: 400,
      loggedAt: new Date(context.now.getTime() - 10 * 3_600_000).toISOString().replace('Z', '+00:00'),
    } }), 201);
    expect(data.intake.loggedAt).toBe(new Date(context.now.getTime() - 10 * 3_600_000).toISOString());
    expect(data.dashboard.caffeine).toMatchObject({ totalLoggedMg: 400, activeCaffeineMg: 100, status: 'caution' });
    expect(data.dashboard.energy.state).toBe('Caffeine Caution');
    synchronized(data);
  });

  it.each(['not-a-date', '2026-02-30T10:00:00Z', '2026-12-07', '2099-01-01T00:00:00Z'])('rejects invalid/future loggedAt %s without earning shells', async loggedAt => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 250, loggedAt } }), 400);
    const data = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') })).data;
    expect(data.companion.shells).toBe(20);
    expect(data.recentIntakes).toEqual([]);
  });

  it('never returns Peak Flow on any surface while caffeine is caution', async () => {
    await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'water', volumeMl: 2000 } });
    for (let i = 0; i < 8; i++) await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/eye-breaks/complete'), payload: {} });
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'POST', url: url('/intakes'), payload: { drinkType: 'espresso', volumeMl: 60, customCaffeineMg: 600 } }), 201);
    expect(data.dashboard.caffeine.status).toBe('caution');
    expect(data.dashboard.energy.state).toBe('Caffeine Caution');
    expect(data.dashboard.energy.score).toBeLessThanOrEqual(60);
    expect(data.liveActivity.dynamicIsland.expanded.energyState).toBe('Caffeine Caution');
    expect(data.dashboard.companion.mood).toBe('overcaffeinated');
    expect(data.dashboard.caffeine.cutoffPassed).toBe(true);
    synchronized(data);
  });

  it('shows No Data Yet early in the morning and updates pacing after settings changes', async () => {
    context.now = new Date(2026, 11, 7, 9);
    const { data } = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'GET', url: url('/dashboard') }));
    expect(data.energy).toMatchObject({ state: 'No Data Yet', isInsufficientData: true });
    expect(data.hydration.expectedByNowMl).toBe(213);
    const changed = envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload: { wakeTime: '09:00', onboardingCompleted: true } })).data;
    expect(changed.dashboard.hydration.expectedByNowMl).toBe(176);
    expect(changed.settings.onboardingCompleted).toBe(true);
  });

  it.each([{ wakeTime: '24:00' }, { wakeTime: '7:30' }, { onboardingCompleted: 1 }])('validates new settings %j', async payload => {
    envelope(await context.app.inject({ headers: { 'x-user-id': 'demo-user' }, method: 'PATCH', url: url('/settings'), payload }), 400);
  });

  it('isolates companion balances and accessory ownership between users', async () => {
    envelope(await context.app.inject({ method: 'POST', url: url('/companion/accessories'), headers: { 'x-user-id': 'alice' }, payload: { action: 'unlock', accessoryId: 'sunglasses' } }));
    const { data } = envelope(await context.app.inject({ method: 'GET', url: url('/dashboard'), headers: { 'x-user-id': 'bob' } }));
    expect(data.companion).toMatchObject({ shells: 20, unlockedAccessories: ['none'], equippedAccessory: 'none' });
  });
});

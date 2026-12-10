import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';

let app: ReturnType<typeof buildApp>;
const member = { 'x-user-id': 'v11-member' };
const now = new Date(2026, 11, 8, 12);
beforeEach(() => {
  app = buildApp({ databasePath: ':memory:', seed: false, clock: { now: () => new Date(now) },
    emailSender: { getDeliveryInfo: () => ({ configured: false, provider: 'dev_preview' }),
      send: async () => ({ delivery: 'dev_preview', provider: 'dev_preview' }) } });
});
afterEach(async () => { await app.close(); });

function sessionCookie(response: { headers: Record<string, unknown> }) {
  const cookies = response.headers['set-cookie'];
  return (Array.isArray(cookies) ? cookies : [String(cookies)]).find(value => value.startsWith('pf_session='))!.split(';')[0]!;
}

async function post(path: string, payload: object, status = 200, headers: Record<string, string> = member) {
  const response = await app.inject({ method: 'POST', url: `/bff/v1${path}`, headers, payload });
  expect(response.statusCode, response.body).toBe(status);
  const body = response.json();
  expect(body.meta).toEqual({ timestamp: now.toISOString(), layer: 'bff', version: 'v1' });
  expect(body.ok).toBe(status < 400);
  if (status >= 400) expect(body).toMatchObject({ data: null, error: { code: status === 401 ? 'UNAUTHORIZED' : 'VALIDATION_ERROR' } });
  else expect(body.error).toBeNull();
  return body;
}
const pair = (action: string, itemId = 'sea_otter', status = 200, headers: Record<string, string> = member) =>
  post('/companion/shop', { category: 'pair', action, itemId }, status, headers);

async function dashboard(headers: Record<string, string> = member) {
  const response = await app.inject({ method: 'GET', url: '/bff/v1/dashboard', headers });
  expect(response.statusCode, response.body).toBe(200);
  return response.json().data;
}
async function fund(count = 8, headers: Record<string, string> = member) {
  for (let i = 0; i < count; i++) await post('/eye-breaks/complete', {}, 201, headers);
}

function synchronized(data: any) {
  expect(data.companion).toEqual(data.dashboard.companion);
  expect(data.liveActivity.companion.pairedSpecies).toEqual(data.companion.pairedSpecies);
  expect(data.liveActivity.companion.pairCatalog).toEqual(data.companion.pairCatalog);
  expect(data.companion.pairCatalog).toHaveLength(5);
  for (const item of data.companion.pairCatalog) {
    expect(Object.keys(item).sort()).toEqual(['costShells', 'label', 'mateName', 'paired', 'species', 'speciesUnlocked']);
    expect(item.speciesUnlocked).toBe(data.companion.unlockedSpecies.includes(item.species));
    expect(item.paired).toBe(data.companion.pairedSpecies.includes(item.species));
  }
}

describe('V11 pair mate BFF contract', () => {
  it('publishes all five mates with exact labels, prices, and initial ownership', async () => {
    const data = await dashboard();
    expect(data.companion.pairedSpecies).toEqual([]);
    expect(data.companion.pairCatalog).toEqual([
      { species: 'sea_otter', mateName: 'Mây', label: 'Mây · Otter Mate', costShells: 50, speciesUnlocked: true, paired: false },
      { species: 'capybara', mateName: 'Mít', label: 'Mít · Capybara Mate', costShells: 55, speciesUnlocked: false, paired: false },
      { species: 'axolotl', mateName: 'Bông', label: 'Bông · Axolotl Mate', costShells: 65, speciesUnlocked: false, paired: false },
      { species: 'seal', mateName: 'Kem', label: 'Kem · Seal Mate', costShells: 75, speciesUnlocked: false, paired: false },
      { species: 'penguin', mateName: 'Bi', label: 'Bi · Penguin Mate', costShells: 85, speciesUnlocked: false, paired: false },
    ]);
  });

  it('adopts the otter mate for 50 shells, persists on GET, and charges once for concurrent retries', async () => {
    await fund(3); // 20 starter shells + 30 earned = exactly 50.
    const responses = await Promise.all([pair('unlock'), pair('unlock')]);
    for (const response of responses) {
      synchronized(response.data);
      expect(response.data.companion).toMatchObject({ shells: 0, species: 'sea_otter', pairedSpecies: ['sea_otter'] });
    }
    const equipped = (await pair('equip')).data;
    expect(equipped.companion).toEqual(responses[0].data.companion);
    expect((await dashboard()).companion).toEqual(equipped.companion);
    const live = await app.inject({ method: 'GET', url: '/bff/v1/live-activity', headers: member });
    expect(live.statusCode, live.body).toBe(200);
    expect(live.json().data.companion).toEqual(equipped.liveActivity.companion);
    expect((await dashboard({ 'x-user-id': 'another' })).companion).toMatchObject({ pairedSpecies: [], shells: 20 });
  });

  it('selects the paired species on adoption and subsequent equip or unlock with zero balance', async () => {
    await fund(); // 100 shells + 3 drinks (15) = 115: 60 for species + 55 for mate.
    for (let i = 0; i < 3; i++) await post('/intakes', { drinkType: 'water', volumeMl: 250 }, 201);
    await post('/companion/shop', { category: 'species', action: 'unlock', itemId: 'capybara' });
    const adopted = (await pair('unlock', 'capybara')).data;
    synchronized(adopted);
    expect(adopted.companion).toMatchObject({ shells: 0, species: 'capybara', pairedSpecies: ['capybara'] });
    for (const action of ['equip', 'unlock']) {
      await post('/companion/shop', { category: 'species', action: 'equip', itemId: 'sea_otter' });
      expect((await pair(action, 'capybara')).data.companion).toEqual(adopted.companion);
    }
  });

  it('rejects insufficient shells, locked species, and unowned pair equip with exact messages and no writes', async () => {
    const before = (await dashboard()).companion;
    expect((await pair('unlock', 'sea_otter', 400)).error.message).toBe('Not enough shells');
    expect((await pair('equip', 'sea_otter', 400)).error.message).toBe('Item is not unlocked');
    expect((await pair('unlock', 'capybara', 400)).error.message).toBe('Unlock species before adopting a mate');
    expect((await dashboard()).companion).toEqual(before);
    await fund();
    const funded = (await dashboard()).companion;
    expect((await pair('unlock', 'penguin', 400)).error.message).toBe('Unlock species before adopting a mate');
    expect((await dashboard()).companion).toEqual(funded);
  });

  it.each([
    { category: 'pair', action: 'unlock', itemId: 'unknown' },
    { category: 'pair', action: 'unlock', itemId: 'sunlit_cove' },
    { category: 'pair', action: 'unlock', itemId: 'constructor' },
    { category: 'pair', action: 'buy', itemId: 'sea_otter' },
    { category: 'pair', action: 'unlock', itemId: '' },
    { category: 'pair', action: 'unlock', itemId: 123 },
    { category: 'pair', action: 'unlock', itemId: 'sea_otter', shells: 1000 },
  ])('rejects invalid pair payload %j without modifying state', async payload => {
    await post('/companion/shop', payload, 400);
    expect((await dashboard()).companion).toMatchObject({ pairedSpecies: [], shells: 20 });
  });

  it('blocks anonymous and cookie guests even with enough shells or a conflicting member header', async () => {
    await pair('unlock', 'sea_otter', 401, {});
    const me = await app.inject({ method: 'GET', url: '/bff/v1/auth/me' });
    const guestHeaders = { cookie: sessionCookie(me) };
    await fund(8, guestHeaders);
    await pair('unlock', 'sea_otter', 401, guestHeaders);
    await pair('equip', 'sea_otter', 401, { ...member, ...guestHeaders });
    expect((await dashboard(guestHeaders)).companion).toMatchObject({ pairedSpecies: [], shells: 100 });
  });

  it('allows a verified member cookie to adopt a mate without the development header', async () => {
    const me = await app.inject({ method: 'GET', url: '/bff/v1/auth/me' });
    const guestHeaders = { cookie: sessionCookie(me) };
    const registered = await post('/auth/register', { name: 'Pair Member', email: 'pair@example.com', password: 'valid password' }, 201, guestHeaders);
    const verified = await app.inject({ method: 'POST', url: '/bff/v1/auth/verify-email', headers: guestHeaders,
      payload: { email: registered.data.email, code: registered.data.devPreviewCode } });
    expect(verified.statusCode, verified.body).toBe(200);
    const headers = { cookie: sessionCookie(verified) };
    await fund(3, headers);
    const data = (await pair('unlock', 'sea_otter', 200, headers)).data;
    synchronized(data);
    expect(data.companion).toMatchObject({ pairedSpecies: ['sea_otter'], shells: 0 });
  });
});

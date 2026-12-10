import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../../backend/src/bff/app.js';

let app: ReturnType<typeof buildApp>;
const member = { 'x-user-id': 'v8-member' };
const now = new Date(2026, 11, 8, 12);
function sessionCookie(response: { headers: Record<string, unknown> }) {
  const cookies = response.headers['set-cookie'];
  return (Array.isArray(cookies) ? cookies : [String(cookies)]).find(value => value.startsWith('pf_session='))!.split(';')[0]!;
}
beforeEach(() => {
  app = buildApp({ databasePath: ':memory:', seed: false, clock: { now: () => new Date(now) },
    emailSender: { getDeliveryInfo: () => ({ configured: false, provider: 'dev_preview' }),
      send: async () => ({ delivery: 'dev_preview', provider: 'dev_preview' }) } });
});
afterEach(async () => { await app.close(); });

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
const shop = (category: string, action: string, itemId: string, status = 200, headers: Record<string, string> = member) =>
  post('/companion/shop', { category, action, itemId }, status, headers);

async function dashboard(headers: Record<string, string> = member) {
  const response = await app.inject({ method: 'GET', url: '/bff/v1/dashboard', headers });
  expect(response.statusCode, response.body).toBe(200);
  return response.json().data;
}
async function fund(headers: Record<string, string> = member) {
  for (let i = 0; i < 8; i++) await post('/eye-breaks/complete', {}, 201, headers);
  for (let i = 0; i < 3; i++) await post('/intakes', { drinkType: 'water', volumeMl: 250 }, 201, headers); // +15: covers a 60-shell capybara + 50-shell habitat
  expect((await dashboard(headers)).companion.shells).toBe(115);
}
function synchronized(data: any) {
  expect(Object.keys(data).sort()).toEqual(['companion', 'dashboard', 'liveActivity']);
  expect(data.companion).toEqual(data.dashboard.companion);
  for (const key of ['name', 'mood', 'equippedAccessory', 'shells', 'level', 'species', 'unlockedSpecies', 'speciesCatalog',
    'activeHabitat', 'unlockedHabitats', 'habitatCatalog']) {
    expect(data.liveActivity.companion[key]).toEqual(data.companion[key]);
  }
  for (const [catalog, active, unlocked] of [
    [data.companion.speciesCatalog, data.companion.species, data.companion.unlockedSpecies],
    [data.companion.habitatCatalog, data.companion.activeHabitat, data.companion.unlockedHabitats],
  ]) {
    expect(catalog).toHaveLength(5);
    expect(catalog.filter((item: any) => item.equipped).map((item: any) => item.id)).toEqual([active]);
    expect(catalog.filter((item: any) => item.unlocked).map((item: any) => item.id)).toEqual(unlocked);
    for (const item of catalog) expect(Object.keys(item).sort()).toEqual(['costShells', 'equipped', 'id', 'label', 'unlocked']);
  }
}

describe('V8 companion shop HTTP contract', () => {
  it('blocks anonymous guests and guest cookies even when accompanied by a member header', async () => {
    await shop('species', 'unlock', 'sea_otter', 401, {});
    const me = await app.inject({ method: 'GET', url: '/bff/v1/auth/me' });
    const headers = { ...member, cookie: sessionCookie(me) };
    await shop('species', 'unlock', 'capybara', 401, headers);
    expect((await dashboard(headers)).companion).toMatchObject({ shells: 20, species: 'sea_otter', activeHabitat: 'sunlit_cove' });
    expect((await dashboard()).companion.shells).toBe(20);
  });

  it('purchases species and habitat, deducts only once, auto-equips and switches freely to defaults', async () => {
    await fund();
    const first = (await shop('species', 'unlock', 'capybara')).data;
    synchronized(first);
    expect(first.companion).toMatchObject({ shells: 55, species: 'capybara', unlockedSpecies: ['sea_otter', 'capybara'] });
    const second = (await shop('habitat', 'unlock', 'onsen_bamboo')).data;
    synchronized(second);
    expect(second.companion).toMatchObject({ shells: 5, species: 'capybara', activeHabitat: 'onsen_bamboo',
      unlockedHabitats: ['sunlit_cove', 'onsen_bamboo'] });
    await shop('species', 'equip', 'sea_otter');
    const defaults = (await shop('habitat', 'equip', 'sunlit_cove')).data;
    synchronized(defaults);
    expect(defaults.companion).toMatchObject({ shells: 5, species: 'sea_otter', activeHabitat: 'sunlit_cove' });
    await shop('species', 'unlock', 'capybara');
    const repeated = (await shop('habitat', 'unlock', 'onsen_bamboo')).data;
    expect(repeated.companion).toEqual(second.companion);
    synchronized(repeated);
    const live = await app.inject({ method: 'GET', url: '/bff/v1/live-activity', headers: member });
    expect(live.statusCode).toBe(200);
    expect(live.json().data.companion).toEqual(repeated.liveActivity.companion);
    expect((await dashboard({ 'x-user-id': 'another' })).companion).toMatchObject({ shells: 20, species: 'sea_otter' });
  });

  it('rejects locked equipment and insufficient funds with exact domain messages and no state changes', async () => {
    const before = (await dashboard()).companion;
    for (const [category, itemId] of [['species', 'penguin'], ['habitat', 'aurora_lagoon'], ['accessory', 'boba_float']]) {
      expect((await shop(category!, 'equip', itemId!, 400)).error.message).toBe('Item is not unlocked');
      expect((await shop(category!, 'unlock', itemId!, 400)).error.message).toBe('Not enough shells');
    }
    expect((await dashboard()).companion).toEqual(before);
  });

  it.each([
    {}, { category: 'species', action: 'unlock' },
    { category: 'unknown', action: 'unlock', itemId: 'sea_otter' },
    { category: 'species', action: 'buy', itemId: 'sea_otter' },
    { category: 'species', action: 'unlock', itemId: '' },
    { category: 'species', action: 'unlock', itemId: 'x'.repeat(41) },
    { category: 'species', action: 'unlock', itemId: 123 },
    { category: 'species', action: 'unlock', itemId: 'sea_otter', shells: 999 },
    { category: 'species', action: 'unlock', itemId: 'onsen_bamboo' },
    { category: 'habitat', action: 'unlock', itemId: 'capybara' },
    { category: 'accessory', action: 'unlock', itemId: 'sea_otter' },
    { category: 'species', action: 'unlock', itemId: 'constructor' },
  ])('rejects invalid or mismatched request %j', async payload => {
    await post('/companion/shop', payload, 400);
    expect((await dashboard()).companion.shells).toBe(20);
  });

  it('shares accessory ownership and charging between both endpoints', async () => {
    const purchased = (await shop('accessory', 'unlock', 'sunglasses')).data;
    synchronized(purchased);
    expect(purchased.companion).toMatchObject({ shells: 5, equippedAccessory: 'sunglasses', unlockedAccessories: ['none', 'sunglasses'] });
    const legacy = (await post('/companion/accessories', { action: 'unlock', accessoryId: 'sunglasses' })).data;
    expect(legacy.companion).toEqual(purchased.companion);
    await post('/companion/accessories', { action: 'equip', accessoryId: 'none' });
    expect((await shop('accessory', 'unlock', 'sunglasses')).data.companion).toEqual(purchased.companion);
    expect((await post('/companion/accessories', { action: 'equip', accessoryId: 'penguin' }, 400)).error.code).toBe('VALIDATION_ERROR');
  });

  it('charges one purchase when duplicate unlock requests arrive concurrently', async () => {
    await fund();
    const responses = await Promise.all([shop('species', 'unlock', 'capybara'), shop('species', 'unlock', 'capybara')]);
    for (const response of responses) expect(response.data.companion.shells).toBe(55);
    expect((await dashboard()).companion.unlockedSpecies).toEqual(['sea_otter', 'capybara']);
  });

  it('allows a verified member session cookie to use the shop without the development header', async () => {
    const me = await app.inject({ method: 'GET', url: '/bff/v1/auth/me' });
    const guestHeaders = { cookie: sessionCookie(me) };
    const registered = await post('/auth/register', { name: 'Shop Member', email: 'shop@example.com', password: 'valid password' }, 201, guestHeaders);
    const verified = await app.inject({ method: 'POST', url: '/bff/v1/auth/verify-email',
      headers: guestHeaders,
      payload: { email: registered.data.email, code: registered.data.devPreviewCode } });
    expect(verified.statusCode, verified.body).toBe(200);
    const headers = { cookie: sessionCookie(verified) };
    const authenticated = await app.inject({ method: 'GET', url: '/bff/v1/auth/me', headers });
    expect(authenticated.json().data).toMatchObject({ authenticated: true, isGuest: false });
    await fund(headers);
    const data = (await shop('species', 'unlock', 'capybara', 200, headers)).data;
    expect(data.companion).toMatchObject({ species: 'capybara', shells: 55 });
    synchronized(data);
  });
});

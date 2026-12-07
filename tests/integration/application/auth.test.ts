import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteGuestMergeRepository, SqliteOAuthAccountRepository, SqliteUserRepository } from '../../../backend/src/infrastructure/repositories/sqlite-auth-repositories.js';
import { SqliteCompanionRepository, SqliteDailyTaskRepository, SqliteEyeBreakRepository, SqliteFocusSessionRepository, SqliteIntakeRepository, SqliteSettingsRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';
import { ScryptPasswordHasher } from '../../../backend/src/infrastructure/auth/crypto.js';
import { AuthenticateOAuthUser, GetCurrentAuthUser, LoginUser, RegisterUser } from '../../../backend/src/application/use-cases/auth.js';
import { OttiCompanion } from '../../../backend/src/domain/services/otti-companion.js';
import { DEFAULT_SETTINGS } from '../../../backend/src/domain/entities/models.js';
import { ConflictError, UnauthorizedError } from '../../../backend/src/domain/entities/auth.js';
import type { OAuthProfile } from '../../../backend/src/domain/entities/auth.js';

let db: ReturnType<typeof openDatabase>;
let users: SqliteUserRepository;
let guests: SqliteGuestMergeRepository;
let companions: SqliteCompanionRepository;
let register: RegisterUser;
let login: LoginUser;
let oauth: AuthenticateOAuthUser;
const guest = 'guest_123';
const now = '2026-12-07T05:00:00.000Z';
const input = { name: '  Alice  ', email: ' Alice@Example.com ', password: 'valid password' };
beforeEach(() => {
  db = openDatabase(':memory:');
  users = new SqliteUserRepository(db);
  guests = new SqliteGuestMergeRepository(db);
  companions = new SqliteCompanionRepository(db);
  let counter = 0;
  const ids = { next: () => `auth-${++counter}` };
  const clock = { now: () => new Date(now) };
  const unitOfWork = new SqliteUnitOfWork(db);
  const passwords = new ScryptPasswordHasher();
  register = new RegisterUser(users, passwords, guests, ids, clock, unitOfWork);
  login = new LoginUser(users, passwords, guests, unitOfWork);
  oauth = new AuthenticateOAuthUser(users, new SqliteOAuthAccountRepository(db), guests, ids, clock, unitOfWork);
});
afterEach(() => db.close());

function activity(id = guest) {
  new SqliteIntakeRepository(db).add(id, { id: `${id}-intake`, drinkType: 'water', label: 'Water', volumeMl: 250, effectiveHydrationMl: 250, caffeineMg: 0, sugarG: 0, accentColor: '#22D3EE', loggedAt: now });
  new SqliteEyeBreakRepository(db).add(id, { id: `${id}-break`, durationSec: 20, completedAt: now });
  new SqliteDailyTaskRepository(db).add(id, { id: `${id}-task`, title: 'Write code', done: true, focusMinutes: 25, createdAt: now, completedAt: now });
  new SqliteFocusSessionRepository(db).add(id, { id: `${id}-focus`, durationMin: 25, taskId: `${id}-task`, taskTitle: 'Write code', completedAt: now });
  new SqliteSettingsRepository(db).save(id, { ...DEFAULT_SETTINGS, dailyWaterGoalMl: 2600 });
  companions.save(id, { shells: 50, totalEarnedShells: 45, unlockedAccessories: ['none', 'sunglasses'], equippedAccessory: 'sunglasses',
    dailyRewards: { '2026-12-07': { drink: 5, eyeBreak: 10, focus: 15, task: 15 } } });
}
function profile(overrides: Partial<OAuthProfile> = {}): OAuthProfile {
  return { provider: 'google', providerUserId: 'google-1', email: 'alice@example.com', emailVerified: true, name: 'Alice', avatarUrl: 'https://example.com/avatar', ...overrides };
}

describe('authentication use cases and repositories', () => {
  it('normalizes registration, hashes credentials, and exposes only public user fields', () => {
    const result = register.execute(input);
    expect(result).toMatchObject({ mergedFromGuest: false, user: { name: 'Alice', email: 'alice@example.com', providers: ['password'], avatarUrl: null, createdAt: now } });
    expect(Object.keys(result.user).sort()).toEqual(['id', 'email', 'name', 'avatarUrl', 'providers', 'createdAt'].sort());
    expect(users.findByEmail(input.email)?.passwordHash).toMatch(/^scrypt\$/);
    expect(new GetCurrentAuthUser(users).execute({ userId: result.user.id, isGuest: false })).toEqual(result.user);
    expect(new GetCurrentAuthUser(users).execute({ userId: guest, isGuest: true })).toBeNull();
  });
  it('rejects duplicate case-insensitive email with the contract conflict', () => {
    register.execute(input);
    expect(() => register.execute({ ...input, email: 'ALICE@example.com' })).toThrow(ConflictError);
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get()?.n).toBe(1);
  });
  it.each([{ name: '' }, { name: 'x'.repeat(81) }, { email: 'invalid' }, { password: 'short' }, { password: 'x'.repeat(129) }])('rejects invalid domain registration %j', patch => {
    expect(() => register.execute({ ...input, ...patch })).toThrow();
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get()?.n).toBe(0);
  });
  it('logs in by normalized email and never merges after invalid credentials', () => {
    const registered = register.execute(input);
    activity();
    expect(() => login.execute({ email: input.email, password: 'wrong' }, guest)).toThrow(UnauthorizedError);
    expect(db.prepare('SELECT user_id FROM intakes').get()?.user_id).toBe(guest);
    expect(() => login.execute({ email: 'missing@example.com', password: input.password })).toThrow('Invalid email or password');
    expect(login.execute(input, guest)).toMatchObject({ user: registered.user, mergedFromGuest: true });
    expect(login.execute(input, guest).mergedFromGuest).toBe(false);
  });
  it.each(['google', 'facebook'] as const)('creates and reuses %s identities, including profiles without an email on subsequent sign-ins', provider => {
    const first = oauth.execute(profile({ provider }));
    expect(first.user.providers).toEqual([provider]);
    expect(first.user.avatarUrl).toBe('https://example.com/avatar');
    const second = oauth.execute(profile({ provider, email: '', emailVerified: false }));
    expect(second.user.id).toBe(first.user.id);
    expect(() => login.execute(input)).toThrow(UnauthorizedError);
    expect(db.prepare('SELECT COUNT(*) AS n FROM oauth_accounts').get()?.n).toBe(1);
  });
  it('links both providers by verified email without creating another user', () => {
    const registered = register.execute(input);
    activity();
    const result = oauth.execute(profile(), guest);
    expect(result).toMatchObject({ mergedFromGuest: true, user: { id: registered.user.id, providers: ['password', 'google'] } });
    expect(oauth.execute(profile({ provider: 'facebook', providerUserId: 'fb-1' })).user.providers).toEqual(['password', 'facebook', 'google']);
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get()?.n).toBe(1);
  });
  it('rejects linking an unverified email and leaves guest data untouched', () => {
    register.execute(input);
    activity();
    expect(() => oauth.execute(profile({ emailVerified: false }), guest)).toThrow(UnauthorizedError);
    expect(db.prepare('SELECT COUNT(*) AS n FROM oauth_accounts').get()?.n).toBe(0);
    expect(db.prepare('SELECT user_id FROM intakes').get()?.user_id).toBe(guest);
  });
  it('enforces unique provider identities and foreign keys', () => {
    const first = oauth.execute(profile());
    const accounts = new SqliteOAuthAccountRepository(db);
    expect(() => accounts.link(first.user.id, profile(), 'duplicate', now)).toThrow();
    expect(() => accounts.link('missing', profile({ providerUserId: 'other' }), 'invalid-fk', now)).toThrow();
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });
});

describe('atomic guest merge', () => {
  it('moves every activity type, settings, accessories, shell balance, and reward caps, then deletes guest rows', () => {
    activity();
    const result = register.execute(input, guest);
    expect(result.mergedFromGuest).toBe(true);
    for (const table of ['intakes', 'eye_breaks', 'focus_sessions', 'daily_tasks', 'settings', 'companions', 'daily_shell_caps']) {
      expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(guest)?.n).toBe(0);
      expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(result.user.id)?.n).toBe(1);
    }
    expect(companions.get(result.user.id)).toMatchObject({ shells: 50, totalEarnedShells: 45, equippedAccessory: 'sunglasses' });
    expect(new SqliteSettingsRepository(db).get(result.user.id).dailyWaterGoalMl).toBe(2600);
    expect(new SqliteFocusSessionRepository(db).listBetween(result.user.id, '2026-12-06', '2026-12-08')[0]?.taskId).toBe(`${guest}-task`);
  });
  it('adds only shells above starter balance, unions accessories, and adds/clamps all daily caps', () => {
    const { user } = register.execute(input);
    activity();
    companions.save(user.id, { shells: 100, totalEarnedShells: 100, unlockedAccessories: ['none', 'headphones'], equippedAccessory: 'none',
      dailyRewards: { '2026-12-07': { drink: 40, eyeBreak: 80, focus: 90, task: 45 } } });
    new SqliteSettingsRepository(db).save(user.id, { ...DEFAULT_SETTINGS, dailyWaterGoalMl: 3000 });
    guests.merge(guest, user.id);
    expect(companions.get(user.id)).toMatchObject({ shells: 130, totalEarnedShells: 145, equippedAccessory: 'sunglasses',
      unlockedAccessories: ['none', 'headphones', 'sunglasses'], dailyRewards: { '2026-12-07': { drink: 40, eyeBreak: 80, focus: 90, task: 45 } } });
    expect(new SqliteSettingsRepository(db).get(user.id).dailyWaterGoalMl).toBe(3000);
  });
  it('keeps the account equipped accessory and does not duplicate a fresh guest starter grant', () => {
    const { user } = register.execute(input);
    companions.save(user.id, { ...OttiCompanion.initial(), shells: 0, unlockedAccessories: ['none', 'headphones'], equippedAccessory: 'headphones' });
    companions.save(guest, OttiCompanion.initial());
    expect(guests.merge(guest, user.id)).toBe(false);
    expect(companions.get(user.id)).toMatchObject({ shells: 0, equippedAccessory: 'headphones' });
    companions.save(guest, { ...OttiCompanion.initial(), shells: 5, unlockedAccessories: ['none', 'sunglasses'], equippedAccessory: 'sunglasses' });
    expect(guests.merge(guest, user.id)).toBe(true);
    expect(companions.get(user.id)).toMatchObject({ shells: 0, equippedAccessory: 'headphones', unlockedAccessories: ['none', 'headphones', 'sunglasses'] });
  });
  it('retains all task overflow and focus references with target tasks first', () => {
    const { user } = register.execute(input);
    const tasks = new SqliteDailyTaskRepository(db);
    activity();
    for (let i = 0; i < 3; i++) tasks.add(user.id, { id: `target-${i}`, title: `Target ${i}`, done: false, focusMinutes: 0, createdAt: now, completedAt: null });
    guests.merge(guest, user.id);
    expect(tasks.listBetween(user.id, '2026-12-06', '2026-12-08').map(task => task.id)).toEqual(['target-0', 'target-1', 'target-2', `${guest}-task`]);
    expect(db.prepare('SELECT task_id FROM focus_sessions').get()?.task_id).toBe(`${guest}-task`);
  });
  it('rolls back every moved row when a later merge write fails', () => {
    const { user } = register.execute(input);
    activity();
    db.exec("CREATE TRIGGER fail_merge BEFORE DELETE ON companions BEGIN SELECT RAISE(ABORT, 'merge interrupted'); END;");
    expect(() => guests.merge(guest, user.id)).toThrow('merge interrupted');
    for (const table of ['intakes', 'eye_breaks', 'focus_sessions', 'daily_tasks', 'settings', 'companions', 'daily_shell_caps']) {
      expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(guest)?.n).toBe(1);
      expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(user.id)?.n).toBe(0);
    }
  });
  it('rolls back user creation and OAuth linking together with failed guest merges', () => {
    activity();
    db.exec("CREATE TRIGGER fail_merge BEFORE DELETE ON companions BEGIN SELECT RAISE(ABORT, 'merge interrupted'); END;");
    expect(() => register.execute(input, guest)).toThrow();
    expect(() => oauth.execute(profile(), guest)).toThrow();
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get()?.n).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS n FROM oauth_accounts').get()?.n).toBe(0);
    expect(db.prepare('SELECT user_id FROM intakes').get()?.user_id).toBe(guest);
  });
  it('never merges non-guest identifiers or a guest into itself', () => {
    activity();
    expect(guests.merge(null, 'user')).toBe(false);
    expect(guests.merge('other-user', 'user')).toBe(false);
    expect(guests.merge(guest, guest)).toBe(false);
  });
});

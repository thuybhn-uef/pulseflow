import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ManageCompanionShop } from '../../../backend/src/application/use-cases/commands.js';
import { OttiCompanion } from '../../../backend/src/domain/services/otti-companion.js';
import { migrate, openDatabase, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteGuestMergeRepository } from '../../../backend/src/infrastructure/repositories/sqlite-auth-repositories.js';
import { SqliteCompanionRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';

let db: DatabaseSync;
let repository: SqliteCompanionRepository;
beforeEach(() => { db = openDatabase(':memory:'); repository = new SqliteCompanionRepository(db); });
afterEach(() => db.close());

describe('V8 shop transactions and persistence', () => {
  it('rolls back persisted purchases if saving fails after a write', () => {
    const initial = { ...OttiCompanion.initial(), shells: 100 };
    repository.save('member', initial);
    const useCase = new ManageCompanionShop({ get: id => repository.get(id), save: (id, state) => {
      repository.save(id, state);
      throw new Error('Simulated persistence failure');
    } }, new SqliteUnitOfWork(db));
    expect(() => useCase.execute('member', { category: 'species', action: 'unlock', itemId: 'capybara' })).toThrow('Simulated persistence failure');
    expect(repository.get('member')).toEqual(initial);
  });

  it('keeps state unchanged after rejected purchases and isolates accounts', () => {
    const useCase = new ManageCompanionShop(repository, new SqliteUnitOfWork(db));
    repository.save('member', { ...OttiCompanion.initial(), shells: 110 });
    useCase.execute('member', { category: 'species', action: 'unlock', itemId: 'capybara' });
    useCase.execute('member', { category: 'habitat', action: 'unlock', itemId: 'onsen_bamboo' });
    const before = repository.get('member');
    expect(() => useCase.execute('member', { category: 'species', action: 'unlock', itemId: 'penguin' })).toThrow('Not enough shells');
    expect(repository.get('member')).toEqual(before);
    expect(repository.get('another')).toEqual(OttiCompanion.initial());
  });

  it('persists all four new fields and unlock idempotency across SQLite reopen', () => {
    const directory = mkdtempSync(join(tmpdir(), 'pulseflow-v8-'));
    const path = join(directory, 'shop.sqlite');
    let disk = openDatabase(path);
    try {
      const companions = new SqliteCompanionRepository(disk);
      companions.save('member', { ...OttiCompanion.initial(), shells: 110 });
      const shop = new ManageCompanionShop(companions, new SqliteUnitOfWork(disk));
      shop.execute('member', { category: 'species', action: 'unlock', itemId: 'capybara' });
      const expected = shop.execute('member', { category: 'habitat', action: 'unlock', itemId: 'onsen_bamboo' });
      disk.close();
      disk = openDatabase(path);
      const reopened = new SqliteCompanionRepository(disk);
      expect(reopened.get('member')).toEqual(expected);
      expect(new ManageCompanionShop(reopened, new SqliteUnitOfWork(disk)).execute('member', {
        category: 'species', action: 'unlock', itemId: 'capybara',
      })).toEqual(expected);
      expect(disk.prepare('SELECT unlocked_species_json, unlocked_habitats_json FROM companions').get()).toMatchObject({
        unlocked_species_json: '["sea_otter","capybara"]', unlocked_habitats_json: '["sunlit_cove","onsen_bamboo"]',
      });
    } finally { disk.close(); rmSync(directory, { recursive: true, force: true }); }
  });

  it('reads missing shop columns safely and migrates a populated v6 companion without losing rewards', () => {
    const legacy = new DatabaseSync(':memory:');
    try {
      legacy.exec(`CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY);
        INSERT INTO schema_migrations VALUES (1),(2),(3),(4),(5),(6);
        CREATE TABLE companions(user_id TEXT PRIMARY KEY, shells INTEGER, total_earned_shells INTEGER,
          unlocked_accessories TEXT, equipped_accessory TEXT, daily_rewards TEXT);
        CREATE TABLE daily_shell_caps(user_id TEXT, day TEXT, daily_focus_shells INTEGER, daily_task_shells INTEGER, PRIMARY KEY(user_id,day));
        INSERT INTO companions VALUES ('legacy', 125, 120, '["none","sunglasses"]', 'sunglasses',
          '{"2026-12-07":{"drink":5,"eyeBreak":10}}');`);
      const companions = new SqliteCompanionRepository(legacy);
      const expected = companions.get('legacy');
      expect(expected).toMatchObject({ shells: 125, totalEarnedShells: 120, equippedAccessory: 'sunglasses',
        unlockedAccessories: ['none', 'sunglasses'], activeSpecies: 'sea_otter', unlockedSpecies: ['sea_otter'],
        activeHabitat: 'sunlit_cove', unlockedHabitats: ['sunlit_cove'], dailyRewards: { '2026-12-07': { drink: 5, eyeBreak: 10 } } });
      migrate(legacy);
      migrate(legacy);
      expect(companions.get('legacy')).toEqual(expected);
      companions.save('legacy', expected);
      expect(companions.get('legacy')).toEqual({ ...expected, dailyRewards: { '2026-12-07': { drink: 5, eyeBreak: 10, focus: 0, task: 0 } } });
      expect(legacy.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(row => row.version)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    } finally { legacy.close(); }
  });

  it.each(['garbage', 'null', '{}', '["not_real",123]', '["sea_otter","sea_otter"]'])('normalizes malformed or invalid selections: %s', encoded => {
    repository.save('member', OttiCompanion.initial());
    db.prepare(`UPDATE companions SET active_species = 'not_real', unlocked_species_json = ?,
      active_habitat = 'not_real', unlocked_habitats_json = ?`).run(encoded, encoded);
    expect(repository.get('member')).toEqual(OttiCompanion.initial());
  });

  it.each([false, true])('unions guest ownership once while respecting target selections (non-default target: %s)', selected => {
    const guest = { ...OttiCompanion.initial(), activeSpecies: 'capybara' as const, unlockedSpecies: ['sea_otter', 'capybara'] as const,
      activeHabitat: 'onsen_bamboo' as const, unlockedHabitats: ['sunlit_cove', 'onsen_bamboo'] as const };
    repository.save('guest_shop', { ...guest, unlockedSpecies: [...guest.unlockedSpecies], unlockedHabitats: [...guest.unlockedHabitats] });
    repository.save('member', { ...OttiCompanion.initial(), activeSpecies: selected ? 'seal' : 'sea_otter',
      unlockedSpecies: ['sea_otter', 'capybara', 'seal'], activeHabitat: selected ? 'koi_pond' : 'sunlit_cove',
      unlockedHabitats: ['sunlit_cove', 'onsen_bamboo', 'koi_pond'] });
    const merger = new SqliteGuestMergeRepository(db);
    expect(merger.merge('guest_shop', 'member')).toBe(true);
    expect(repository.get('member')).toMatchObject({ shells: 20, unlockedSpecies: ['sea_otter', 'capybara', 'seal'],
      unlockedHabitats: ['sunlit_cove', 'onsen_bamboo', 'koi_pond'], activeSpecies: selected ? 'seal' : 'capybara',
      activeHabitat: selected ? 'koi_pond' : 'onsen_bamboo' });
    expect(merger.merge('guest_shop', 'member')).toBe(false);
    expect(db.prepare('SELECT 1 FROM companions WHERE user_id = ?').get('guest_shop')).toBeUndefined();
  });
});

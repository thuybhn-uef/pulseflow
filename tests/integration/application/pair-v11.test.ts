import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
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

describe('V11 pair transactions, migration, and persistence', () => {
  it('persists the pair and remaining balance across reopening SQLite without charging again', () => {
    const directory = mkdtempSync(join(tmpdir(), 'pulseflow-v11-'));
    const path = join(directory, 'pair.sqlite');
    let disk = openDatabase(path);
    try {
      const companions = new SqliteCompanionRepository(disk);
      companions.save('member', { ...OttiCompanion.initial(), shells: 50 });
      const expected = new ManageCompanionShop(companions, new SqliteUnitOfWork(disk))
        .execute('member', { category: 'pair', action: 'unlock', itemId: 'sea_otter' });
      disk.close();
      disk = openDatabase(path);
      const reopened = new SqliteCompanionRepository(disk);
      expect(reopened.get('member')).toEqual(expected);
      expect(expected).toMatchObject({ shells: 0, pairedSpecies: ['sea_otter'] });
      expect(disk.prepare('SELECT paired_species_json FROM companions').get()?.paired_species_json).toBe('["sea_otter"]');
      expect(new ManageCompanionShop(reopened, new SqliteUnitOfWork(disk))
        .execute('member', { category: 'pair', action: 'unlock', itemId: 'sea_otter' })).toEqual(expected);
      expect(reopened.get('another').pairedSpecies).toEqual([]);
    } finally {
      disk.close();
      // Verify the recursive cleanup stays inside the uniquely created temp directory.
      if (!resolve(directory).startsWith(resolve(tmpdir()) + sep)) throw new Error('Unexpected temp directory');
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('migration #8 adds an empty list to populated v7 rows without changing existing data', () => {
    const legacy = new DatabaseSync(':memory:');
    try {
      legacy.exec(`CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY);
        INSERT INTO schema_migrations VALUES (1),(2),(3),(4),(5),(6),(7);
        CREATE TABLE companions(user_id TEXT PRIMARY KEY, shells INTEGER, total_earned_shells INTEGER,
          unlocked_accessories TEXT, equipped_accessory TEXT, daily_rewards TEXT,
          active_species TEXT, unlocked_species_json TEXT, active_habitat TEXT, unlocked_habitats_json TEXT);
        CREATE TABLE daily_shell_caps(user_id TEXT, day TEXT, daily_focus_shells INTEGER, daily_task_shells INTEGER, PRIMARY KEY(user_id,day));
        INSERT INTO companions VALUES ('legacy', 90, 100, '["none"]', 'none', '{}',
          'capybara', '["sea_otter","capybara"]', 'onsen_bamboo', '["sunlit_cove","onsen_bamboo"]');`);
      const companions = new SqliteCompanionRepository(legacy);
      const expected = companions.get('legacy');
      expect(expected.pairedSpecies).toEqual([]);
      migrate(legacy);
      migrate(legacy);
      expect(companions.get('legacy')).toEqual(expected);
      expect(legacy.prepare('SELECT paired_species_json FROM companions').get()?.paired_species_json).toBe('[]');
      expect(legacy.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()?.version).toBe(8);
    } finally { legacy.close(); }
  });

  it.each([
    ['garbage', []], ['null', []], ['{}', []], ['"seal"', []],
    ['["invalid",123,null,{},"sea_otter","sea_otter","penguin"]', ['sea_otter', 'penguin']],
  ])('safely reads pair JSON %s', (encoded, expected) => {
    repository.save('member', OttiCompanion.initial());
    db.prepare('UPDATE companions SET paired_species_json = ? WHERE user_id = ?').run(encoded as string, 'member');
    expect(repository.get('member').pairedSpecies).toEqual(expected);
  });

  it('normalizes duplicate pairs when saving', () => {
    repository.save('member', { ...OttiCompanion.initial(), pairedSpecies: ['sea_otter', 'sea_otter'] });
    expect(repository.get('member').pairedSpecies).toEqual(['sea_otter']);
    expect(db.prepare('SELECT paired_species_json FROM companions').get()?.paired_species_json).toBe('["sea_otter"]');
  });

  it('rolls back both shells and pair ownership after persistence fails', () => {
    const initial = { ...OttiCompanion.initial(), shells: 100 };
    repository.save('member', initial);
    const shop = new ManageCompanionShop({ get: id => repository.get(id), save: (id, state) => {
      repository.save(id, state);
      throw new Error('Simulated pair save failure');
    } }, new SqliteUnitOfWork(db));
    expect(() => shop.execute('member', { category: 'pair', action: 'unlock', itemId: 'sea_otter' })).toThrow('Simulated pair save failure');
    expect(repository.get('member')).toEqual(initial);
  });

  it.each([false, true])('unions guest mates once when target companion exists: %s', hasTarget => {
    repository.save('guest_pair', { ...OttiCompanion.initial(), pairedSpecies: ['sea_otter', 'capybara'],
      unlockedSpecies: ['sea_otter', 'capybara'] });
    if (hasTarget) repository.save('member', { ...OttiCompanion.initial(), pairedSpecies: ['sea_otter', 'seal'],
      unlockedSpecies: ['sea_otter', 'seal'] });
    const merger = new SqliteGuestMergeRepository(db);
    expect(merger.merge('guest_pair', 'member')).toBe(true);
    expect(repository.get('member').pairedSpecies).toEqual(hasTarget ? ['sea_otter', 'seal', 'capybara'] : ['sea_otter', 'capybara']);
    expect(repository.get('member').shells).toBe(20);
    const merged = repository.get('member');
    expect(merger.merge('guest_pair', 'member')).toBe(false);
    expect(repository.get('member')).toEqual(merged);
    expect(db.prepare('SELECT 1 FROM companions WHERE user_id = ?').get('guest_pair')).toBeUndefined();
  });

  it('marks a default-species mate as meaningful guest data even without other activity', () => {
    repository.save('guest_pair', { ...OttiCompanion.initial(), pairedSpecies: ['sea_otter'] });
    expect(new SqliteGuestMergeRepository(db).merge('guest_pair', 'member')).toBe(true);
    expect(repository.get('member').pairedSpecies).toEqual(['sea_otter']);
  });
});

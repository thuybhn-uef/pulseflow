import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_SETTINGS } from '../../domain/entities/models.js';
import { dateKey, dayStart, shiftDays } from '../../domain/services/time.js';
import { SqliteUnitOfWork } from './database.js';
import { SqliteIntakeRepository, SqliteSettingsRepository } from '../repositories/sqlite-repositories.js';

// Seed once per database, never recreate records removed by the user.
export function seedDemoHistory(db: DatabaseSync, now: Date): void {
  const name = 'demo-history-v1';
  new SqliteUnitOfWork(db).transaction(() => {
    if (db.prepare('SELECT name FROM seed_history WHERE name = ?').get(name)) return;
    const intakes = new SqliteIntakeRepository(db);
    const settings = new SqliteSettingsRepository(db);
    if (!db.prepare('SELECT user_id FROM settings WHERE user_id = ?').get('demo-user')) settings.save('demo-user', { ...DEFAULT_SETTINGS });
    for (let daysAgo = 6; daysAgo >= 1; daysAgo--) {
      const date = shiftDays(dayStart(now), -daysAgo);
      date.setHours(12);
      // Two realistic water logs satisfy the 2400ml goal on each historical day.
      for (let index = 0; index < 2; index++) {
        intakes.add('demo-user', {
          id: `seed-${dateKey(date)}-${index}`, drinkType: 'water', label: 'Pure Water', volumeMl: 1200,
          effectiveHydrationMl: 1200, caffeineMg: 0, sugarG: 0, accentColor: '#22D3EE', loggedAt: date.toISOString(),
        });
      }
    }
    db.prepare('INSERT INTO seed_history(name,seeded_at) VALUES (?,?)').run(name, now.toISOString());
  });
}

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DeleteAccount } from '../../../backend/src/application/use-cases/auth.js';
import { UnauthorizedError } from '../../../backend/src/domain/entities/auth.js';
import { openDatabase } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteAccountDeletionRepository } from '../../../backend/src/infrastructure/repositories/sqlite-auth-repositories.js';
import { DATA_TABLES, rowCount, seedActivity, seedMember, seedOtp } from '../../support/v12-db.js';

let db: ReturnType<typeof openDatabase>;
let deletion: DeleteAccount;
const now = '2026-12-08T12:00:00.000Z';
beforeEach(() => {
  db = openDatabase(':memory:');
  deletion = new DeleteAccount(new SqliteAccountDeletionRepository(db));
  for (const id of ['target', 'other']) {
    seedMember(db, id);
    seedActivity(db, id, now);
    seedOtp(db, `${id}-otp`, now, null, `${id}@example.com`);
    db.prepare("INSERT INTO oauth_accounts VALUES (?,?, 'google', ?,?,?)").run(`${id}-oauth`, id, id, `${id}@example.com`, now);
  }
});
afterEach(() => db.close());

describe('V12 account deletion transaction', () => {
  it('deletes all eleven user-related tables while preserving other users', () => {
    expect(deletion.execute({ userId: 'target', isGuest: false })).toEqual({ deleted: true });
    for (const table of DATA_TABLES) {
      expect(rowCount(db, table, 'target')).toBe(0);
      expect(rowCount(db, table, 'other')).toBe(1);
    }
    expect(db.prepare('SELECT id FROM users').all().map(row => row.id)).toEqual(['other']);
    expect(db.prepare('SELECT user_id FROM oauth_accounts').all().map(row => row.user_id)).toEqual(['other']);
    expect(db.prepare('SELECT email FROM email_otps').all().map(row => row.email)).toEqual(['other@example.com']);
  });

  it('rejects guests before touching any data', () => {
    expect(() => deletion.execute({ userId: 'target', isGuest: true })).toThrow(UnauthorizedError);
    expect(() => deletion.execute({ userId: 'target', isGuest: true })).toThrow('Sign in required to delete account');
    for (const table of DATA_TABLES) expect(rowCount(db, table, 'target')).toBe(1);
  });

  it('rolls back all deletion if the final users delete fails', () => {
    db.exec("CREATE TRIGGER prevent_deletion BEFORE DELETE ON users BEGIN SELECT RAISE(ABORT, 'blocked'); END");
    expect(() => deletion.execute({ userId: 'target', isGuest: false })).toThrow('blocked');
    for (const table of DATA_TABLES) expect(rowCount(db, table, 'target')).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS count FROM users').get()!.count).toBe(2);
    expect(db.prepare('SELECT COUNT(*) AS count FROM oauth_accounts').get()!.count).toBe(2);
    expect(db.prepare('SELECT COUNT(*) AS count FROM email_otps').get()!.count).toBe(2);
  });
});

import type { DatabaseSync } from 'node:sqlite';
import type { EmailOtpPurpose, EmailOtpRecord } from '../../domain/entities/auth.js';
import type { IEmailOtpRepository } from '../../domain/ports/auth.js';

export class SqliteEmailOtpRepository implements IEmailOtpRepository {
  constructor(private readonly db: DatabaseSync) {}
  create(record: EmailOtpRecord): void {
    // A savepoint keeps invalidation and insertion atomic, including in a caller's transaction.
    this.db.exec('SAVEPOINT create_email_otp');
    try {
      this.db.prepare('UPDATE email_otps SET consumed_at = ? WHERE email = ? AND purpose = ? AND consumed_at IS NULL')
        .run(record.createdAt, record.email, record.purpose);
      this.db.prepare(`INSERT INTO email_otps(id,email,purpose,code_hash,attempts,expires_at,consumed_at,created_at)
        VALUES (?,?,?,?,?,?,?,?)`).run(record.id, record.email, record.purpose, record.codeHash, record.attempts,
        record.expiresAt, record.consumedAt, record.createdAt);
      this.db.exec('RELEASE create_email_otp');
    } catch (error) {
      this.db.exec('ROLLBACK TO create_email_otp; RELEASE create_email_otp');
      throw error;
    }
  }
  getLatest(email: string, purpose: EmailOtpPurpose): EmailOtpRecord | null {
    const row = this.db.prepare('SELECT * FROM email_otps WHERE email = ? AND purpose = ? ORDER BY created_at DESC, rowid DESC LIMIT 1').get(email, purpose);
    return row ? { id: String(row.id), email: String(row.email), purpose: String(row.purpose) as EmailOtpPurpose,
      codeHash: String(row.code_hash), attempts: Number(row.attempts), expiresAt: String(row.expires_at),
      consumedAt: row.consumed_at === null ? null : String(row.consumed_at), createdAt: String(row.created_at) } : null;
  }
  incrementAttempts(id: string): void {
    this.db.prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ? AND consumed_at IS NULL AND attempts < 5').run(id);
  }
  markConsumed(id: string, now: string): void {
    this.db.prepare('UPDATE email_otps SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL').run(now, id);
  }
}

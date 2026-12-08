import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { AuthUser, OAuthProfile, OAuthProvider, UserCredentials } from '../../domain/entities/auth.js';
import type { IAccountDeletionRepository, IGuestMergeRepository, IOAuthAccountRepository, IUserRepository } from '../../domain/ports/auth.js';
import { USER_DATA_TABLES } from '../db/maintenance.js';
import { SqliteUnitOfWork } from '../db/database.js';
import { SqliteCompanionRepository } from './sqlite-repositories.js';
import { SqliteProgressionRepository } from './sqlite-progression-repository.js';

type Row = Record<string, SQLOutputValue>;

export class SqliteAccountDeletionRepository implements IAccountDeletionRepository {
  constructor(private readonly db: DatabaseSync) {}
  deleteAccount(userId: string): void {
    new SqliteUnitOfWork(this.db).transaction(() => {
      for (const table of USER_DATA_TABLES) this.db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
      this.db.prepare('DELETE FROM email_otps WHERE email IN (SELECT email FROM users WHERE id = ?)').run(userId);
      this.db.prepare('DELETE FROM oauth_accounts WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    });
  }
}

export class SqliteUserRepository implements IUserRepository {
  constructor(private readonly db: DatabaseSync) {}
  private fromRow(row: Row): AuthUser {
    const oauth = this.db.prepare('SELECT DISTINCT provider FROM oauth_accounts WHERE user_id = ? ORDER BY provider').all(row.id!);
    return { id: String(row.id), email: String(row.email), name: String(row.name), avatarUrl: row.avatar_url === null ? null : String(row.avatar_url),
      providers: [...(row.password_hash === null ? [] : ['password' as const]), ...oauth.map(account => String(account.provider) as OAuthProvider)],
      createdAt: String(row.created_at), emailVerified: row.email_verified_at !== null };
  }
  findById(id: string): AuthUser | null {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return row ? this.fromRow(row) : null;
  }
  findByEmail(email: string): UserCredentials | null {
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
    return row ? { user: this.fromRow(row), passwordHash: row.password_hash === null ? null : String(row.password_hash) } : null;
  }
  create(user: AuthUser, passwordHash: string | null): void {
    this.db.prepare('INSERT INTO users(id,email,name,avatar_url,password_hash,created_at,updated_at,email_verified_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(user.id, user.email.toLowerCase(), user.name, user.avatarUrl, passwordHash, user.createdAt, user.createdAt, user.emailVerified ? user.createdAt : null);
  }
  updateUnverifiedUser(userId: string, name: string, passwordHash: string, now: string): void {
    this.db.prepare('UPDATE users SET name = ?, password_hash = ?, updated_at = ? WHERE id = ? AND email_verified_at IS NULL')
      .run(name, passwordHash, now, userId);
  }
  markEmailVerified(userId: string, now: string): void {
    this.db.prepare('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?').run(now, now, userId);
  }
  updatePasswordHash(userId: string, passwordHash: string | null, now: string): void {
    this.db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(passwordHash, now, userId);
  }
}

export class SqliteOAuthAccountRepository implements IOAuthAccountRepository {
  constructor(private readonly db: DatabaseSync) {}
  findUserId(provider: OAuthProvider, providerUserId: string): string | null {
    const row = this.db.prepare('SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_user_id = ?').get(provider, providerUserId);
    return row ? String(row.user_id) : null;
  }
  link(userId: string, profile: OAuthProfile, id: string, createdAt: string): void {
    this.db.prepare('INSERT INTO oauth_accounts(id,user_id,provider,provider_user_id,email,created_at) VALUES (?,?,?,?,?,?)')
      .run(id, userId, profile.provider, profile.providerUserId, profile.email.toLowerCase(), createdAt);
  }
}

export class SqliteGuestMergeRepository implements IGuestMergeRepository {
  constructor(private readonly db: DatabaseSync) {}
  merge(guestId: string | null, userId: string): boolean {
    if (!guestId?.startsWith('guest_') || guestId === userId) return false;
    // A savepoint is atomic both alone and inside registration/OAuth transactions.
    this.db.exec('SAVEPOINT guest_merge');
    try {
      let merged = false;
      for (const table of ['intakes', 'eye_breaks', 'focus_sessions', 'daily_tasks'] as const) {
        if (table === 'daily_tasks') {
          const priority = Number(this.db.prepare('SELECT COALESCE(MAX(merge_priority),0) AS priority FROM daily_tasks WHERE user_id = ?').get(userId)?.priority) + 1;
          merged = this.db.prepare('UPDATE daily_tasks SET user_id = ?, merge_priority = ? WHERE user_id = ?').run(userId, priority, guestId).changes > 0 || merged;
        } else {
          merged = this.db.prepare(`UPDATE ${table} SET user_id = ? WHERE user_id = ?`).run(userId, guestId).changes > 0 || merged;
        }
      }
      const settings = this.db.prepare('SELECT 1 FROM settings WHERE user_id = ?').get(guestId);
      if (settings) {
        merged = true;
        if (!this.db.prepare('SELECT 1 FROM settings WHERE user_id = ?').get(userId)) {
          this.db.prepare('UPDATE settings SET user_id = ? WHERE user_id = ?').run(userId, guestId);
        }
        this.db.prepare('DELETE FROM settings WHERE user_id = ?').run(guestId);
      }
      const companions = new SqliteCompanionRepository(this.db);
      if (this.db.prepare('SELECT 1 FROM companions WHERE user_id = ?').get(guestId)) {
        const source = companions.get(guestId);
        const target = companions.get(userId);
        merged = merged || source.shells !== 20 || source.totalEarnedShells > 0 || source.unlockedAccessories.some(id => id !== 'none')
          || source.unlockedSpecies.some(id => id !== 'sea_otter') || source.unlockedHabitats.some(id => id !== 'sunlit_cove') || source.pairedSpecies.length > 0
          || Object.values(source.dailyRewards).some(reward => Object.values(reward).some(value => value > 0));
        const hasTarget = Boolean(this.db.prepare('SELECT 1 FROM companions WHERE user_id = ?').get(userId));
        const dailyRewards = { ...target.dailyRewards };
        for (const [day, earned] of Object.entries(source.dailyRewards)) {
          const previous = dailyRewards[day];
          dailyRewards[day] = { drink: Math.min(40, (previous?.drink ?? 0) + earned.drink),
            eyeBreak: Math.min(80, (previous?.eyeBreak ?? 0) + earned.eyeBreak),
            focus: Math.min(90, (previous?.focus ?? 0) + (earned.focus ?? 0)),
            task: Math.min(45, (previous?.task ?? 0) + (earned.task ?? 0)) };
        }
        companions.save(userId, { shells: hasTarget ? target.shells + Math.max(0, source.shells - 20) : source.shells,
          totalEarnedShells: target.totalEarnedShells + source.totalEarnedShells,
          unlockedAccessories: [...new Set([...target.unlockedAccessories, ...source.unlockedAccessories])],
          unlockedSpecies: [...new Set([...target.unlockedSpecies, ...source.unlockedSpecies])],
          pairedSpecies: [...new Set([...target.pairedSpecies, ...source.pairedSpecies])],
          unlockedHabitats: [...new Set([...target.unlockedHabitats, ...source.unlockedHabitats])],
          activeSpecies: target.activeSpecies === 'sea_otter' ? source.activeSpecies : target.activeSpecies,
          activeHabitat: target.activeHabitat === 'sunlit_cove' ? source.activeHabitat : target.activeHabitat,
          equippedAccessory: target.equippedAccessory === 'none' ? source.equippedAccessory : target.equippedAccessory, dailyRewards });
      }
      const progressions = new SqliteProgressionRepository(this.db);
      if (this.db.prepare('SELECT 1 FROM user_progression WHERE user_id = ?').get(guestId)) {
        const source = progressions.get(guestId);
        const target = progressions.get(userId);
        const claims = { ...target.claimedQuests };
        for (const [day, quests] of Object.entries(source.claimedQuests)) {
          const combined = { ...claims[day] };
          for (const id of ['checkin', 'hydration', 'focus', 'wellness'] as const) {
            if (quests[id]) combined[id] = { xpAwarded: Boolean(combined[id]?.xpAwarded || quests[id]?.xpAwarded),
              shellsClaimed: Boolean(combined[id]?.shellsClaimed || quests[id]?.shellsClaimed) };
          }
          claims[day] = combined;
        }
        progressions.save(userId, { ...target, xp: target.xp + source.xp, claimedQuests: claims,
          updatedAt: source.updatedAt > target.updatedAt ? source.updatedAt : target.updatedAt });
        this.db.prepare('DELETE FROM user_progression WHERE user_id = ?').run(guestId);
        merged = merged || source.xp > 0;
      }
      // Also retain standalone cap rows, including reset-resistant rewards.
      for (const cap of this.db.prepare('SELECT * FROM daily_shell_caps WHERE user_id = ?').all(guestId)) {
        merged = merged || Number(cap.daily_focus_shells) > 0 || Number(cap.daily_task_shells) > 0;
        this.db.prepare(`INSERT INTO daily_shell_caps(user_id,day,daily_focus_shells,daily_task_shells) VALUES (?,?,?,?)
          ON CONFLICT(user_id,day) DO UPDATE SET daily_focus_shells = MAX(daily_focus_shells,excluded.daily_focus_shells),
          daily_task_shells = MAX(daily_task_shells,excluded.daily_task_shells)`)
          .run(userId, cap.day!, cap.daily_focus_shells!, cap.daily_task_shells!);
      }
      this.db.prepare('DELETE FROM companions WHERE user_id = ?').run(guestId);
      this.db.prepare('DELETE FROM daily_shell_caps WHERE user_id = ?').run(guestId);
      this.db.exec('RELEASE guest_merge');
      return merged;
    } catch (error) {
      this.db.exec('ROLLBACK TO guest_merge; RELEASE guest_merge');
      throw error;
    }
  }
}

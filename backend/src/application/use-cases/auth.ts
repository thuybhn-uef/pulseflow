import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { AuthSession, AuthUser, EmailOtpPurpose, EmailOtpRecord, OAuthProfile } from '../../domain/entities/auth.js';
import { ConflictError, EmailNotVerifiedError, RateLimitError, UnauthorizedError } from '../../domain/entities/auth.js';
import { DomainValidationError } from '../../domain/entities/models.js';
import type { IAccountDeletionRepository, IEmailOtpRepository, IEmailSender, IGuestMergeRepository, IOAuthAccountRepository, IPasswordHasher, IUserRepository } from '../../domain/ports/auth.js';
import type { Clock, IdGenerator, IUnitOfWork } from '../../domain/ports/repositories.js';
import { otpEmail } from '../../domain/services/email-template.js';
import type { ICompanionRepository, IDailyTaskRepository, IEyeBreakRepository, IFocusSessionRepository, IIntakeRepository, ISettingsRepository } from '../../domain/ports/repositories.js';
import type { IProgressionRepository } from '../../domain/ports/progression.js';

export class ExportAccountData {
  constructor(private readonly users: IUserRepository, private readonly settings: ISettingsRepository,
    private readonly companion: ICompanionRepository, private readonly progression: IProgressionRepository,
    private readonly intakes: IIntakeRepository, private readonly breaks: IEyeBreakRepository,
    private readonly focus: IFocusSessionRepository, private readonly tasks: IDailyTaskRepository,
    private readonly unitOfWork: IUnitOfWork, private readonly clock: Clock) {}

  execute(session: AuthSession) {
    if (session.isGuest) throw new UnauthorizedError('Sign in required to export account data');
    return this.unitOfWork.transaction(() => {
      const user = this.users.findById(session.userId);
      if (!user) throw new UnauthorizedError('Sign in required to export account data');
      const id = session.userId;
      // ISO timestamps sort between these bounds, including all historical and future records.
      const from = '';
      const until = '\uffff';
      return { exportedAt: this.clock.now().toISOString(), user, settings: this.settings.get(id),
        companion: this.companion.get(id), progression: this.progression.get(id),
        intakes: this.intakes.listBetween(id, from, until), eyeBreaks: this.breaks.listBetween(id, from, until),
        focusSessions: this.focus.listBetween(id, from, until), dailyTasks: this.tasks.listBetween(id, from, until) };
    });
  }
}

export class DeleteAccount {
  constructor(private readonly accounts: IAccountDeletionRepository) {}
  execute(session: AuthSession) {
    if (session.isGuest) throw new UnauthorizedError('Sign in required to delete account');
    this.accounts.deleteAccount(session.userId);
    return { deleted: true as const };
  }
}

export class GetCurrentAuthUser {
  constructor(private readonly users: IUserRepository) {}
  execute(session: AuthSession): AuthUser | null {
    return session.isGuest ? null : this.users.findById(session.userId);
  }
}

function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new DomainValidationError('Invalid email');
  return normalized;
}

export class EmailOtpService {
  constructor(private readonly repository: IEmailOtpRepository, private readonly sender: IEmailSender,
    private readonly ids: IdGenerator, private readonly secret: string, private readonly allowDevPreview: boolean) {}
  private hash(email: string, purpose: EmailOtpPurpose, code: string): string {
    return createHmac('sha256', this.secret).update(JSON.stringify([email, purpose, code])).digest('hex');
  }
  checkCooldown(email: string, purpose: EmailOtpPurpose, now: Date): void {
    const latest = this.repository.getLatest(email, purpose);
    const remaining = latest ? Math.ceil((Date.parse(latest.createdAt) + 60_000 - now.getTime()) / 1000) : 0;
    if (remaining > 0) throw new RateLimitError(undefined, remaining);
  }
  create(email: string, purpose: EmailOtpPurpose, now: Date) {
    const code = randomInt(100000, 1000000).toString();
    const record: EmailOtpRecord = { id: this.ids.next(), email, purpose, codeHash: this.hash(email, purpose, code), attempts: 0,
      expiresAt: new Date(now.getTime() + 600_000).toISOString(), consumedAt: null, createdAt: now.toISOString() };
    this.repository.create(record);
    return { record, code };
  }
  async deliver(otp: ReturnType<EmailOtpService['create']>) {
    const result = await this.sender.send(otpEmail(otp.record.email, otp.code, otp.record.purpose));
    return { expiresInSec: 600, cooldownSec: 60, delivery: result.delivery,
      ...(result.delivery === 'dev_preview' && this.allowDevPreview ? { devPreviewCode: otp.code } : {}) };
  }
  noDelivery() {
    return { expiresInSec: 600, cooldownSec: 60,
      delivery: this.sender.getDeliveryInfo().configured ? 'sent' as const : 'dev_preview' as const };
  }
  // Call within a transaction and commit a false result so failed attempts persist.
  consume(email: string, purpose: EmailOtpPurpose, code: string, now: Date): boolean {
    const record = this.repository.getLatest(email, purpose);
    if (!record || record.consumedAt !== null || record.attempts >= 5 || Date.parse(record.expiresAt) <= now.getTime()) return false;
    const actual = Buffer.from(this.hash(email, purpose, code), 'hex');
    const expected = Buffer.from(record.codeHash, 'hex');
    if (!/^\d{6}$/.test(code) || expected.length !== actual.length || !timingSafeEqual(actual, expected)) {
      this.repository.incrementAttempts(record.id);
      return false;
    }
    this.repository.markConsumed(record.id, now.toISOString());
    return true;
  }
}

export class RegisterUser {
  constructor(private readonly users: IUserRepository, private readonly passwords: IPasswordHasher,
    private readonly ids: IdGenerator, private readonly clock: Clock,
    private readonly unitOfWork: IUnitOfWork, private readonly otps: EmailOtpService) {}
  async execute(input: { name: string; email: string; password: string }) {
    const email = normalizeEmail(input.email);
    const name = input.name.trim();
    if (!name || name.length > 80 || input.password.length < 8 || input.password.length > 128) throw new DomainValidationError('Invalid registration');
    const passwordHash = this.passwords.hash(input.password);
    const otp = this.unitOfWork.transaction(() => {
      const existing = this.users.findByEmail(email);
      if (existing?.user.emailVerified) throw new ConflictError();
      const now = this.clock.now();
      if (existing) this.users.updateUnverifiedUser(existing.user.id, name, passwordHash, now.toISOString());
      else {
        const user: AuthUser = { id: this.ids.next(), email, name, avatarUrl: null, providers: ['password'],
          emailVerified: false, createdAt: now.toISOString() };
        this.users.create(user, passwordHash);
      }
      return this.otps.create(email, 'verify_email', now);
    });
    return { verificationRequired: true as const, email, ...await this.otps.deliver(otp) };
  }
}

export class VerifyEmail {
  constructor(private readonly users: IUserRepository, private readonly guests: IGuestMergeRepository,
    private readonly clock: Clock, private readonly unitOfWork: IUnitOfWork, private readonly otps: EmailOtpService) {}
  execute(input: { email: string; code: string }, guestId: string | null = null) {
    const email = normalizeEmail(input.email);
    const result = this.unitOfWork.transaction(() => {
      const credentials = this.users.findByEmail(email);
      const now = this.clock.now();
      if (!credentials || credentials.user.emailVerified || !this.otps.consume(email, 'verify_email', input.code, now)) return null;
      this.users.markEmailVerified(credentials.user.id, now.toISOString());
      const mergedFromGuest = this.guests.merge(guestId, credentials.user.id);
      return { user: this.users.findById(credentials.user.id)!, mergedFromGuest };
    });
    if (!result) throw new DomainValidationError('Invalid or expired verification code');
    return result;
  }
}

export class ResendVerification {
  constructor(private readonly users: IUserRepository, private readonly clock: Clock,
    private readonly unitOfWork: IUnitOfWork, private readonly otps: EmailOtpService) {}
  async execute(input: { email: string }) {
    const email = normalizeEmail(input.email);
    const otp = this.unitOfWork.transaction(() => {
      const now = this.clock.now();
      this.otps.checkCooldown(email, 'verify_email', now);
      const credentials = this.users.findByEmail(email);
      return credentials && !credentials.user.emailVerified ? this.otps.create(email, 'verify_email', now) : null;
    });
    return { sent: true as const, ...otp ? await this.otps.deliver(otp) : this.otps.noDelivery() };
  }
}

export class ForgotPassword {
  constructor(private readonly users: IUserRepository, private readonly clock: Clock,
    private readonly unitOfWork: IUnitOfWork, private readonly otps: EmailOtpService) {}
  async execute(input: { email: string }) {
    const email = normalizeEmail(input.email);
    const otp = this.unitOfWork.transaction(() => {
      if (!this.users.findByEmail(email)) return null;
      const now = this.clock.now();
      this.otps.checkCooldown(email, 'reset_password', now);
      return this.otps.create(email, 'reset_password', now);
    });
    return { sent: true as const, ...otp ? await this.otps.deliver(otp) : this.otps.noDelivery() };
  }
}

export class ResetPassword {
  constructor(private readonly users: IUserRepository, private readonly passwords: IPasswordHasher,
    private readonly clock: Clock, private readonly unitOfWork: IUnitOfWork, private readonly otps: EmailOtpService) {}
  execute(input: { email: string; code: string; newPassword: string }) {
    const email = normalizeEmail(input.email);
    if (input.newPassword.length < 8 || input.newPassword.length > 128) throw new DomainValidationError('Invalid password');
    const reset = this.unitOfWork.transaction(() => {
      const credentials = this.users.findByEmail(email);
      const now = this.clock.now();
      if (!credentials || !this.otps.consume(email, 'reset_password', input.code, now)) return false;
      this.users.updatePasswordHash(credentials.user.id, this.passwords.hash(input.newPassword), now.toISOString());
      this.users.markEmailVerified(credentials.user.id, now.toISOString());
      return true;
    });
    if (!reset) throw new DomainValidationError('Invalid or expired reset code');
    return { reset: true as const };
  }
}

export class LoginUser {
  constructor(private readonly users: IUserRepository, private readonly passwords: IPasswordHasher,
    private readonly guests: IGuestMergeRepository, private readonly unitOfWork: IUnitOfWork) {}
  execute(input: { email: string; password: string }, guestId: string | null = null) {
    const credentials = this.users.findByEmail(input.email.trim().toLowerCase());
    if (!credentials?.passwordHash || !this.passwords.verify(input.password, credentials.passwordHash)) throw new UnauthorizedError();
    if (!credentials.user.emailVerified) throw new EmailNotVerifiedError();
    return this.unitOfWork.transaction(() => ({ user: credentials.user, mergedFromGuest: this.guests.merge(guestId, credentials.user.id) }));
  }
}

export class AuthenticateOAuthUser {
  constructor(private readonly users: IUserRepository, private readonly accounts: IOAuthAccountRepository,
    private readonly guests: IGuestMergeRepository, private readonly ids: IdGenerator, private readonly clock: Clock,
    private readonly unitOfWork: IUnitOfWork) {}
  execute(profile: OAuthProfile, guestId: string | null = null) {
    if (!profile.providerUserId) throw new UnauthorizedError('OAuth profile is missing an identity');
    return this.unitOfWork.transaction(() => {
      const linkedId = this.accounts.findUserId(profile.provider, profile.providerUserId);
      let user = linkedId ? this.users.findById(linkedId) : null;
      if (!linkedId) {
        const email = normalizeEmail(profile.email);
        const existing = this.users.findByEmail(email);
        // An unverified address must never allow takeover of an existing account.
        if (existing && !profile.emailVerified) throw new UnauthorizedError('OAuth email must be verified to link an existing account');
        user = existing?.user ?? { id: this.ids.next(), email, name: profile.name.trim().slice(0, 80) || email.split('@')[0]!,
          avatarUrl: profile.avatarUrl, providers: [], emailVerified: true, createdAt: this.clock.now().toISOString() };
        if (!existing) this.users.create(user, null);
        else if (!existing.user.emailVerified) {
          // Discard credentials chosen before the email owner proved OAuth ownership.
          this.users.updatePasswordHash(user.id, null, this.clock.now().toISOString());
          this.users.markEmailVerified(user.id, this.clock.now().toISOString());
        }
        this.accounts.link(user.id, profile, this.ids.next(), this.clock.now().toISOString());
        user = this.users.findById(user.id);
      }
      if (!user) throw new UnauthorizedError('OAuth account is unavailable');
      return { user, mergedFromGuest: this.guests.merge(guestId, user.id) };
    });
  }
}

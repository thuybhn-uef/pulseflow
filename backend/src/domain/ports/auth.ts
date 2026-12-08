import type { AuthProviderConfig, AuthSession, AuthUser, OAuthProfile, OAuthProvider, OAuthState, UserCredentials } from '../entities/auth.js';
import type { EmailDeliveryInfo, EmailMessage, EmailOtpPurpose, EmailOtpRecord, EmailSendResult } from '../entities/auth.js';

export interface IUserRepository {
  findById(id: string): AuthUser | null;
  findByEmail(email: string): UserCredentials | null;
  create(user: AuthUser, passwordHash: string | null): void;
  updateUnverifiedUser(userId: string, name: string, passwordHash: string, now: string): void;
  markEmailVerified(userId: string, now: string): void;
  updatePasswordHash(userId: string, passwordHash: string | null, now: string): void;
}
export interface IEmailOtpRepository {
  create(record: EmailOtpRecord): void;
  getLatest(email: string, purpose: EmailOtpPurpose): EmailOtpRecord | null;
  incrementAttempts(id: string): void;
  markConsumed(id: string, now: string): void;
}
export interface IEmailSender {
  getDeliveryInfo(): EmailDeliveryInfo;
  send(message: EmailMessage): Promise<EmailSendResult>;
}
export interface IOAuthAccountRepository {
  findUserId(provider: OAuthProvider, providerUserId: string): string | null;
  link(userId: string, profile: OAuthProfile, id: string, createdAt: string): void;
}
export interface IGuestMergeRepository { merge(guestId: string | null, userId: string): boolean }
export interface IAccountDeletionRepository { deleteAccount(userId: string): void }
export interface IPasswordHasher { hash(password: string): string; verify(password: string, hash: string): boolean }
export interface IOAuthExchangeClient {
  getProfile(provider: OAuthProvider, code: string, config: AuthProviderConfig): Promise<OAuthProfile>;
}
export interface ISessionSigner {
  signSession(session: AuthSession): string;
  verifySession(value: string): AuthSession | null;
  signOAuthState(state: OAuthState): string;
  verifyOAuthState(value: string): OAuthState | null;
}

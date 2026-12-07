import type { AuthProviderConfig, AuthSession, AuthUser, OAuthProfile, OAuthProvider, OAuthState, UserCredentials } from '../entities/auth.js';

export interface IUserRepository {
  findById(id: string): AuthUser | null;
  findByEmail(email: string): UserCredentials | null;
  create(user: AuthUser, passwordHash: string | null): void;
}
export interface IOAuthAccountRepository {
  findUserId(provider: OAuthProvider, providerUserId: string): string | null;
  link(userId: string, profile: OAuthProfile, id: string, createdAt: string): void;
}
export interface IGuestMergeRepository { merge(guestId: string | null, userId: string): boolean }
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

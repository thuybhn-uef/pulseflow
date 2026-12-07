export type OAuthProvider = 'google' | 'facebook';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  providers: Array<'password' | OAuthProvider>;
  createdAt: string;
}

// Credentials stay behind the application boundary and never enter an AuthUser response.
export interface UserCredentials {
  user: AuthUser;
  passwordHash: string | null;
}

export interface AuthSession { userId: string; isGuest: boolean }
export interface OAuthState { state: string; provider: OAuthProvider; guestId: string | null }
export interface OAuthProfile {
  provider: OAuthProvider;
  providerUserId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatarUrl: string | null;
}
export interface AuthProviderConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
}

export class UnauthorizedError extends Error {
  readonly statusCode = 401;
  readonly code = 'UNAUTHORIZED';
  constructor(message = 'Invalid email or password') { super(message); this.name = 'UnauthorizedError'; }
}

export class ConflictError extends Error {
  readonly statusCode = 409;
  readonly code = 'CONFLICT';
  constructor(message = 'Email is already registered') { super(message); this.name = 'ConflictError'; }
}

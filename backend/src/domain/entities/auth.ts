export type OAuthProvider = 'google' | 'facebook';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  providers: Array<'password' | OAuthProvider>;
  createdAt: string;
  emailVerified: boolean;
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

export interface EmailDeliveryInfo {
  configured: boolean;
  provider: 'resend' | 'smtp' | 'dev_preview';
}
export type EmailOtpPurpose = 'verify_email' | 'reset_password';
export interface EmailOtpRecord {
  id: string;
  email: string;
  purpose: EmailOtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}
export interface EmailMessage { to: string; subject: string; html: string; text: string }
export interface EmailSendResult { delivery: 'sent' | 'dev_preview'; provider: EmailDeliveryInfo['provider'] }

export class EmailNotVerifiedError extends Error {
  readonly statusCode = 403;
  readonly code = 'EMAIL_NOT_VERIFIED';
  constructor(message = 'Email is not verified yet') { super(message); this.name = 'EmailNotVerifiedError'; }
}
export class RateLimitError extends Error {
  readonly statusCode = 429;
  readonly code = 'RATE_LIMITED';
  constructor(message = 'Please wait before requesting another code', readonly retryAfterSec?: number) {
    super(message); this.name = 'RateLimitError';
  }
}

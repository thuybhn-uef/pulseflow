import type { AuthSession, AuthUser, OAuthProfile } from '../../domain/entities/auth.js';
import { ConflictError, UnauthorizedError } from '../../domain/entities/auth.js';
import { DomainValidationError } from '../../domain/entities/models.js';
import type { IGuestMergeRepository, IOAuthAccountRepository, IPasswordHasher, IUserRepository } from '../../domain/ports/auth.js';
import type { Clock, IdGenerator, IUnitOfWork } from '../../domain/ports/repositories.js';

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

export class RegisterUser {
  constructor(private readonly users: IUserRepository, private readonly passwords: IPasswordHasher,
    private readonly guests: IGuestMergeRepository, private readonly ids: IdGenerator, private readonly clock: Clock,
    private readonly unitOfWork: IUnitOfWork) {}
  execute(input: { name: string; email: string; password: string }, guestId: string | null = null) {
    const email = normalizeEmail(input.email);
    const name = input.name.trim();
    if (!name || name.length > 80 || input.password.length < 8 || input.password.length > 128) throw new DomainValidationError('Invalid registration');
    const passwordHash = this.passwords.hash(input.password);
    return this.unitOfWork.transaction(() => {
      if (this.users.findByEmail(email)) throw new ConflictError();
      const user: AuthUser = { id: this.ids.next(), email, name, avatarUrl: null, providers: ['password'], createdAt: this.clock.now().toISOString() };
      this.users.create(user, passwordHash);
      return { user, mergedFromGuest: this.guests.merge(guestId, user.id) };
    });
  }
}

export class LoginUser {
  constructor(private readonly users: IUserRepository, private readonly passwords: IPasswordHasher,
    private readonly guests: IGuestMergeRepository, private readonly unitOfWork: IUnitOfWork) {}
  execute(input: { email: string; password: string }, guestId: string | null = null) {
    const credentials = this.users.findByEmail(input.email.trim().toLowerCase());
    if (!credentials?.passwordHash || !this.passwords.verify(input.password, credentials.passwordHash)) throw new UnauthorizedError();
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
          avatarUrl: profile.avatarUrl, providers: [], createdAt: this.clock.now().toISOString() };
        if (!existing) this.users.create(user, null);
        this.accounts.link(user.id, profile, this.ids.next(), this.clock.now().toISOString());
        user = this.users.findById(user.id);
      }
      if (!user) throw new UnauthorizedError('OAuth account is unavailable');
      return { user, mergedFromGuest: this.guests.merge(guestId, user.id) };
    });
  }
}

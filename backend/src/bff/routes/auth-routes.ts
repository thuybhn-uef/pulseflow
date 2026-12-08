import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AuthProviderConfig, EmailDeliveryInfo, OAuthProvider } from '../../domain/entities/auth.js';
import { UnauthorizedError } from '../../domain/entities/auth.js';
import { DomainValidationError } from '../../domain/entities/models.js';
import type { IOAuthExchangeClient, ISessionSigner } from '../../domain/ports/auth.js';
import type { Clock } from '../../domain/ports/repositories.js';
import type { AuthenticateOAuthUser, DeleteAccount, ExportAccountData, ForgotPassword, GetCurrentAuthUser, LoginUser, RegisterUser, ResendVerification, ResetPassword, VerifyEmail } from '../../application/use-cases/auth.js';
import type { GetDashboardData } from '../../application/use-cases/get-dashboard-data.js';
import { DashboardPresenter } from '../presenters/dashboard-presenter.js';
import { LiveActivityPresenter } from '../presenters/live-activity-presenter.js';
import { parseCookies, setCookie } from '../cookies.js';

const emailSchema = z.string().trim().toLowerCase().max(254).email();
const registerSchema = z.strictObject({ name: z.string().trim().min(1).max(80), email: emailSchema, password: z.string().min(8).max(128) });
const loginSchema = z.strictObject({ email: emailSchema, password: z.string().min(1).max(128) });
const emailOnlySchema = z.strictObject({ email: emailSchema });
const verifySchema = z.strictObject({ email: emailSchema, code: z.string().regex(/^\d{6}$/) });
const resetSchema = verifySchema.extend({ newPassword: z.string().min(8).max(128) });

export interface AuthRouteDependencies {
  clock: Clock;
  signer: ISessionSigner;
  secureCookies: boolean;
  cookieSameSite?: 'Lax' | 'None';
  providers: Record<OAuthProvider, AuthProviderConfig>;
  publicAppUrl: string;
  oauthClient: IOAuthExchangeClient;
  currentUser: GetCurrentAuthUser;
  deleteAccount: DeleteAccount;
  exportAccount: ExportAccountData;
  registerUser: RegisterUser;
  emailDelivery: EmailDeliveryInfo;
  verifyEmail: VerifyEmail;
  resendVerification: ResendVerification;
  forgotPassword: ForgotPassword;
  resetPassword: ResetPassword;
  loginUser: LoginUser;
  authenticateOAuth: AuthenticateOAuthUser;
  dashboard: GetDashboardData;
}

export function registerAuthRoutes(app: FastifyInstance, deps: AuthRouteDependencies): void {
  const success = <T>(data: T) => ({ ok: true, data, meta: { timestamp: deps.clock.now().toISOString(), layer: 'bff', version: 'v1' }, error: null });
  const guestId = (request: FastifyRequest) => request.authSession.isGuest ? request.authSession.userId : null;
  const sameSite = deps.cookieSameSite ?? 'Lax';
  const setSession = (reply: Parameters<typeof setCookie>[0], userId: string) => {
    const accessToken = deps.signer.signSession({ userId, isGuest: false });
    setCookie(reply, 'pf_session', accessToken, 2_592_000, deps.secureCookies, sameSite);
    return accessToken;
  };
  const snapshots = (userId: string) => {
    const now = deps.clock.now();
    const data = deps.dashboard.execute(userId, now);
    return { dashboard: DashboardPresenter.present(data), liveActivity: LiveActivityPresenter.present(data, now.toISOString()) };
  };
  const enabled = (provider: OAuthProvider) => Boolean(deps.providers[provider].clientId && deps.providers[provider].clientSecret);

  app.get('/bff/v1/auth/me', request => {
    const user = deps.currentUser.execute(request.authSession);
    return success({ authenticated: user !== null, isGuest: request.authSession.isGuest, guestId: guestId(request), user, emailDelivery: deps.emailDelivery,
      providers: { google: { enabled: enabled('google'), loginUrl: '/bff/v1/auth/google' },
        facebook: { enabled: enabled('facebook'), loginUrl: '/bff/v1/auth/facebook' } } });
  });
  app.post('/bff/v1/auth/register', async (request, reply) => {
    const result = await deps.registerUser.execute(registerSchema.parse(request.body));
    return reply.code(201).send(success(result));
  });
  app.post('/bff/v1/auth/verify-email', (request, reply) => {
    const result = deps.verifyEmail.execute(verifySchema.parse(request.body), guestId(request));
    const accessToken = setSession(reply, result.user.id);
    return success({ ...result, accessToken, ...snapshots(result.user.id) });
  });
  app.post('/bff/v1/auth/resend-verification', async request => success(await deps.resendVerification.execute(emailOnlySchema.parse(request.body))));
  app.post('/bff/v1/auth/forgot-password', async request => success(await deps.forgotPassword.execute(emailOnlySchema.parse(request.body))));
  app.post('/bff/v1/auth/reset-password', request => success(deps.resetPassword.execute(resetSchema.parse(request.body))));
  app.post('/bff/v1/auth/login', (request, reply) => {
    const result = deps.loginUser.execute(loginSchema.parse(request.body), guestId(request));
    const accessToken = setSession(reply, result.user.id);
    return success({ ...result, accessToken, ...snapshots(result.user.id) });
  });
  app.post('/bff/v1/auth/logout', (_request, reply) => {
    setCookie(reply, 'pf_session', '', 0, deps.secureCookies, sameSite);
    return success({ loggedOut: true });
  });
  app.delete('/bff/v1/auth/account', (request, reply) => {
    const result = deps.deleteAccount.execute(request.authSession);
    setCookie(reply, 'pf_session', '', 0, deps.secureCookies, sameSite);
    return success(result);
  });
  app.get('/bff/v1/auth/export', (request, reply) => {
    const result = deps.exportAccount.execute(request.authSession);
    reply.header('Content-Disposition', 'attachment; filename=pulseflow-data.json');
    return success(result);
  });

  for (const provider of ['google', 'facebook'] as const) {
    const configuration = deps.providers[provider];
    const unconfigured = (request: FastifyRequest, reply: Parameters<typeof setCookie>[0]) => {
      if (request.headers.accept?.includes('application/json')) throw new DomainValidationError(`${provider} OAuth is not configured`);
      return reply.redirect(`${deps.publicAppUrl}/login?oauth_error=${provider}_not_configured`);
    };
    app.get(`/bff/v1/auth/${provider}`, (request, reply) => {
      if (!enabled(provider)) return unconfigured(request, reply);
      const state = randomBytes(32).toString('base64url');
      setCookie(reply, 'pf_oauth_state', deps.signer.signOAuthState({ state, provider, guestId: guestId(request) }), 600, deps.secureCookies);
      const location = new URL(provider === 'google' ? 'https://accounts.google.com/o/oauth2/v2/auth' : 'https://www.facebook.com/v21.0/dialog/oauth');
      location.search = new URLSearchParams({ client_id: configuration.clientId, redirect_uri: configuration.callbackUrl,
        response_type: 'code', scope: provider === 'google' ? 'openid email profile' : 'public_profile,email', state }).toString();
      return reply.redirect(location.toString());
    });
    app.get(`/bff/v1/auth/${provider}/callback`, async (request, reply) => {
      if (!enabled(provider)) return unconfigured(request, reply);
      const query = z.object({ state: z.string().max(512).optional(), code: z.string().min(1).max(4096).optional(), error: z.string().optional() }).parse(request.query);
      const cookie = parseCookies(request.headers.cookie).pf_oauth_state;
      const stored = cookie ? deps.signer.verifyOAuthState(cookie) : null;
      setCookie(reply, 'pf_oauth_state', '', 0, deps.secureCookies);
      if (!stored || stored.provider !== provider || !query.state || Buffer.byteLength(query.state) !== Buffer.byteLength(stored.state)
        || !timingSafeEqual(Buffer.from(query.state), Buffer.from(stored.state))
        || stored.guestId !== guestId(request)) throw new UnauthorizedError('Invalid OAuth state');
      if (query.error || !query.code) throw new UnauthorizedError('OAuth authorization failed');
      const profile = await deps.oauthClient.getProfile(provider, query.code, configuration);
      const result = deps.authenticateOAuth.execute(profile, stored.guestId);
      setSession(reply, result.user.id);
      return reply.redirect(`${deps.publicAppUrl}/app?auth=${provider}_ok`);
    });
  }
}

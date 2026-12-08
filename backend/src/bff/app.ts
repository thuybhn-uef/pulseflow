import Fastify from 'fastify';
import cors from '@fastify/cors';
import { ZodError } from 'zod';
import { randomUUID } from 'node:crypto';
import { ConflictError, EmailNotVerifiedError, RateLimitError, UnauthorizedError } from '../domain/entities/auth.js';
import type { IEmailSender } from '../domain/ports/auth.js';
import { AuthenticateOAuthUser, DeleteAccount, EmailOtpService, ExportAccountData, ForgotPassword, GetCurrentAuthUser, LoginUser, RegisterUser, ResendVerification, ResetPassword, VerifyEmail } from '../application/use-cases/auth.js';
import { HmacSessionSigner, resolveSessionSecret, ScryptPasswordHasher } from '../infrastructure/auth/crypto.js';
import { EmailSender } from '../infrastructure/auth/email-sender.js';
import { SqliteEmailOtpRepository } from '../infrastructure/repositories/sqlite-email-otp-repository.js';
import { OAuthHttpExchangeClient } from '../infrastructure/auth/oauth-client.js';
import { SqliteAccountDeletionRepository, SqliteGuestMergeRepository, SqliteOAuthAccountRepository, SqliteUserRepository } from '../infrastructure/repositories/sqlite-auth-repositories.js';
import { SqliteDataMaintenance } from '../infrastructure/db/maintenance.js';
import type { MaintenanceConfig } from '../infrastructure/db/maintenance.js';
import { registerRateLimit } from './rate-limit.js';
import type { RateLimitConfig } from './rate-limit.js';
import { registerAuthSession } from './auth-session.js';
import { registerAuthRoutes } from './routes/auth-routes.js';
import type { Clock, IdGenerator } from '../domain/ports/repositories.js';
import { DomainValidationError, EntityNotFoundError } from '../domain/entities/models.js';
import { CompleteEyeBreak, DeleteIntake, LogIntake, ManageCompanionAccessory, ManageCompanionShop, ResetDay, UpdateSettings } from '../application/use-cases/commands.js';
import { CompleteFocusSession, CreateDailyTask, UpdateDailyTask, DeleteDailyTask } from '../application/use-cases/focus-tasks.js';
import { GetDashboardData } from '../application/use-cases/get-dashboard-data.js';
import { BuyStreakFreeze, ClaimDailyQuest, DailyCheckIn } from '../application/use-cases/progression.js';
import { SqliteProgressionRepository } from '../infrastructure/repositories/sqlite-progression-repository.js';
import { GetLiveActivityData } from '../application/use-cases/get-live-activity-data.js';
import { openDatabase, SqliteUnitOfWork } from '../infrastructure/db/database.js';
import { seedDemoHistory } from '../infrastructure/db/seed.js';
import { SqliteCompanionRepository, SqliteDailyTaskRepository, SqliteFocusSessionRepository, SqliteEyeBreakRepository, SqliteIntakeRepository, SqliteSettingsRepository } from '../infrastructure/repositories/sqlite-repositories.js';
import { registerRoutes } from './routes/register-routes.js';
import { storageInfo } from './storage-info.js';

export interface AppOptions {
  databasePath?: string;
  seed?: boolean;
  logger?: boolean;
  clock?: Clock;
  ids?: IdGenerator;
  oauthHttpClient?: typeof fetch;
  sessionSecret?: string;
  emailSender?: IEmailSender;
  rateLimit?: boolean | Partial<RateLimitConfig>;
  maintenance?: boolean | Partial<MaintenanceConfig>;
}

export function buildApp(options: AppOptions = {}) {
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 16_384, trustProxy: true });
  const clock: Clock = options.clock ?? { now: () => new Date() };
  const ids: IdGenerator = options.ids ?? { next: () => randomUUID() };
  const db = openDatabase(options.databasePath);
  try {
    if (options.seed !== false) seedDemoHistory(db, clock.now());
  } catch (error) {
    db.close();
    throw error;
  }
  let signer: HmacSessionSigner;
  let secret: string;
  try {
    secret = options.sessionSecret ?? resolveSessionSecret(options.databasePath === ':memory:');
    signer = new HmacSessionSigner({ secret, now: () => clock.now() });
  } catch (error) { db.close(); throw error; }
  const publicApiUrl = (process.env.PUBLIC_API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
  const publicAppUrl = (process.env.PUBLIC_APP_URL ?? 'http://localhost:3005').replace(/\/$/, '');
  const secureCookies = process.env.NODE_ENV === 'production' || publicApiUrl.startsWith('https://');
  const crossSiteHttps = (() => {
    if (!secureCookies) return false;
    if (process.env.COOKIE_SAMESITE?.toLowerCase() === 'none') return true;
    try { return new URL(publicAppUrl).hostname !== new URL(publicApiUrl).hostname; } catch { return false; }
  })();
  const cookieSameSite: 'Lax' | 'None' = crossSiteHttps ? 'None' : 'Lax';
  const allowedOrigins = Array.from(new Set([
    'http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3005', 'http://127.0.0.1:3005',
    publicAppUrl,
    ...(process.env.CORS_ORIGINS ?? '').split(',').map(origin => origin.trim()).filter(Boolean),
  ]));
  app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-user-id', 'Authorization'],
  });
  const envelope = (code: string, message: string, details: unknown[] = []) => ({
    ok: false,
    data: null,
    meta: { timestamp: clock.now().toISOString(), layer: 'bff', version: 'v1' },
    error: { code, message, details },
  });
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) return reply.code(400).send(envelope('VALIDATION_ERROR', 'Invalid request', error.issues));
    if (error instanceof EntityNotFoundError) return reply.code(404).send(envelope('NOT_FOUND', error.message));
    if (error instanceof DomainValidationError) return reply.code(400).send(envelope('VALIDATION_ERROR', error.message));
    if (error instanceof UnauthorizedError) return reply.code(401).send(envelope('UNAUTHORIZED', error.message));
    if (error instanceof ConflictError) return reply.code(409).send(envelope('CONFLICT', error.message));
    if (error instanceof EmailNotVerifiedError) return reply.code(403).send(envelope('EMAIL_NOT_VERIFIED', error.message));
    if (error instanceof RateLimitError) return reply.code(429).send(envelope('RATE_LIMITED', error.message,
      error.retryAfterSec === undefined ? [] : [{ retryAfterSec: error.retryAfterSec }]));
    // Normalize Fastify parser/transport errors to the three contract error codes.
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) return reply.code(400).send(envelope('VALIDATION_ERROR', 'Invalid request'));
    request.log.error(error);
    return reply.code(500).send(envelope('INTERNAL_ERROR', 'An internal error occurred'));
  });
  app.setNotFoundHandler((_request, reply) => reply.code(404).send(envelope('NOT_FOUND', 'Route not found')));
  const intakes = new SqliteIntakeRepository(db);
  const breaks = new SqliteEyeBreakRepository(db);
  const settings = new SqliteSettingsRepository(db);
  const companion = new SqliteCompanionRepository(db);
  const focus = new SqliteFocusSessionRepository(db);
  const tasks = new SqliteDailyTaskRepository(db);
  const unitOfWork = new SqliteUnitOfWork(db);
  const progression = new SqliteProgressionRepository(db);
  const dashboard = new GetDashboardData(intakes, breaks, settings, clock, companion, focus, tasks, progression, unitOfWork);
  const users = new SqliteUserRepository(db);
  const guests = new SqliteGuestMergeRepository(db);
  const passwords = new ScryptPasswordHasher();
  const emailSender = options.emailSender ?? new EmailSender();
  const otps = new EmailOtpService(new SqliteEmailOtpRepository(db), emailSender, ids, secret,
    process.env.NODE_ENV !== 'production' && process.env.MAIL_DEV_PREVIEW !== 'false');
  registerAuthSession(app, signer, secureCookies, cookieSameSite, id => users.findById(id) !== null);
  if (options.rateLimit ?? options.databasePath !== ':memory:') {
    registerRateLimit(app, clock, typeof options.rateLimit === 'object' ? options.rateLimit : {});
  }
  registerAuthRoutes(app, { clock, signer, secureCookies, cookieSameSite, dashboard, emailDelivery: emailSender.getDeliveryInfo(),
    publicAppUrl,
    providers: {
      google: { clientId: process.env.GOOGLE_CLIENT_ID ?? '', clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '', callbackUrl: `${publicApiUrl}/bff/v1/auth/google/callback` },
      facebook: { clientId: process.env.FACEBOOK_APP_ID ?? '', clientSecret: process.env.FACEBOOK_APP_SECRET ?? '', callbackUrl: `${publicApiUrl}/bff/v1/auth/facebook/callback` },
    },
    oauthClient: new OAuthHttpExchangeClient(options.oauthHttpClient),
    currentUser: new GetCurrentAuthUser(users),
    deleteAccount: new DeleteAccount(new SqliteAccountDeletionRepository(db)),
    exportAccount: new ExportAccountData(users, settings, companion, progression, intakes, breaks, focus, tasks, unitOfWork, clock),
    registerUser: new RegisterUser(users, passwords, ids, clock, unitOfWork, otps),
    verifyEmail: new VerifyEmail(users, guests, clock, unitOfWork, otps),
    resendVerification: new ResendVerification(users, clock, unitOfWork, otps),
    forgotPassword: new ForgotPassword(users, clock, unitOfWork, otps),
    resetPassword: new ResetPassword(users, passwords, clock, unitOfWork, otps),
    loginUser: new LoginUser(users, passwords, guests, unitOfWork),
    authenticateOAuth: new AuthenticateOAuthUser(users, new SqliteOAuthAccountRepository(db), guests, ids, clock, unitOfWork),
  });
  registerRoutes(app, {
    clock,
    dailyCheckIn: new DailyCheckIn(progression, companion, clock, unitOfWork),
    buyStreakFreeze: new BuyStreakFreeze(progression, companion, clock, unitOfWork),
    claimDailyQuest: new ClaimDailyQuest(progression, companion, dashboard, clock, unitOfWork),
    healthCheck: () => { db.prepare('SELECT 1').get(); },
    storage: storageInfo(options.databasePath, options.maintenance !== false),
    dashboard,
    liveActivity: new GetLiveActivityData(dashboard, clock),
    logIntake: new LogIntake(intakes, clock, ids, companion, unitOfWork, settings),
    deleteIntake: new DeleteIntake(intakes),
    completeEyeBreak: new CompleteEyeBreak(breaks, clock, ids, companion, unitOfWork),
    manageCompanionAccessory: new ManageCompanionAccessory(companion, unitOfWork),
    manageCompanionShop: new ManageCompanionShop(companion, unitOfWork),
    updateSettings: new UpdateSettings(settings),
    resetDay: new ResetDay(intakes, breaks, unitOfWork, clock, focus, tasks),
    completeFocusSession: new CompleteFocusSession(focus, tasks, clock, ids, companion, unitOfWork),
    createDailyTask: new CreateDailyTask(tasks, clock, ids, unitOfWork),
    updateDailyTask: new UpdateDailyTask(tasks, clock, companion, unitOfWork),
    deleteDailyTask: new DeleteDailyTask(tasks),
  });
  const maintenance = new SqliteDataMaintenance(db, typeof options.maintenance === 'object' ? options.maintenance : {});
  let startupTimer: ReturnType<typeof setTimeout> | undefined;
  let maintenanceTimer: ReturnType<typeof setInterval> | undefined;
  if (options.databasePath !== ':memory:' && options.maintenance !== false) {
    const maintain = () => {
      try { maintenance.runOnce(clock.now()); } catch (error) { app.log.error(error, 'Data maintenance failed'); }
    };
    app.addHook('onReady', async () => {
      startupTimer = setTimeout(maintain, 1000);
      maintenanceTimer = setInterval(maintain, 6 * 60 * 60_000);
      startupTimer.unref();
      maintenanceTimer.unref();
    });
  }
  app.addHook('onClose', async () => {
    clearTimeout(startupTimer);
    clearInterval(maintenanceTimer);
    db.close();
  });
  return Object.assign(app, { maintenance });
}

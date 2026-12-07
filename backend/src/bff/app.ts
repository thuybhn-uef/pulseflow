import Fastify from 'fastify';
import cors from '@fastify/cors';
import { ZodError } from 'zod';
import { randomUUID } from 'node:crypto';
import type { Clock, IdGenerator } from '../domain/ports/repositories.js';
import { EntityNotFoundError } from '../domain/entities/models.js';
import { CompleteEyeBreak, DeleteIntake, LogIntake, ResetDay, UpdateSettings } from '../application/use-cases/commands.js';
import { GetDashboardData } from '../application/use-cases/get-dashboard-data.js';
import { GetLiveActivityData } from '../application/use-cases/get-live-activity-data.js';
import { openDatabase, SqliteUnitOfWork } from '../infrastructure/db/database.js';
import { seedDemoHistory } from '../infrastructure/db/seed.js';
import { SqliteEyeBreakRepository, SqliteIntakeRepository, SqliteSettingsRepository } from '../infrastructure/repositories/sqlite-repositories.js';
import { registerRoutes } from './routes/register-routes.js';

export interface AppOptions {
  databasePath?: string;
  seed?: boolean;
  logger?: boolean;
  clock?: Clock;
  ids?: IdGenerator;
}

export function buildApp(options: AppOptions = {}) {
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 16_384 });
  const clock: Clock = options.clock ?? { now: () => new Date() };
  const ids: IdGenerator = options.ids ?? { next: () => randomUUID() };
  const db = openDatabase(options.databasePath);
  try {
    if (options.seed !== false) seedDemoHistory(db, clock.now());
  } catch (error) {
    db.close();
    throw error;
  }
  app.addHook('onClose', async () => { db.close(); });
  app.register(cors, {
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3005', 'http://127.0.0.1:3005'],
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-user-id'],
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
  const dashboard = new GetDashboardData(intakes, breaks, settings, clock);
  registerRoutes(app, {
    clock,
    healthCheck: () => { db.prepare('SELECT 1').get(); },
    dashboard,
    liveActivity: new GetLiveActivityData(dashboard, clock),
    logIntake: new LogIntake(intakes, clock, ids),
    deleteIntake: new DeleteIntake(intakes),
    completeEyeBreak: new CompleteEyeBreak(breaks, clock, ids),
    updateSettings: new UpdateSettings(settings),
    resetDay: new ResetDay(intakes, breaks, new SqliteUnitOfWork(db), clock),
  });
  return app;
}

import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import type { Clock } from '../../domain/ports/repositories.js';
import type { LogIntake, DeleteIntake, CompleteEyeBreak, UpdateSettings, ResetDay, ManageCompanionAccessory } from '../../application/use-cases/commands.js';
import type { GetDashboardData } from '../../application/use-cases/get-dashboard-data.js';
import type { GetLiveActivityData } from '../../application/use-cases/get-live-activity-data.js';
import { DashboardPresenter } from '../presenters/dashboard-presenter.js';
import { LiveActivityPresenter } from '../presenters/live-activity-presenter.js';
import { LandingPresenter } from '../presenters/landing-presenter.js';
import { completeEyeBreakSchema, intakeIdSchema, logIntakeSchema, manageAccessorySchema, updateSettingsSchema, userIdSchema } from '../schemas/requests.js';
import * as responses from '../schemas/responses.js';

export interface RouteDependencies {
  clock: Clock;
  healthCheck(): void;
  dashboard: GetDashboardData;
  liveActivity: GetLiveActivityData;
  logIntake: LogIntake;
  deleteIntake: DeleteIntake;
  completeEyeBreak: CompleteEyeBreak;
  updateSettings: UpdateSettings;
  resetDay: ResetDay;
  manageCompanionAccessory: ManageCompanionAccessory;
}

export function registerRoutes(app: FastifyInstance, deps: RouteDependencies): void {
  const userId = (request: FastifyRequest) => userIdSchema.parse(request.headers['x-user-id'] ?? 'demo-user');
  const success = <T>(schema: z.ZodType<T>, data: T) => ({
    ok: true as const,
    // A malformed internal response is a server error, never a client validation error.
    data: validateResponse(schema, data),
    meta: { timestamp: deps.clock.now().toISOString(), layer: 'bff' as const, version: 'v1' as const },
    error: null,
  });
  const snapshots = (id: string) => {
    const now = deps.clock.now();
    const data = deps.dashboard.execute(id, now);
    return { dashboard: DashboardPresenter.present(data), liveActivity: LiveActivityPresenter.present(data, now.toISOString()) };
  };

  app.get('/bff/v1/health', () => {
    deps.healthCheck();
    return success(responses.healthSchema, { status: 'healthy', service: 'pulseflow-bff', layers: { bff: 'ready', application: 'ready', domain: 'ready', infrastructure: 'sqlite-ready' } });
  });
  app.get('/bff/v1/landing', request => {
    const now = deps.clock.now();
    return success(responses.landingSchema, LandingPresenter.present(deps.dashboard.execute(userId(request), now), now.toISOString()));
  });
  app.get('/bff/v1/dashboard', request => success(responses.dashboardSchema, DashboardPresenter.present(deps.dashboard.execute(userId(request)))));
  app.get('/bff/v1/live-activity', request => {
    const data = deps.liveActivity.execute(userId(request));
    return success(responses.liveActivitySchema, LiveActivityPresenter.present(data.dashboard, data.updatedAt));
  });
  app.post('/bff/v1/intakes', (request, reply) => {
    const id = userId(request);
    const result = deps.logIntake.execute(id, logIntakeSchema.parse(request.body));
    return reply.code(201).send(success(responses.logIntakeResponseSchema, { ...result, ...snapshots(id) }));
  });
  app.delete('/bff/v1/intakes/:id', request => {
    const id = userId(request);
    const deletedId = deps.deleteIntake.execute(id, intakeIdSchema.parse(request.params).id);
    return success(responses.deleteIntakeResponseSchema, { deletedId, ...snapshots(id) });
  });
  app.post('/bff/v1/eye-breaks/complete', (request, reply) => {
    const id = userId(request);
    const input = completeEyeBreakSchema.parse(request.body === undefined ? {} : request.body);
    const result = deps.completeEyeBreak.execute(id, input.durationSec);
    return reply.code(201).send(success(responses.completeEyeBreakResponseSchema, { ...result, ...snapshots(id) }));
  });
  app.patch('/bff/v1/settings', request => {
    const id = userId(request);
    const settings = deps.updateSettings.execute(id, updateSettingsSchema.parse(request.body));
    return success(responses.updateSettingsResponseSchema, { settings, ...snapshots(id) });
  });
  app.post('/bff/v1/day/reset', request => {
    const id = userId(request);
    const reset = deps.resetDay.execute(id);
    return success(responses.resetDayResponseSchema, { reset, ...snapshots(id) });
  });
  app.post('/bff/v1/companion/accessories', request => {
    const id = userId(request);
    deps.manageCompanionAccessory.execute(id, manageAccessorySchema.parse(request.body));
    const views = snapshots(id);
    return success(responses.manageAccessoryResponseSchema, { companion: views.dashboard.companion, ...views });
  });
}

function validateResponse<T>(schema: z.ZodType<T>, data: T): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new Error('Response contract validation failed', { cause: result.error });
  return result.data;
}

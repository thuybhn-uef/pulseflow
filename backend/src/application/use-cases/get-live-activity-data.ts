import type { Clock } from '../../domain/ports/repositories.js';
import type { GetDashboardData } from './get-dashboard-data.js';

export class GetLiveActivityData {
  constructor(private readonly dashboard: GetDashboardData, private readonly clock: Clock) {}

  execute(userId: string) {
    const now = this.clock.now();
    return { dashboard: this.dashboard.execute(userId, now), updatedAt: now.toISOString() };
  }
}

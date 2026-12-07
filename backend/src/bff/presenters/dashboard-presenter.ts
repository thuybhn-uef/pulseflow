import type { DashboardData } from '../../application/dto/dashboard-data.js';

export class DashboardPresenter {
  static present(data: DashboardData) {
    const nextActionTip = data.caffeine.status === 'caution'
      ? 'Choose a caffeine-free drink to protect your sleep.'
      : data.eyeBreak.nextBreakInSec === 0
        ? 'Look 20 feet away for 20 seconds.'
        : data.hydration.remainingMl > 0
          ? 'Take a water break and keep your rhythm going.'
          : 'Hydration goal reached. Keep a steady pace.';
    return { ...data, energy: { ...data.energy, nextActionTip } };
  }
}

export type DashboardViewModel = ReturnType<typeof DashboardPresenter.present>;

import type { DashboardData } from '../../application/dto/dashboard-data.js';
import { LiveActivityPresenter } from './live-activity-presenter.js';

export class LandingPresenter {
  static present(data: DashboardData, updatedAt: string) {
    return {
      brand: { name: 'PulseFlow' as const, tagline: 'Find your workday rhythm.', version: '1.0.0' },
      drinkCatalog: data.drinkCatalog,
      previewLiveActivity: LiveActivityPresenter.present(data, updatedAt),
      architectureSummary: [
        { layer: 'Domain', role: 'Pure hydration, caffeine decay and energy calculations' },
        { layer: 'Application', role: 'Use cases orchestrate domain services through repository ports' },
        { layer: 'Infrastructure', role: 'SQLite persistence and repository adapters' },
        { layer: 'BFF', role: 'Surface-specific view models for dashboard and live activity' },
      ],
      faqs: [
        { question: 'Is this a live iOS app?', answer: 'This is an interactive web demo of Dynamic Island, Lock Screen and widget surfaces. It does not install an iOS activity.' },
        { question: 'How is caffeine estimated?', answer: 'PulseFlow estimates caffeine from your logs using 3.5, 5 and 7-hour half-life scenarios. These estimates do not measure your metabolism, guarantee sleep or replace medical advice.' },
        { question: 'What counts toward hydration?', answer: 'Each drink contributes its volume multiplied by its hydration factor. Your dashboard shows both raw volume and effective hydration.' },
        { question: 'Where is demo data stored?', answer: 'Demo logs and settings are saved in local SQLite. Reset Today clears today’s logs and preserves settings and history.' },
      ],
    };
  }
}

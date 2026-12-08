import type { DashboardData } from '../../application/dto/dashboard-data.js';

export class LiveActivityPresenter {
  static present(data: DashboardData, updatedAt: string) {
    const { hydration, caffeine, eyeBreak, energy } = data;
    const nextEyeBreakMin = Math.ceil(eyeBreak.nextBreakInSec / 60);
    const accentColor = caffeine.status === 'caution' ? '#F59E0B' : eyeBreak.nextBreakInSec === 0 ? '#A78BFA' : '#22D3EE';
    const statusIcon = caffeine.status === 'caution' ? 'bolt' as const : eyeBreak.nextBreakInSec === 0 ? 'eye' as const : 'drop' as const;
    // The dashboard is a rolling 7-day history; the island explicitly orders Mon..Sun.
    const weeklyCompletedDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      .map(day => data.weeklyStreak.find(entry => entry.dayLabel === day)?.goalMet ?? false);
    return {
      enabled: data.settings.liveActivityEnabled,
      updatedAt,
      companion: {
        name: data.companion.name, mood: data.companion.mood, equippedAccessory: data.companion.equippedAccessory,
        shells: data.companion.shells, level: data.companion.level,
        species: data.companion.species, unlockedSpecies: data.companion.unlockedSpecies, speciesCatalog: data.companion.speciesCatalog,
        pairedSpecies: data.companion.pairedSpecies, pairCatalog: data.companion.pairCatalog,
        activeHabitat: data.companion.activeHabitat, unlockedHabitats: data.companion.unlockedHabitats, habitatCatalog: data.companion.habitatCatalog,
      },
      dynamicIsland: {
        minimal: { hydrationPct: hydration.percent, accentColor, statusIcon },
        compact: {
          leadingText: `${hydration.percent}%`,
          trailingText: `${Math.min(nextEyeBreakMin, hydration.nextReminderInMin)}m`,
          progress: hydration.percent / 100,
          accentColor,
        },
        expanded: {
          focusMinutesToday: data.focus.totalFocusMinutesToday,
          tasksCompleted: data.tasks.filter(task => task.done).length,
          tasksTotal: data.tasks.length,
          sugarG: data.sugar.totalSugarG,
          sugarStatus: data.sugar.status,
          title: 'PulseFlow Rhythm',
          energyScore: energy.score,
          energyState: energy.state,
          effectiveHydrationMl: hydration.effectiveHydrationMl,
          goalMl: hydration.goalMl,
          hydrationPct: hydration.percent,
          activeCaffeineMg: caffeine.activeCaffeineMg,
          caffeineStatus: caffeine.status,
          nextEyeBreakMin,
          nextDrinkReminderMin: hydration.nextReminderInMin,
          weeklyCompletedDays,
          quickActionLabel: '+250ml Water',
        },
      },
      lockScreen: {
        headline: `${hydration.effectiveHydrationMl.toLocaleString('en-US')} / ${hydration.goalMl.toLocaleString('en-US')} ml · ${energy.state}`,
        subline: `Next eye break in ${nextEyeBreakMin}m · ${caffeine.activeCaffeineMg}mg caffeine active`,
        hydrationPct: hydration.percent,
        energyScore: energy.score,
        nextBreakMin: nextEyeBreakMin,
        caffeineMg: caffeine.activeCaffeineMg,
        theme: 'frosted-obsidian' as const,
      },
      homeWidget: {
        hydrationPct: hydration.percent,
        effectiveHydrationMl: hydration.effectiveHydrationMl,
        goalMl: hydration.goalMl,
        energyScore: energy.score,
        nextCountdownLabel: `Eye break · ${nextEyeBreakMin}m`,
        quickLogDrink: { drinkType: 'water' as const, volumeMl: 250 as const, label: '+250ml' as const },
      },
    };
  }
}

export type LiveActivityViewModel = ReturnType<typeof LiveActivityPresenter.present>;

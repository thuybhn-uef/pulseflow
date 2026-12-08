/** Keep a bounded number of calendar-day keys, including today, without mutating the input. */
export function trimDateHistory<T>(history: Record<string, T>, today: string, days: number): Record<string, T> {
  const cutoff = new Date(`${today}T00:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - days + 1);
  const oldest = cutoff.toISOString().slice(0, 10);
  return Object.fromEntries(Object.entries(history).filter(([key]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= oldest && key <= today));
}

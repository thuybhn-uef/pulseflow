// Calendar days and HH:mm settings use the server's local timezone.
export function dayStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function shiftDays(date: Date, days: number): Date {
  const shifted = new Date(date);
  shifted.setDate(shifted.getDate() + days);
  return shifted;
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dayRange(date: Date): [string, string] {
  const start = dayStart(date);
  return [start.toISOString(), shiftDays(start, 1).toISOString()];
}

export function nextBedtime(now: Date, sleepTime: string): Date {
  const [hours, minutes] = sleepTime.split(':').map(Number);
  const bedtime = dayStart(now);
  bedtime.setHours(hours!, minutes!, 0, 0);
  if (bedtime.getTime() <= now.getTime()) bedtime.setDate(bedtime.getDate() + 1);
  return bedtime;
}

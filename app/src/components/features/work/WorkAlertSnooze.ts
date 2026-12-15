const clock = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
/** An instant as Rome's «HH:MM». */
export const at = (iso: string) => clock.format(new Date(iso));

/** The times an alert may be pushed to: a few steps from `now`, then the latest the server allows; never past it. */
export function snoozeChoices(latest: string, now: number): Array<{ label: string; minutes: number | null }> {
  const end = new Date(latest).getTime();
  const steps = [15, 60, 180].map((minutes) => ({ label: `Tra ${minutes === 60 ? 'un’ora' : minutes === 180 ? 'tre ore' : '15 minuti'}`, minutes }));
  return [...steps.filter((step) => now + step.minutes * 60_000 < end), { label: `Fino alle ${at(latest)}`, minutes: null }];
}

/** The instant of a choice, taken when it is clicked (a row may stay open for hours), never past `latest`. */
export const snoozeUntil = (minutes: number | null, latest: string, now: number): string =>
  minutes === null ? latest : new Date(Math.min(now + minutes * 60_000, new Date(latest).getTime())).toISOString();

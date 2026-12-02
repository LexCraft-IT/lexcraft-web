const clock = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
/** An instant as Rome's «HH:MM». */
export const at = (iso: string) => clock.format(new Date(iso));

/** The times an alert may be pushed to: a few steps from `now`, then the latest the server allows; never past it. */
export function snoozeChoices(latest: string, now: number): Array<{ label: string; until: string }> {
  const end = new Date(latest).getTime();
  const steps = [15, 60, 180].map((minutes) => ({ label: `Tra ${minutes === 60 ? 'un’ora' : minutes === 180 ? 'tre ore' : '15 minuti'}`, time: now + minutes * 60_000 }));
  const inside = steps.filter((step) => step.time < end);
  return [...inside.map((step) => ({ label: step.label, until: new Date(step.time).toISOString() })), { label: `Fino alle ${at(latest)}`, until: latest }];
}


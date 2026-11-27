// The Scrivania's greeting by the hour in Rome. Past midnight it is still the evening's work.
export function greeting(hour: number): string {
  if (hour < 5) return 'Buonasera.';
  if (hour < 13) return 'Buongiorno.';
  if (hour < 18) return 'Buon pomeriggio.';
  return 'Buonasera.';
}

/**
 * The line of facts under the greeting (Luca 27-11, the reference dashboards: «11 projects across 4 stages · Q4 2026»):
 * what is waiting today and what is kept, from what the app already holds. `tasks` is null until Work's «Oggi» is read.
 */
export function deskLine(tasks: number | null, dossiers: number): string {
  const parts: string[] = [];
  if (tasks !== null) parts.push(tasks === 0 ? 'Nessun compito per oggi' : tasks === 1 ? '1 compito per oggi o scaduto' : `${tasks} compiti per oggi o scaduti`);
  if (dossiers > 0) parts.push(dossiers === 1 ? '1 pratica' : `${dossiers} pratiche`);
  return parts.join(' · ');
}

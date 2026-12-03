import type { WorkHoliday, WorkTaskTemplate } from '../../../types/work';

const MAX_SUBTASKS = 20;

/** Checks what the server checks: a day and a label for each, and no day twice for the same court. */
export function holidayProblem(rows: Array<Pick<WorkHoliday, 'date' | 'label' | 'court'>>): string | null {
  if (rows.some((r) => !r.date)) return 'Ogni giorno ha una data.';
  if (rows.some((r) => !r.label.trim())) return 'Ogni giorno ha un’etichetta.';
  if (new Set(rows.map((r) => `${r.court.trim()}|${r.date}`)).size !== rows.length) return 'Un giorno festivo è indicato due volte.';
  return null;
}

/** The server's checks: a value on every entry, none twice. */
export function listProblem(rows: Array<{ value: string }>): string | null {
  if (rows.some((r) => !r.value.trim())) return 'Ogni voce ha un valore.';
  if (new Set(rows.map((r) => r.value.trim())).size !== rows.length) return 'Un valore è indicato due volte.';
  return null;
}

/** The server's checks: a title, 0-365 days, up to 20 subtasks, and one target (an event type or a rule). */
export function templateProblem(rows: WorkTaskTemplate[]): string | null {
  for (const r of rows) {
    if (!r.title.trim()) return 'Ogni modello ha un titolo.';
    if (!Number.isInteger(r.daysBefore) || r.daysBefore < 0 || r.daysBefore > 365) return 'I giorni prima sono un numero intero da 0 a 365.';
    if (r.subtasks.length > MAX_SUBTASKS) return `Al massimo ${MAX_SUBTASKS} sottocompiti per modello.`;
    if ((r.eventType === null) === (r.ruleCode === null)) return 'Ogni modello vale per un tipo di evento oppure per una regola.';
  }
  return null;
}


import { formatDateForCitation, withPreposition } from './dateUtils';

/**
 * An EU act's dates, as the core reads them from CELLAR (`eu_dates`, collaudo F20): what EUR-Lex lists under «Date».
 * Every day ISO, every list sorted; absent from the article's answer when the source could not say.
 */
export interface EuActDates {
  entrata_in_vigore: string | null;
  applicazione: string[];
  recepimento: string[];
  fine_validita: string | null;
}

const day = (iso: string) => formatDateForCitation(iso);
const list = (days: string[]) => days.map(day).join(', ');

/**
 * The lines the panel's «Vigenza» says for an EU act, in a lawyer's words: in force since (and until), when it applies
 * (one day, or the days of a staged application), a directive's deadlines to transpose. `today` is Rome's ISO day.
 */
export function euDatesLines(dates: EuActDates, today: string): string[] {
  const lines: string[] = [];
  const from = dates.entrata_in_vigore;
  const end = dates.fine_validita;
  if (end && end <= today) {
    lines.push(`Non più in vigore ${withPreposition('dal', day(end))}`);
  } else if (from) {
    const until = end ? ` ${withPreposition('al', day(end))}` : '';
    lines.push(from > today ? `Entra in vigore ${withPreposition('il', day(from))}` : `In vigore ${withPreposition('dal', day(from))}${until}`);
  }
  if (dates.applicazione.length === 1) {
    const [only] = dates.applicazione;
    lines.push(`${only > today ? 'Si applicherà' : 'Si applica'} ${withPreposition('dal', day(only))}`);
  } else if (dates.applicazione.length > 1) {
    lines.push(`Si applica per gradi, dalle date indicate nell’atto: ${list(dates.applicazione)}`);
  }
  if (dates.recepimento.length === 1) lines.push(`Termine di recepimento: ${day(dates.recepimento[0])}`);
  else if (dates.recepimento.length > 1) lines.push(`Termini di recepimento: ${list(dates.recepimento)}`);
  return lines;
}

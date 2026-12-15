/**
 * The words of the editor's counter against the limit of D.M. 7 agosto 2023, n. 110 (G-819; core spec
 * `2026-12-14-work-document-editor-design.md` §7). The numbers come from elsewhere: the count from the editor's engine
 * (characters, spaces left out, art. 3 c. 2), the limit from the server (`Editing.limit`). Nothing here decides a legal
 * question: with no value of the case the limit is a reference, and over it the words point to art. 5.
 */
export type ActType = 'atto-introduttivo' | 'memoria' | 'note-127-ter';

/** The server's `Editing.limit`: the kind of act the lawyer chose, its number, and whether the proceeding's value makes it apply. */
export interface CharacterLimit {
  actType: ActType;
  characters: number;
  applies: 'yes' | 'no' | 'unknown';
}

export type CounterTone = 'plain' | 'near' | 'over' | 'reference' | 'off';

export interface CounterWords {
  tone: CounterTone;
  /** The count, grouped: «17.840». */
  count: string;
  /** What follows the count on its line: « di 50.000 caratteri», « caratteri». */
  after: string;
  /** The quiet line under it. */
  notes: string[];
  /** How full the line is, 0–100; null where no line is drawn (the limit does not apply). */
  full: number | null;
  /** Said once when the tone changes, for who does not see the colour; empty otherwise. */
  said: string;
  /** The whole of it in one sentence: the tooltip. */
  title: string;
}

/** From this share of the limit on, the counter warns (amber). */
export const COUNTER_NEAR = 0.9;

export const ACT_TYPE_LABEL: Record<ActType, string> = {
  'atto-introduttivo': 'Atto introduttivo o conclusionale',
  memoria: 'Memoria o altro atto',
  'note-127-ter': 'Note scritte ex art. 127-ter',
};

const DECREE = 'D.M. 110/2023, processo civile';
const EXCLUDED = 'escluse le parti dell’art. 4, da sottrarre';
const grouped = new Intl.NumberFormat('it-IT', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
/** «17.840»: the thousands always grouped, a four-digit number too. */
export const groupedNumber = (n: number) => grouped.format(n);

/** Null where there is nothing to draw: no count read yet, or no kind of act chosen. */
export function counterWords(count: number | null | undefined, limit: CharacterLimit | null | undefined): CounterWords | null {
  if (count === null || count === undefined || !limit || !Number.isFinite(count) || count < 0 || !(limit.characters > 0)) return null;
  const said = groupedNumber(count);
  const max = groupedNumber(limit.characters);
  const act = ACT_TYPE_LABEL[limit.actType];
  const share = count / limit.characters;
  const full = Math.min(100, Math.round(share * 100));
  if (limit.applies === 'no') {
    const note = 'Il limite non si applica: causa di valore non inferiore a 500.000 euro';
    return { tone: 'off', count: said, after: ' caratteri', notes: [note], full: null, said: '', title: `${said} caratteri, spazi esclusi. ${note} (art. 1 D.M. 7 agosto 2023, n. 110).` };
  }
  if (limit.applies === 'unknown') {
    return {
      tone: 'reference', count: said, after: ' caratteri', full, said: '',
      notes: [`Valore della causa non indicato: ${max} è solo un riferimento`, DECREE, EXCLUDED],
      title: `${act}: ${said} caratteri, spazi esclusi. Valore della causa non indicato: il limite di ${max} (art. 3 D.M. 7 agosto 2023, n. 110) è mostrato solo come riferimento.`,
    };
  }
  const title = `${act}: ${said} di ${max} caratteri, spazi esclusi (art. 3 D.M. 7 agosto 2023, n. 110).`;
  if (count > limit.characters) {
    const over = groupedNumber(count - limit.characters);
    return {
      tone: 'over', count: said, after: ` di ${max} caratteri`, full: 100,
      notes: [`${over} oltre il limite: per il superamento vedi l’art. 5`, DECREE, EXCLUDED],
      said: `Oltre il limite di ${max} caratteri. Per il superamento vedi l’art. 5 del decreto.`,
      title: `${title} Oltre il limite di ${over}: per il superamento vedi l’art. 5.`,
    };
  }
  const near = share >= COUNTER_NEAR;
  return {
    tone: near ? 'near' : 'plain', count: said, after: ` di ${max} caratteri`, full, notes: [DECREE, EXCLUDED],
    said: near ? `Vicino al limite di ${max} caratteri.` : '', title,
  };
}

import { rulingsShort } from '../../../utils/sourceStatus';
import type { Unconstitutionality } from '../../../types';
import { peekLines } from './articlePeekLines';

/** The cells of an entry; the row (`PaletteRow`) is the grid that holds them. */
export const ENTRY_ROW = 'grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3.5 gap-y-0 rounded-xl px-2.5 py-3 md:grid-cols-[4.6rem_minmax(0,1fr)_auto] md:px-3 md:py-[11px]';

/** An article's preview as an entry's parts: its rubrica, what text it is, its first lines (C7, C7b, F2). */
export function articleEntryParts(text: string | null, struck: Unconstitutionality | null): { rubrica?: string; particulars?: string; passage?: string } {
  if (!text) return {};
  const lines = peekLines(text);
  const first = lines[0]?.kind === 'rubrica' ? lines[0].text : undefined;
  // «(Saggio degli interessi).» → «Saggio degli interessi»: the brackets are the source's way to set it apart; italics do here
  const rubrica = first && first.length < 110 ? first.replace(/^\((.*)\)\.?$/, '$1').replace(/\.$/, '') : undefined;
  const body = lines.slice(first ? 1 : 0).map((line) => line.text).join(' ');
  const particulars = struck
    ? `${struck.intero ? 'Dichiarato illegittimo' : 'Dichiarato illegittimo in parte'} (${rulingsShort(struck)})`
    : 'Testo vigente';
  return { rubrica, particulars, passage: body || undefined };
}

import type { ImpegnoKind } from '../../../../types/work';

const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('it');

const KIND_WORDS: Array<[RegExp, ImpegnoKind]> = [
  [/^udienz[ae]\b/, 'hearing'],
  [/^(termin[ei]|scadenz[ae])\b/, 'deadline'],
  [/^(verific[ah]e?|controll[io])\b/, 'check'],
];

/**
 * The kind the first word of the title says («udienza», «termine» / «scadenza», «verifica» / «controllo»), or null. An aid,
 * never an obligation: a kind chosen by hand wins (`TaskDialog`). Give it the line already read (symbols and dates out).
 */
export function guessKind(title: string): ImpegnoKind | null {
  const first = fold(title.trim());
  for (const [pattern, kind] of KIND_WORDS) if (pattern.test(first)) return kind;
  return null;
}

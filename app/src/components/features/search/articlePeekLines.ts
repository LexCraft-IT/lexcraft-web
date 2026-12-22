import { parseArticleStructure } from '../../../utils/articleStructure';

/** How many characters of the article the preview shows. */
export const SHOWN_CHARS = 700;

export interface PeekLine {
  kind: 'rubrica' | 'comma' | 'item';
  level?: 1 | 2;
  text: string;
}

/**
 * Normattiva's note calls at the end of a comma («… per l'anno successivo. (129a) (140a) … ((348))»): they point to
 * the update notes, which the preview does not show, so it drops them (C7b). In the preview only: the reader keeps
 * them, and `article_text` is never touched (root rule 23).
 */
const NOTE_CALLS_AT_END = /(?:\s*\(\(?\d{1,4}[a-z]?\)\)?)+\s*$/;

/**
 * The lines the preview draws (C7): one per block the reading surface draws (`parseArticleStructure`), so a list whose
 * items the source glues to the words before them («condizioni:a)l'interessato…b)…», EUR-Lex) is drawn as a list, as
 * in the reader. No letter or sign changes (root rule 23): a line is its block's text, its runs of spaces made one
 * and its edges trimmed, as a browser draws them. The heading is the title above it; the update notes («AGGIORNAMENTO (129a)») end the article's text, as
 * the reader closes them. Up to `SHOWN_CHARS` characters, the last line cut with «…».
 */
export function peekLines(raw: string, limit = SHOWN_CHARS): PeekLine[] {
  const lines: PeekLine[] = [];
  let shown = 0;
  for (const block of parseArticleStructure(raw).blocks) {
    if (block.kind.startsWith('update')) break;
    if (block.kind === 'heading') continue;
    const words = raw.slice(block.start, block.end).replace(/\s+/g, ' ').trim().replace(NOTE_CALLS_AT_END, '');
    if (!words) continue;
    if (shown >= limit) {
      // more of the body after a line that ended at the limit: said with «…» on that line
      const last = lines.at(-1);
      if (last && !last.text.endsWith('…')) last.text = `${last.text}…`;
      break;
    }
    const kind = block.kind === 'rubrica' || block.kind === 'item' ? block.kind : 'comma';
    const room = limit - shown;
    const text = words.length > room ? `${words.slice(0, room).trimEnd()}…` : words;
    lines.push(kind === 'item' ? { kind, level: block.level ?? 1, text } : { kind, text });
    shown += words.length;
  }
  return lines;
}

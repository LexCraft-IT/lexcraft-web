/**
 * The article the search's field reads, previewed beside the lists before it is opened (Luca 26-11: the band's two empty
 * columns). The same request as the citation preview (`useCitationPreview`): `/fetch_article_text`, the text in force,
 * after a short pause while typing; an earlier request is aborted. Plain text only: nothing of the reply is drawn as
 * HTML. Nothing is drawn until there is a text, and nothing on an error (the row beside still opens the article).
 */
import { useEffect, useState } from 'react';
import { cn } from '../../../lib/utils';
import { legalFetch } from '../../../services/legalFetch';
import { useArticlePartsSwitch } from '../../../store/articlePartsSwitch';
import { parseArticleStructure } from '../../../utils/articleStructure';
import type { ParsedCitation } from '../../../utils/citationParser';
import { rulingsShort, strikesThisArticle } from '../../../utils/sourceStatus';
import type { Unconstitutionality } from '../../../types';

const PAUSE_MS = 250;
const SHOWN_CHARS = 700;

export function ArticlePeek({ citation, label }: { citation: ParsedCitation; label: string }) {
  const [text, setText] = useState<string | null>(null);
  // F2: an article the Court struck down is no «testo vigente», though the source serves it as one.
  const [struck, setStruck] = useState<Unconstitutionality | null>(null);
  // The part of a split article the comma is in (G-387), as Enter opens it.
  const showParts = useArticlePartsSwitch();
  const comma = showParts ? citation.comma : undefined;
  const key = [citation.act_type, citation.act_number, citation.date, citation.article, citation.annex, comma].join('|');

  useEffect(() => {
    setText(null);
    setStruck(null);
    if (!citation.act_type || !citation.article) return undefined;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      const body: Record<string, string> = { act_type: citation.act_type!, article: citation.article!, version: 'vigente' };
      if (citation.act_number) body.act_number = citation.act_number;
      if (citation.date) body.date = citation.date;
      if (citation.annex) body.annex = citation.annex;
      if (comma) body.comma = comma;
      legalFetch('/fetch_article_text', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: abort.signal })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          const first = Array.isArray(data) ? data[0] : null;
          if (first && !first.error && typeof first.article_text === 'string') {
            setText(first.article_text);
            // Untrusted JSON: only well-formed judgments on this very article make it «dichiarato illegittimo».
            const ruled = first.illegittimita_costituzionale;
            const pronunce = ruled && Array.isArray(ruled.pronunce)
              ? ruled.pronunce.filter((r: unknown) => r !== null && typeof r === 'object')
              : [];
            const read: Unconstitutionality = { intero: ruled?.intero === true, pronunce };
            setStruck(pronunce.length > 0 && strikesThisArticle(read) ? read : null);
          }
        })
        .catch(() => { /* aborted or unreachable: no preview, the row still opens the article */ });
    }, PAUSE_MS);
    return () => { window.clearTimeout(timer); abort.abort(); };
    // `key` stands for the citation's fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!text) return null;
  const lines = peekLines(text);
  return (
    <aside aria-label={`Anteprima di ${label}`} className="min-h-0 overflow-hidden rounded-md bg-card px-6 py-5 shadow-md ring-1 ring-slate-900/5 dark:ring-white/5">
      {struck ? (
        <p className={struck.intero ? 'text-xs font-medium text-red-700 dark:text-red-300' : 'text-xs font-medium text-amber-700 dark:text-amber-300'}>
          Anteprima · {struck.intero ? 'dichiarato illegittimo' : 'dichiarato illegittimo in parte'} ({rulingsShort(struck)})
        </p>
      ) : (
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Anteprima · testo vigente</p>
      )}
      <p className="mt-1 font-serif text-xl font-medium text-slate-900 dark:text-slate-50">{label}</p>
      <div className="mt-3 space-y-1.5 font-serif text-[17px] leading-relaxed text-slate-800 dark:text-slate-200">
        {lines.map((line, i) => (
          <p key={i} className={cn(line.kind === 'rubrica' && 'italic', line.kind === 'item' && (line.level === 2 ? 'pl-10' : 'pl-5'))}>
            {line.text}
          </p>
        ))}
      </div>
    </aside>
  );
}

export interface PeekLine {
  kind: 'rubrica' | 'comma' | 'item';
  level?: 1 | 2;
  text: string;
}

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
    const words = raw.slice(block.start, block.end).replace(/\s+/g, ' ').trim();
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

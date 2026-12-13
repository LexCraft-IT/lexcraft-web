/**
 * The article the search's field reads, previewed beside the lists before it is opened (Luca 26-11: the band's two empty
 * columns). The same request as the citation preview (`useCitationPreview`): `/fetch_article_text`, the text in force,
 * after a short pause while typing; an earlier request is aborted. Plain text only: nothing of the reply is drawn as
 * HTML. Nothing is drawn until there is a text, and nothing on an error (the row beside still opens the article).
 */
import { useEffect, useState } from 'react';
import { legalFetch } from '../../../services/legalFetch';
import { useArticlePartsSwitch } from '../../../store/articlePartsSwitch';
import type { ParsedCitation } from '../../../utils/citationParser';

const PAUSE_MS = 250;
const SHOWN_CHARS = 700;

export function ArticlePeek({ citation, label }: { citation: ParsedCitation; label: string }) {
  const [text, setText] = useState<string | null>(null);
  // The part of a split article the comma is in (G-387), as Enter opens it.
  const showParts = useArticlePartsSwitch();
  const comma = showParts ? citation.comma : undefined;
  const key = [citation.act_type, citation.act_number, citation.date, citation.article, citation.annex, comma].join('|');

  useEffect(() => {
    setText(null);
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
          if (first && !first.error && typeof first.article_text === 'string') setText(first.article_text);
        })
        .catch(() => { /* aborted or unreachable: no preview, the row still opens the article */ });
    }, PAUSE_MS);
    return () => { window.clearTimeout(timer); abort.abort(); };
    // `key` stands for the citation's fields.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!text) return null;
  const tidy = text.replace(/\n{2,}/g, "\n").trim();
  const clipped = tidy.length > SHOWN_CHARS ? `${tidy.slice(0, SHOWN_CHARS).trimEnd()}…` : tidy;
  return (
    <aside aria-label={`Anteprima di ${label}`} className="min-h-0 overflow-hidden rounded-md bg-card px-6 py-5 shadow-md ring-1 ring-slate-900/5 dark:ring-white/5">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Anteprima · testo vigente</p>
      <p className="mt-1 font-serif text-xl font-medium text-slate-900 dark:text-slate-50">{label}</p>
      <p className="mt-3 whitespace-pre-line font-serif text-[17px] leading-relaxed text-slate-800 dark:text-slate-200">{clipped}</p>
    </aside>
  );
}

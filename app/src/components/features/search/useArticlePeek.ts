/**
 * The article the search's field reads, fetched for its preview (Luca 26-11): the same request as the citation preview
 * (`useCitationPreview`), `/fetch_article_text`, the text in force, after a short pause while typing; an earlier request
 * is aborted. Plain text only. Nothing until there is a text, and nothing on an error.
 */
import { useEffect, useState } from 'react';
import { legalFetch } from '../../../services/legalFetch';
import { useArticlePartsSwitch } from '../../../store/articlePartsSwitch';
import type { ParsedCitation } from '../../../utils/citationParser';
import { strikesThisArticle } from '../../../utils/sourceStatus';
import type { Unconstitutionality } from '../../../types';

const PAUSE_MS = 250;

/** The article's text in force and, when the Court struck it down, the rulings (F2); both null until it answers. */
export function useArticlePeek(citation: ParsedCitation | null): { text: string | null; struck: Unconstitutionality | null } {
  const [text, setText] = useState<string | null>(null);
  // F2: an article the Court struck down is no «testo vigente», though the source serves it as one.
  const [struck, setStruck] = useState<Unconstitutionality | null>(null);
  // The part of a split article the comma is in (G-387), as Enter opens it.
  const showParts = useArticlePartsSwitch();
  const comma = showParts ? citation?.comma : undefined;
  const key = citation ? [citation.act_type, citation.act_number, citation.date, citation.article, citation.annex, comma].join('|') : '';

  useEffect(() => {
    setText(null);
    setStruck(null);
    if (!citation?.act_type || !citation.article) return undefined;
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
  return { text, struck };
}

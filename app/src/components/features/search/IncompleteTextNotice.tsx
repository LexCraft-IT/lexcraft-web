import { AlertTriangle, ExternalLink } from 'lucide-react';
import type { ArticleData } from '../../../types';
import { httpsUrl } from '../../../utils/decisionLinks';

/**
 * Said over the text of an article whose page prints words the text lacks (`testo_mancante: "testo"`, the core's
 * `docs/api/article-answers.md`): the reader is never left to believe the article ends there. A split article has its
 * own words (`ArticlePartNotice`). Beside the text, never in it (root rule 23).
 */
export function IncompleteTextNotice({ article }: { article: ArticleData }) {
  if (article.testo_parziale !== true || article.testo_mancante !== 'testo') return null;
  const source = httpsUrl(article.url ?? article.norma_data.urn);
  return (
    <div
      role="alert"
      data-incomplete-text=""
      className="my-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-200"
    >
      <p className="flex min-w-0 flex-1 basis-56 items-start gap-2">
        <AlertTriangle size={16} aria-hidden className="mt-0.5 shrink-0" />
        <span>Testo incompleto: manca una parte dell’articolo.</span>
      </p>
      {source && (
        <a
          href={source}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold underline underline-offset-2 md:min-h-0"
        >
          Leggilo su Normattiva <ExternalLink size={14} aria-hidden className="shrink-0" />
        </a>
      )}
    </div>
  );
}

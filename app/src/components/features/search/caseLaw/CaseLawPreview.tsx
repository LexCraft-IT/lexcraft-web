import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { NormaVisitata } from '../../../../types';
import { Button } from '../../../ui/Button';
import { searchDecisionsCached } from '../../../../utils/decisionSearchCache';
import { searchNorma } from '../../../../utils/decisionSearchNorma';
import type { ReadingBackEntry } from '../../../../utils/readingBackStack';
import { DecisionHitRow } from '../../decisions/DecisionResultList';
import { caseLawPreviews, type CaseLawPreviewState } from './caseLawPreviewMemory';

/** How long the reader reads before the margin asks the court (R3, G-810): a page leafed through asks nothing. */
export const PREVIEW_DELAY_MS = 1000;
const SHOWN = 3;

/**
 * The first three decisions of the Cassazione that cite the article, in the «Giurisprudenza» voice beside the text
 * (R3): asked after a second of reading, once a session for each article, through the index's own search (the same
 * cached page, so opening the index asks nothing again). Their count and «Tutte le N» open the index. The court not
 * answering, the voice says what it holds and offers «Cerca le decisioni», as before.
 */
export function CaseLawPreview({ norma, articleKey, active, besideId, backEntry, onOpenAll, fallback }: {
  norma: NormaVisitata;
  /** The article's own key: what the session remembers. */
  articleKey: string;
  /** The voice is open: a closed voice asks nothing. */
  active: boolean;
  besideId?: string;
  backEntry?: ReadingBackEntry;
  onOpenAll: () => void;
  /** What the voice says without a preview (the words and «Cerca le decisioni»). */
  fallback: React.ReactNode;
}) {
  // What the session knows of this article is what is drawn: at once on a remount (the index closed again), with no
  // flash of the command, and for another article without one. An answer only asks for a new render.
  const [, answered] = useState(0);
  const preview: CaseLawPreviewState | undefined = caseLawPreviews.get(articleKey);

  useEffect(() => {
    if (!active) return undefined;
    const known = caseLawPreviews.get(articleKey);
    if (known?.state === 'found') return undefined;
    let gone = false;
    const run = () => {
      caseLawPreviews.set(articleKey, { state: 'asked' });
      searchDecisionsCached({ norma: searchNorma(norma) }, 1, 'indice')
        .then((answer) => {
          if (answer.esito !== 'risultati') return;
          const found: CaseLawPreviewState = { state: 'found', total: answer.totale, approximate: Boolean(answer.totale_approssimato), hits: answer.decisioni.slice(0, SHOWN) };
          caseLawPreviews.set(articleKey, found);
          if (!gone) answered((n) => n + 1);
        })
        .catch(() => {});
    };
    // Asked before (the answer pending or failed): at once. Else after a second of reading.
    const timer = known ? null : window.setTimeout(run, PREVIEW_DELAY_MS);
    if (!timer) run();
    return () => { gone = true; if (timer) window.clearTimeout(timer); };
  }, [active, articleKey, norma]);

  if (preview?.state !== 'found') return <>{fallback}</>;
  // None found, or a count with no line to show: the words and the command that opens the index (its other searches,
  // the Massimario, «Nel testo»), never a voice without a way in.
  if (preview.hits.length === 0) {
    return (
      <>
        {preview.total === 0 && <p data-caselaw-preview="none" className="mb-1">Nell’indice della Cassazione nessuna decisione cita l’articolo.</p>}
        {fallback}
      </>
    );
  }
  return (
    <div data-caselaw-preview="">
      {/* A line each, the name and the day: the passages are the index's, one click away. */}
      <ul aria-label="Le prime decisioni che citano l’articolo">
        {preview.hits.map((hit) => (
          <DecisionHitRow key={`${hit.identita.corte}:${hit.identita.archivio ?? ''}:${hit.identita.numero}:${hit.identita.anno}`} hit={{ ...hit, frammento: null }} besideId={besideId} backEntry={backEntry} layout="margin" />
        ))}
      </ul>
      <Button type="button" variant="link" data-voice-action="" onClick={onOpenAll} icon={<Search size={14} aria-hidden />} className="mt-1.5">
        {preview.total > preview.hits.length ? `Tutte le ${preview.approximate ? 'circa ' : ''}${preview.total}` : 'Apri l’indice, con i filtri'}
      </Button>
    </div>
  );
}

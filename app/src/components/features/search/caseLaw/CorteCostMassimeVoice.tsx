import { useEffect, useState } from 'react';
import { Button } from '../../../ui/Button';
import type { CorteCostRuolo } from '../../../../types/decisions';
import { firstCorteCostMassime } from '../../../../utils/corteCostMassimeCache';
import { PREVIEW_DELAY_MS } from './caseLawPreviewMemory';

/**
 * The Corte costituzionale's massime that name the article, counted in the «Giurisprudenza» voice beside the text
 * (G-847): the count opens the index, where they are the first list. Asked after a second of reading, as the
 * Cassazione's first three (R3, G-810), and once a session (the index's own first page). None, or the source not
 * answering: no line, the index says which.
 */
export function CorteCostMassimeVoice({ articleUrn, ruolo, active, onOpen }: {
  articleUrn: string;
  ruolo?: CorteCostRuolo;
  /** The voice is open and in sight: a closed one asks nothing. */
  active: boolean;
  onOpen: () => void;
}) {
  const key = `${articleUrn}|${ruolo ?? ''}`;
  const [counted, setCounted] = useState<{ key: string; total: number } | null>(null);

  useEffect(() => {
    if (!active) return undefined;
    let gone = false;
    const timer = window.setTimeout(() => {
      firstCorteCostMassime(articleUrn, ruolo)
        .then((answer) => {
          if (!gone && answer.esito === 'risultati') setCounted({ key, total: answer.totale });
        })
        .catch(() => {});
    }, PREVIEW_DELAY_MS);
    return () => { gone = true; window.clearTimeout(timer); };
  }, [active, articleUrn, ruolo, key]);

  if (counted?.key !== key || counted.total === 0) return null;
  const n = new Intl.NumberFormat('it-IT').format(counted.total);
  return (
    <Button type="button" variant="link" onClick={onOpen} className="mt-1.5 block text-left">
      {counted.total === 1 ? '1 massima della Corte costituzionale' : `${n} massime della Corte costituzionale`}
    </Button>
  );
}

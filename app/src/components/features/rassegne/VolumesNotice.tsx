import type { ReactNode } from 'react';
import { Button } from '../../ui/Button';

export const VOLUMES_NOTICE = 'text-sm text-slate-600 dark:text-slate-400';
const UNAVAILABLE = 'Le rassegne non sono disponibili al momento.';
const TOO_MANY = 'Hai fatto molte richieste in poco tempo: riprova tra qualche minuto.';

/**
 * A load of the view «Volumi» that did not answer: what is not there (`missing`, a 404) said with the way on, the
 * quota's line on a 429, «non disponibili» with «Riprova» otherwise.
 */
export function VolumesFailure({ http, missing, onRetry }: { http: number | undefined; missing: ReactNode; onRetry: () => void }) {
  if (http === 404) return <div className={VOLUMES_NOTICE}>{missing}</div>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className={VOLUMES_NOTICE}>{http === 429 ? TOO_MANY : UNAVAILABLE}</p>
      <Button variant="secondary" onClick={onRetry}>Riprova</Button>
    </div>
  );
}

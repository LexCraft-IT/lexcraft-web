import { useState } from 'react';
import { workService } from '../../../../services/workService';
import type { WorkScope } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { memberName } from '../../../../types/work';
import { PracticeLink } from '../PracticeLink';
import { MUTED, ReadError, ReadSkeleton } from '../WorkRegisterParts';
import { WorkHeading } from '../WorkHeading';
import { useWorkRead } from '../WorkRegisterRead';
import { BADGE, BADGE_TONE, ROW_LINK } from '../workStyles';
import { hoursText, money } from './addebitiFormat';
import { WorkScopeSelect } from './WorkScopeSelect';

/** `/work/da-fatturare`: what is ready to bill, practice by practice (`workService.toBillView`). Mounted by `App.tsx`. */
export function WorkDaFatturareView() {
  const [scope, setScope] = useState<WorkScope>('firm');
  const view = useWorkRead(() => workService.toBillView({ scope }), `to-bill-${scope}`);
  const data = view.data;
  return (
    <section aria-labelledby="work-view-heading" className="grid gap-3">
      <WorkHeading title="Da fatturare" />
      <WorkScopeSelect value={scope} onChange={setScope} />
      {view.failed && <ReadError what="le voci da fatturare" onRetry={view.retry} />}
      {!data && !view.failed && <ReadSkeleton />}
      {data && (
        <>
          <p className="text-sm">Totale da fatturare: <strong className="font-semibold tabular-nums">{money(data.totalCents)}</strong></p>
          {data.practices.length === 0 && <p className={cn('text-sm', MUTED)}>Niente da fatturare: tutte le ore e le spese sono già su un documento.</p>}
          <ul aria-label="Pratiche con voci da fatturare">
            {data.practices.map((row) => (
              <li key={row.practice.code} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-slate-200 py-2 first:border-t-0 dark:border-slate-800">
                <span className="min-w-0 flex-1 basis-48">
                  <PracticeLink code={row.practice.code} className="font-medium" />
                  <span className={cn('block text-xs', MUTED)}>{row.members.length > 0 ? row.members.map((m) => memberName(m) ?? 'senza nome').join(', ') : 'nessun membro indicato'}</span>
                  {row.drafts.length > 0 && <span className={cn('block text-xs', MUTED)}>Bozza già aperta: {row.drafts.map((d) => d.number).join(', ')}</span>}
                </span>
                <span className="text-sm tabular-nums">{hoursText(row.minutes)} · {money(row.timeCents)}</span>
                <span className="text-sm tabular-nums">Spese {money(row.expensesCents)}</span>
                <span className="font-semibold tabular-nums">{money(row.totalCents)}</span>
                {row.unratedMinutes > 0 && <span className={cn(BADGE, BADGE_TONE.warn)}>{hoursText(row.unratedMinutes)} senza tariffa</span>}
                <PracticeLink code={row.practice.code} className={ROW_LINK} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

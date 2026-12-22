import { workService } from '../../../../services/workService';
import { memberName, type WorkScope, type WorkToBill } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { PracticeLink } from '../PracticeLink';
import { MUTED, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead } from '../WorkRegisterRead';
import { BADGE, BADGE_TONE } from '../workStyles';
import { hoursText, money } from '../addebiti/addebitiFormat';
import { useAddebitiWrite } from '../addebiti/useAddebitiWrite';

type Row = WorkToBill['practices'][number];

/**
 * «Contabilità › Da fatturare» (T169): what is ready to bill, practice by practice (`workService.toBillView`), with
 * «Prepara il proforma» on each row: into the practice's proforma in draft when there is one, else a new one with every
 * entry to bill, as the practice's own button does. It was the page «Da fatturare»; the window chooses the scope.
 */
export function WorkDaFatturarePanel({ scope }: { scope: WorkScope }) {
  const view = useWorkRead(() => workService.toBillView({ scope }), `to-bill-${scope}`);
  const make = useAddebitiWrite();
  const data = view.data;
  const prepare = (row: Row) =>
    make.run(async () => {
      const draft = row.drafts.find((d) => d.kind === 'proforma');
      if (draft) {
        const live = await workService.feeDocument(draft.id);
        return workService.takeEntries(live.id, live.version);
      }
      return workService.createFeeDocument({ practice: row.practice.code, kind: 'proforma', take: true });
    }, 'Non riesco a preparare il proforma. Riprova.');
  return (
    <>
      {view.failed && <ReadError what="le voci da fatturare" onRetry={view.retry} />}
      {!data && !view.failed && <ReadSkeleton />}
      {data && (
        <>
          <p className="text-sm">Totale da fatturare: <strong className="font-semibold tabular-nums">{money(data.totalCents)}</strong></p>
          <WriteError message={make.error} />
          {data.practices.length === 0 && <p className={cn('text-sm', MUTED)}>Niente da fatturare: tutte le ore e le spese sono già su un documento.</p>}
          <ul aria-label="Pratiche con voci da fatturare">
            {data.practices.map((row) => {
              const draft = row.drafts.find((d) => d.kind === 'proforma');
              return (
                <li key={row.practice.code} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 py-2 first:border-t-0 dark:border-slate-800">
                  <span className="min-w-0 flex-1 basis-48">
                    <PracticeLink code={row.practice.code} className="inline-flex min-h-11 items-center font-medium" />
                    <span className={cn('block text-xs', MUTED)}>{row.members.length > 0 ? row.members.map((m) => memberName(m) ?? 'senza nome').join(', ') : 'Nessun membro indicato'}</span>
                    {row.drafts.length > 0 && <span className={cn('block text-xs', MUTED)}>In bozza: {row.drafts.map((d) => d.number).join(', ')}</span>}
                  </span>
                  <span className="text-sm tabular-nums">Lavoro {money(row.timeCents)}{row.minutes > 0 ? ` (${hoursText(row.minutes)} di ore)` : ''}</span>
                  <span className="text-sm tabular-nums">Spese {money(row.expensesCents)}</span>
                  <span className="font-semibold tabular-nums">{money(row.totalCents)}</span>
                  {row.unratedMinutes > 0 && <span className={cn(BADGE, BADGE_TONE.warn)}>{hoursText(row.unratedMinutes)} senza tariffa</span>}
                  <Button size="lg" variant="secondary" disabled={make.busy} onClick={() => void prepare(row)}>
                    {draft ? `Aggiungi al proforma ${draft.number}` : 'Prepara il proforma'}
                    <span className="sr-only"> della pratica {row.practice.code}</span>
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

import { useState } from 'react';
import { workService } from '../../../../services/workService';
import type { WorkScope } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { Select } from '../../../ui/Select';
import { MUTED, ReadError, ReadSkeleton } from '../WorkRegisterParts';
import { WorkHeading } from '../WorkHeading';
import { useWorkRead } from '../WorkRegisterRead';
import { money, monthText } from './addebitiFormat';
import { WorkAccountsSummary } from './WorkAccountsSummary';
import { WorkScopeSelect } from './WorkScopeSelect';

/** `/work/compensi`: what was issued and collected, month by month (`workService.feesView`). Mounted by `App.tsx`. */
export function WorkCompensiView() {
  const [scope, setScope] = useState<WorkScope>('firm');
  const [months, setMonths] = useState(6);
  const view = useWorkRead(() => workService.feesView({ scope, months }), `fees-${scope}-${months}`);
  const data = view.data;
  return (
    <section aria-labelledby="work-view-heading" className="grid gap-3">
      <WorkHeading title="Compensi" same />
      <div className="flex flex-wrap gap-3">
        <WorkScopeSelect value={scope} onChange={setScope} />
        <div className="w-full sm:max-w-xs">
          <Select size="lg" label="Quanti mesi" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
            {[3, 4, 6, 12].map((n) => <option key={n} value={n}>Ultimi {n} mesi</option>)}
          </Select>
        </div>
      </div>
      {view.failed && <ReadError what="i compensi" onRetry={view.retry} />}
      {!data && !view.failed && <ReadSkeleton />}
      {data && (
        <>
          <WorkAccountsSummary accounts={data.accounts} label="Totali dei compensi" />
          <table className="w-full text-sm">
            <caption className="sr-only">Fatturato e incassato, mese per mese</caption>
            <thead>
              <tr className={cn('border-b border-slate-300 text-left text-xs dark:border-slate-700', MUTED)}>
                <th scope="col" className="py-2 pr-3 font-medium">Mese</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Fatturato</th>
                <th scope="col" className="py-2 text-right font-medium">Incassato</th>
              </tr>
            </thead>
            <tbody>
              {[...data.months].reverse().map((m) => (
                <tr key={m.month} className="border-b border-slate-200 dark:border-slate-800">
                  <th scope="row" className="py-2 pr-3 text-left font-normal capitalize">{monthText(m.month)}</th>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(m.issuedCents)}</td>
                  <td className="py-2 text-right tabular-nums">{money(m.collectedCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={cn('text-xs', MUTED)}>Il mese in corso è il primo. Un proforma e la parcella che lo segue contano una volta sola.</p>
        </>
      )}
    </section>
  );
}

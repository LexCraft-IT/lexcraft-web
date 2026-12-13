import { useState } from 'react';
import { workService } from '../../../../services/workService';
import type { WorkScope } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { Select } from '../../../ui/Select';
import { MUTED, ReadError, ReadSkeleton } from '../WorkRegisterParts';
import { useWorkRead } from '../WorkRegisterRead';
import { money, monthText } from '../addebiti/addebitiFormat';
import { WorkAccountsSummary } from '../addebiti/WorkAccountsSummary';

/**
 * The clients' balances (core spec 2026-12-13 §4, K2): for each recipient of the issued documents, what was asked net
 * of the withholding, what was paid, and what is left; and the money in with no document (a fondo spese, an old advance).
 */
function WorkBalancesTable({ scope }: { scope: WorkScope }) {
  const view = useWorkRead(() => workService.balancesView({ scope }), `balances-${scope}`);
  const data = view.data;
  return (
    <section aria-labelledby="contabilita-balances" className="grid gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
      <h3 id="contabilita-balances" className="text-base font-semibold text-ink-900 dark:text-ink-50">Saldo dei clienti</h3>
      {view.failed && <ReadError what="i saldi" onRetry={view.retry} />}
      {!data && !view.failed && <ReadSkeleton rows={2} />}
      {data && data.rows.length === 0 && <p className={cn('text-sm', MUTED)}>Nessun documento emesso.</p>}
      {data && data.rows.length > 0 && (
        <table className="w-full text-sm">
          <caption className="sr-only">Saldo dei clienti</caption>
          <thead>
            <tr className={cn('border-b border-slate-300 text-left text-xs dark:border-slate-700', MUTED)}>
              <th scope="col" className="py-2 pr-3 font-medium">Cliente</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">Chiesto (netto)</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">Pagato</th>
              <th scope="col" className="py-2 text-right font-medium">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.subject.id} className="border-b border-slate-200 dark:border-slate-800">
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  {row.subject.name}
                  <span className={cn('block text-xs', MUTED)}>{row.practices.map((p) => p.code).join(', ')}</span>
                </th>
                <td className="py-2 pr-3 text-right tabular-nums">{money(row.netCents)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{money(row.collectedCents)}</td>
                <td className={cn('py-2 text-right font-semibold tabular-nums', row.balanceCents < 0 && 'text-amber-800 dark:text-amber-300')}>
                  {row.balanceCents < 0 ? `pagato in più ${money(-row.balanceCents)}` : money(row.balanceCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data && data.unbilledAdvancesCents > 0 && (
        <p className={cn('text-xs', MUTED)}>Incassato senza documento (fondi spese, acconti di prima): {money(data.unbilledAdvancesCents)}.</p>
      )}
    </section>
  );
}

/**
 * «Contabilità › Riepilogo» (T169): the six figures, once, then what was issued and collected month by month
 * (`workService.feesView`). It was the page «Compensi»; the window around it chooses the scope.
 */
export function WorkRiepilogoPanel({ scope }: { scope: WorkScope }) {
  const [months, setMonths] = useState(6);
  const view = useWorkRead(() => workService.feesView({ scope, months }), `fees-${scope}-${months}`);
  const data = view.data;
  return (
    <>
      {view.failed && <ReadError what="i conti" onRetry={view.retry} />}
      {!data && !view.failed && <ReadSkeleton />}
      {data && (
        <>
          <WorkAccountsSummary accounts={data.accounts} label="Totali della contabilità" />
          <div className="flex flex-wrap items-end justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
            <h3 className="text-base font-semibold text-ink-900 dark:text-ink-50">Mese per mese</h3>
            <div className="w-full sm:max-w-xs">
              <Select size="lg" label="Quanti mesi" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
                {[3, 4, 6, 12].map((n) => <option key={n} value={n}>Ultimi {n} mesi</option>)}
              </Select>
            </div>
          </div>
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
      <WorkBalancesTable scope={scope} />
    </>
  );
}

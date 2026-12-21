import type { WorkFeeDocument } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { MUTED } from '../WorkRegisterParts';
import { documentName, money, percentText } from './addebitiFormat';


/**
 * A document's lines (core spec 2026-12-13 §3.3): the fee, the advances it deducts, general expenses, taxable expenses,
 * CPA, VAT, the expenses advanced for the client, the stamp, the total, the withholding and what the client pays. A line
 * worth nothing is left out, but the total and the net always say themselves. A document issued before the lines has
 * one amount, and says so. It is a breakdown for the client, not an invoice: the electronic invoice is the lawyer's
 * invoicing program's (C1).
 */
export function WorkDocumentLines({ doc }: { doc: WorkFeeDocument }) {
  const { lines, rates } = doc;
  // A cancelled document is read as it was issued.
  if (doc.status !== 'draft' && doc.regime === null) {
    return <p className={cn('text-sm', MUTED)}>Emesso prima del prospetto: un solo importo, {money(doc.totalCents)}.</p>;
  }
  const flat = doc.regime === 'flat_rate';
  const rows: Array<{ label: string; cents: number; minus?: boolean; strong?: boolean; always?: boolean }> = [
    { label: 'Compenso', cents: lines.grossFeeCents, always: true },
    ...doc.deductions.map((d) => ({ label: `A dedurre: acconto ${documentName(d.advance)}`, cents: d.cents, minus: true })),
    { label: `Spese generali ${percentText(rates.generalExpensesBp)}`, cents: lines.generalExpensesCents },
    { label: 'Spese imponibili', cents: lines.taxableExpensesCents },
    { label: `CPA ${percentText(rates.cpaBp)}`, cents: lines.cpaCents },
    ...(flat ? [] : [{ label: `IVA ${percentText(rates.vatBp)} su ${money(lines.vatBaseCents)}`, cents: lines.vatCents }]),
    { label: 'Spese anticipate per il cliente (art. 15 d.P.R. 633/1972)', cents: lines.exemptExpensesCents },
    { label: 'Imposta di bollo', cents: lines.stampCents },
    { label: 'Totale documento', cents: lines.totalCents, strong: true, always: true },
    ...(lines.withholdingCents > 0 ? [{ label: `Ritenuta d’acconto ${percentText(rates.withholdingBp)}`, cents: lines.withholdingCents, minus: true }] : []),
    { label: 'Netto a pagare', cents: lines.netCents, strong: true, always: true },
  ];
  return (
    <div className="grid gap-1">
      <table className="w-full max-w-md text-sm">
        <caption className="sr-only">Prospetto di {documentName(doc)}</caption>
        <tbody>
          {rows.filter((row) => row.always || row.cents !== 0).map((row) => (
            <tr key={row.label} className={cn('border-b border-slate-200 dark:border-slate-800', row.strong && 'font-semibold')}>
              <th scope="row" className="py-1 pr-3 text-left font-[inherit]">{row.label}</th>
              <td className="py-1 text-right tabular-nums">{row.minus ? `− ${money(row.cents)}` : money(row.cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={cn('text-xs', MUTED)}>
        {flat ? 'Regime forfettario: operazione senza applicazione dell’IVA (art. 1, co. 58, l. 190/2014), senza ritenuta. ' : ''}
        Prospetto per il cliente: la fattura elettronica la emette il tuo programma di fatturazione.
      </p>
    </div>
  );
}

import { RotateCcw, Pencil, Trash2 } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { cn } from '../../../../lib/utils';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import type { WorkEntry } from '../../../../types/work';
import { memberLabel } from '../useWorkMembers';
import { BADGE, BADGE_TONE } from '../workStyles';
import { MUTED } from '../WorkRegisterParts';
import { billingLabel, duration, euro } from './tempoFormat';

const DOCUMENT_KIND = { proforma: 'Proforma', invoice: 'Parcella' } as const;

/** One entry of time or expense: what, who, when, how much, and where it stands (in words). */
export function WorkEntryRow({ entry, trashed, busy, onEdit, onTrash, onRestore }: {
  entry: WorkEntry;
  trashed: boolean;
  busy: boolean;
  onEdit: () => void;
  onTrash: () => void;
  onRestore: () => void;
}) {
  const isTime = entry.kind === 'time';
  const worth = entry.valueCents === null ? 'Senza tariffa' : euro(entry.valueCents);
  const doc = entry.feeDocument;
  return (
    <li className="flex flex-col gap-1 border-b border-slate-200 px-1 py-2 md:flex-row md:items-center md:justify-between md:gap-4 dark:border-slate-800">
      <div className="grid min-w-0 gap-1">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{entry.description}</span>
        <span className={cn('text-sm tabular-nums', MUTED)}>{formatDateForDisplay(entry.date)}</span>
      </div>
      <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-sm', MUTED)}>
        <span>{isTime ? 'Tempo' : entry.kind === 'fee' ? 'Compenso' : entry.expenseKind === 'taxable' ? 'Spesa imponibile' : 'Spesa anticipata'}</span>
        <span className="tabular-nums">{isTime ? duration(entry.minutes ?? 0) : euro(entry.amountCents ?? 0)}</span>
        {isTime && <span className={cn('tabular-nums', entry.valueCents === null && BADGE_TONE.warn)}>{worth}{entry.rateCents !== null ? ' · tariffa della voce' : ''}</span>}
        {memberLabel(entry.member) && <span>{memberLabel(entry.member)}</span>}
        {entry.proceeding && <span>{entry.proceeding.code}</span>}
        <span className={cn(BADGE, entry.billing === 'billed' ? BADGE_TONE.info : undefined)}>
          {billingLabel(entry)}{doc ? ` · ${DOCUMENT_KIND[doc.kind]} ${doc.number}` : ''}
        </span>
      </div>
      {entry.billing === 'billed' && !trashed && (
        <p className={cn('text-xs', MUTED)}>È su un documento emesso: per cambiarla riapri prima il documento.</p>
      )}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {trashed ? (
          <Button size="lg" variant="secondary" icon={<RotateCcw size={16} aria-hidden />} disabled={busy} onClick={onRestore}>Ripristina</Button>
        ) : (
          <>
            <Button size="lg" variant="secondary" icon={<Pencil size={16} aria-hidden />} disabled={busy} onClick={onEdit} aria-label={`Modifica: ${entry.description}`}>Modifica</Button>
            <Button size="lg" variant="quiet" icon={<Trash2 size={16} aria-hidden />} disabled={busy} onClick={onTrash} aria-label={`Cestina: ${entry.description}`}>Cestina</Button>
          </>
        )}
      </div>
    </li>
  );
}

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { workService } from '../../../../services/workService';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import type { WorkQuote } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { MUTED, PANEL, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { offerUndo } from '../WorkRegisterTrash';
import { memberLabel } from '../useWorkMembers';
import { QUOTE_DOCUMENT_STATUS_LABEL } from '../workLabels';
import { BADGE, BADGE_TONE } from '../workStyles';
import { money } from '../addebiti/addebitiFormat';
import { WorkQuoteForm } from './WorkQuoteForm';

/** One quote of the practice: its number, state, day and amount; «Modifica» and «Cestina» (with «Annulla»). */
function QuoteLine({ quote, onEdit }: { quote: WorkQuote; onEdit: () => void }) {
  const write = useWorkWrite();
  const [trashFrom, setTrashFrom] = useState<HTMLElement | null>(null);
  const trash = async () => {
    const gone = await write.run(() => workService.trashQuote(quote.id, quote.version), 'Non riesco a spostare il preventivo nel cestino. Riprova.');
    // The undo holds the id and the version the server gave back, not this row: the page reads again and the row is gone.
    if (gone) offerUndo({ code: quote.id, version: gone.version }, (t) => workService.restoreQuote(t.code, t.version), 'Preventivo spostato nel cestino');
  };
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 py-2 text-sm first:border-t-0 dark:border-slate-800">
      <span className="min-w-0 flex-1 basis-56">
        <span className="block font-medium text-ink-900 dark:text-ink-50">Preventivo {quote.number}{quote.description ? ` · ${quote.description}` : ''}</span>
        <span className={cn('flex flex-wrap items-center gap-x-2 text-xs', MUTED)}>
          {quote.date && <span>del {formatDateForDisplay(quote.date)}</span>}
          {quote.proceeding && <span>{quote.proceeding.code}</span>}
          {quote.dueOn && <span>entro il {formatDateForDisplay(quote.dueOn)}</span>}
          {quote.responsible && <span>{memberLabel(quote.responsible)}</span>}
        </span>
        {quote.notes && <span className={cn('block break-words text-xs', MUTED)}>{quote.notes}</span>}
      </span>
      <span className={cn(BADGE, quote.status === 'rejected' ? BADGE_TONE.warn : BADGE_TONE.info)}>{QUOTE_DOCUMENT_STATUS_LABEL[quote.status]}</span>
      <span className="font-semibold tabular-nums">{quote.amountCents === null ? 'senza importo' : money(quote.amountCents)}</span>
      <span className="ml-auto flex gap-1">
        <Button size="lg" variant="quiet" onClick={onEdit}>Modifica<span className="sr-only"> il preventivo {quote.number}</span></Button>
        <Button size="lg" variant="quiet" loading={write.busy} onClick={(e) => setTrashFrom(e.currentTarget)}>Cestina<span className="sr-only"> il preventivo {quote.number}</span></Button>
      </span>
      {write.error && <span className="basis-full"><WriteError message={write.error} /></span>}
      <ConfirmDialog
        open={trashFrom !== null}
        variant="danger"
        focusCancel
        title={`Cestinare il preventivo ${quote.number}?`}
        message="La pratica segue l’ultimo preventivo che resta. Subito dopo puoi annullare, e dal cestino puoi ripristinarlo."
        confirmLabel="Cestina"
        origin={trashFrom}
        onCancel={() => setTrashFrom(null)}
        onConfirm={() => {
          setTrashFrom(null);
          void trash();
        }}
      />
    </li>
  );
}

/**
 * The practice's «Preventivi» (T199, the firm's workbook), beside its «Parcelle e incassi» in the tab «Contabilità»: a
 * document of its own, with no lines or entries, only an amount the lawyer writes and a state. The practice's quote
 * state and amount (its head, «Quadro») follow the latest quote, which the server does after every write here.
 */
export function WorkQuotesSection({ practice }: { practice: string }) {
  const [form, setForm] = useState<{ quote?: WorkQuote } | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const quotes = useWorkRead(() => workService.quotes({ practice }), `quotes-${practice}`);
  const trashed = useWorkRead(() => (showTrash ? workService.quotes({ practice, trashed: true }) : Promise.resolve(null)), showTrash ? `quotes-trash-${practice}` : 'quotes-trash-off');
  const restore = useWorkWrite();
  const rows = quotes.data?.quotes ?? [];
  // The form reads the row of the list, so the version it sends is the last read.
  const editing = form?.quote ? (rows.find((q) => q.id === form.quote?.id) ?? form.quote) : undefined;
  return (
    <section aria-labelledby="work-preventivi" className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="work-preventivi" tabIndex={-1} data-focus-fallback className="text-base font-semibold text-ink-900 dark:text-ink-50">Preventivi</h3>
        <Button size="lg" variant="secondary" icon={<Plus size={16} aria-hidden />} aria-expanded={form !== null && !form.quote} onClick={() => setForm({})}>Nuovo preventivo</Button>
      </div>
      {form && <WorkQuoteForm key={editing?.id ?? 'new'} practice={practice} quote={editing} onClose={() => setForm(null)} />}
      {quotes.failed && !quotes.data && <ReadError what="i preventivi" onRetry={quotes.retry} />}
      {!quotes.data && !quotes.failed && <ReadSkeleton rows={2} />}
      {quotes.data && rows.length === 0 && <p className={cn('text-sm', MUTED)}>Nessun preventivo. «Nuovo preventivo» ne registra uno: la pratica segue l’ultimo.</p>}
      {rows.length > 0 && <ul aria-label="Preventivi della pratica">{rows.map((quote) => <QuoteLine key={quote.id} quote={quote} onEdit={() => setForm({ quote })} />)}</ul>}
      <div>
        <Button size="lg" variant="quiet" aria-expanded={showTrash} onClick={() => setShowTrash(!showTrash)}>{showTrash ? 'Nascondi il cestino dei preventivi' : 'Mostra il cestino dei preventivi'}</Button>
      </div>
      {showTrash && trashed.failed && !trashed.data && <ReadError what="il cestino dei preventivi" onRetry={trashed.retry} />}
      {showTrash && !trashed.data && !trashed.failed && <ReadSkeleton rows={1} />}
      {showTrash && trashed.data && (
        <ul aria-label="Preventivi nel cestino" className={PANEL}>
          {trashed.data.quotes.length === 0 && <li className={cn('text-sm', MUTED)}>Il cestino è vuoto.</li>}
          {trashed.data.quotes.map((quote) => (
            <li key={quote.id} className="flex flex-wrap items-center gap-x-3 border-t border-slate-200 py-1 text-sm first:border-t-0 dark:border-slate-800">
              <span>Preventivo {quote.number}</span>
              <span className="tabular-nums">{quote.amountCents === null ? 'senza importo' : money(quote.amountCents)}</span>
              <Button size="lg" variant="quiet" className="ml-auto" disabled={restore.busy} onClick={() => restore.run(() => workService.restoreQuote(quote.id, quote.version), 'Non riesco a ripristinare il preventivo.')}>
                Ripristina<span className="sr-only"> {quote.number}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      <WriteError message={restore.error} />
    </section>
  );
}

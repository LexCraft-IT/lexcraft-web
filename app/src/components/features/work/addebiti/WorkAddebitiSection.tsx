import { useState } from 'react';
import { workService } from '../../../../services/workService';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { MUTED, PANEL, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { useWorkRead } from '../WorkRegisterRead';
import { money } from './addebitiFormat';
import { useAddebitiWrite } from './useAddebitiWrite';
import { useMorePages } from './useMorePages';
import { WorkCollectionForm } from './WorkCollectionForm';
import { CollectionLine } from './WorkCollectionLine';
import { WorkFeeDocumentCard } from './WorkFeeDocumentCard';
import { WorkAdvanceForm } from './WorkAdvanceForm';

/**
 * The practice's «Parcelle e incassi»: the proforma and the invoices (draft, «Prendi le voci», emit, reopen), and the
 * collections, advances included. Mounted by `WorkContabilitaSection` (the tab «Contabilità», T169), which shows the
 * practice's figures and rate above it.
 * `practice` is the practice's code. Amounts are cents on the wire and euros here.
 */
export function WorkAddebitiSection({ practice }: { practice: string }) {
  const accounts = useWorkRead(() => workService.practiceAccounts(practice), `accounts-${practice}`);
  const documents = useWorkRead(() => workService.feeDocuments({ practice }), `fees-${practice}`);
  const collections = useWorkRead(() => workService.collections({ practice }), `collections-${practice}`);
  const [advance, setAdvance] = useState(false);
  /** A fondo spese for the costs advanced in the client's name (art. 15): money in, not a fee, billed with nothing. */
  const [fund, setFund] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  /** The list leaves out the cancelled documents (T199): they are read when asked for, and reopened from here. */
  const [showCancelled, setShowCancelled] = useState(false);
  /** The advance being corrected, by its id: the form reads the row of the list, so its version is the last read. */
  const [editing, setEditing] = useState<string | null>(null);
  const trashed = useWorkRead(() => (showTrash ? workService.feeDocuments({ practice, trashed: true }) : Promise.resolve(null)), showTrash ? `fees-trash-${practice}` : 'fees-trash-off');
  const cancelled = useWorkRead(() => (showCancelled ? workService.feeDocuments({ practice, state: 'cancelled' }) : Promise.resolve(null)), showCancelled ? `fees-cancelled-${practice}` : 'fees-cancelled-off');
  const make = useAddebitiWrite();
  const moreDocuments = useMorePages(
    documents.data,
    (page) => ({ rows: page.documents, next: page.nextCursor }),
    async (cursor) => { const page = await workService.feeDocuments({ practice, cursor }); return { rows: page.documents, next: page.nextCursor }; },
  );
  const moreCollections = useMorePages(
    collections.data,
    (page) => ({ rows: page.collections, next: page.nextCursor }),
    async (cursor) => { const page = await workService.collections({ practice, cursor }); return { rows: page.collections, next: page.nextCursor }; },
  );
  const edited = moreCollections.rows.find((c) => c.id === editing) ?? null;
  const data = accounts.data;
  // Each kind adds to its own draft: entries asked for a proforma never go into an invoice left in draft.
  const draftOf = (kind: 'proforma' | 'invoice') => data?.drafts.find((d) => d.kind === kind) ?? null;

  const prepare = (kind: 'proforma' | 'invoice') =>
    make.run(async () => {
      // With a draft that takes entries, the page adds to it; with none it makes one with every entry to bill.
      const draft = draftOf(kind);
      if (draft) {
        const live = await workService.feeDocument(draft.id);
        return workService.takeEntries(live.id, live.version);
      }
      return workService.createFeeDocument({ practice, kind, take: true });
    }, 'Non riesco a preparare il documento. Riprova.');

  return (
    <section aria-labelledby="work-addebiti" className="grid gap-4">
      <h3 id="work-addebiti" tabIndex={-1} data-focus-fallback className="text-base font-semibold text-ink-900 dark:text-ink-50">Parcelle e incassi</h3>

      <div className="flex flex-wrap gap-2">
        <Button size="lg" loading={make.busy} onClick={() => prepare('proforma')}>{draftOf('proforma') ? 'Prendi le voci nel proforma in bozza' : 'Prepara il proforma dalle voci'}</Button>
        <Button size="lg" variant="secondary" disabled={make.busy} onClick={() => prepare('invoice')}>{draftOf('invoice') ? 'Prendi le voci nella parcella in bozza' : 'Prepara la parcella dalle voci'}</Button>
        <Button size="lg" variant="secondary" onClick={() => setAdvance(!advance)} aria-expanded={advance}>Registra un acconto</Button>
        <Button size="lg" variant="quiet" onClick={() => setFund(!fund)} aria-expanded={fund}>Registra un fondo spese</Button>
      </div>
      <WriteError message={make.error} />
      {advance && <div className={PANEL}><WorkAdvanceForm practice={practice} onClose={() => setAdvance(false)} /></div>}
      {fund && <div className={PANEL}><WorkCollectionForm practice={practice} onClose={() => setFund(false)} /></div>}

      <section aria-labelledby="work-addebiti-docs" className="grid">
        <h4 id="work-addebiti-docs" className="border-b border-slate-300 py-2 text-sm font-semibold dark:border-slate-700">Proforma e parcelle</h4>
        {documents.failed && <ReadError what="i documenti" onRetry={documents.retry} />}
        {!documents.data && !documents.failed && <ReadSkeleton rows={2} />}
        {documents.data && documents.data.documents.length === 0 && <p className={cn('py-2 text-sm', MUTED)}>Nessun documento. «Prepara il proforma» raccoglie le voci da fatturare.</p>}
        {documents.data && documents.data.documents.length > 0 && (
          <ul aria-label="Documenti della pratica">
            {moreDocuments.rows.map((doc) => <WorkFeeDocumentCard key={doc.id} doc={doc} defaultOpen={doc.state === 'draft'} />)}
          </ul>
        )}
        {moreDocuments.next && <div className="py-2"><Button size="lg" variant="secondary" loading={moreDocuments.loading} onClick={() => void moreDocuments.loadMore()}>{moreDocuments.failed ? 'Riprova a caricare altri documenti' : 'Mostra altri documenti'}</Button></div>}
        {moreDocuments.failed && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">Non riesco a leggere gli altri documenti. Riprova.</p>}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" variant="quiet" aria-expanded={showCancelled} onClick={() => setShowCancelled(!showCancelled)}>{showCancelled ? 'Nascondi gli annullati' : 'Mostra gli annullati'}</Button>
          <Button size="lg" variant="quiet" aria-expanded={showTrash} onClick={() => setShowTrash(!showTrash)}>{showTrash ? 'Nascondi il cestino' : 'Mostra il cestino'}</Button>
        </div>
        {showCancelled && cancelled.failed && !cancelled.data && <ReadError what="i documenti annullati" onRetry={cancelled.retry} />}
        {showCancelled && !cancelled.data && !cancelled.failed && <ReadSkeleton rows={1} />}
        {showCancelled && cancelled.data && (
          <ul aria-label="Documenti annullati">
            {cancelled.data.documents.length === 0 && <li className={cn('py-2 text-sm', MUTED)}>Nessun documento annullato.</li>}
            {cancelled.data.documents.map((doc) => <WorkFeeDocumentCard key={doc.id} doc={doc} />)}
          </ul>
        )}
        {showTrash && trashed.failed && !trashed.data && <ReadError what="il cestino" onRetry={trashed.retry} />}
        {showTrash && !trashed.data && !trashed.failed && <ReadSkeleton rows={1} />}
        {showTrash && trashed.data && (
          <ul aria-label="Documenti nel cestino">
            {trashed.data.documents.length === 0 && <li className={cn('py-2 text-sm', MUTED)}>Il cestino è vuoto.</li>}
            {trashed.data.documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center gap-x-3 border-t border-slate-200 py-1 text-sm dark:border-slate-800">
                <span>{doc.kind === 'proforma' ? 'Proforma' : 'Parcella'} {doc.number}</span>
                <span className="tabular-nums">{money(doc.totalCents)}</span>
                <Button size="lg" variant="quiet" className="ml-auto" disabled={make.busy} onClick={() => make.run(() => workService.restoreFeeDocument(doc.id, doc.version), 'Non riesco a ripristinare il documento.')}>
                  Ripristina<span className="sr-only"> {doc.number}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="work-addebiti-coll" className="grid">
        <h4 id="work-addebiti-coll" className="border-b border-slate-300 py-2 text-sm font-semibold dark:border-slate-700">
          Incassi <span className={cn('font-normal', MUTED)}>{collections.data ? `in tutto ${money(collections.data.totalCents)}` : ''}</span>
        </h4>
        {collections.failed && <ReadError what="gli incassi" onRetry={collections.retry} />}
        {!collections.data && !collections.failed && <ReadSkeleton rows={2} />}
        {collections.data && collections.data.collections.length === 0 && <p className={cn('py-2 text-sm', MUTED)}>Nessun incasso registrato.</p>}
        {collections.data && collections.data.collections.length > 0 && (
          <ul aria-label="Incassi della pratica">
            {moreCollections.rows.map((c) => (c.feeDocument ? (
              <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 border-t border-slate-200 py-1.5 text-sm first:border-t-0 dark:border-slate-800">
                <span className={MUTED}>{formatDateForDisplay(c.date)}</span>
                <span className="font-medium tabular-nums">{money(c.amountCents)}</span>
                <span className={MUTED}>su {c.feeDocument.kind === 'proforma' ? 'proforma' : 'parcella'} {c.feeDocument.number}</span>
                {c.note && <span className="min-w-0 break-words">{c.note}</span>}
              </li>
            ) : (
              // An advance has no document's card to be corrected on: here.
              <CollectionLine key={c.id} collection={c} onEdit={() => setEditing(c.id)} />
            )))}
          </ul>
        )}
        {edited && <div className={cn('mt-2', PANEL)}><WorkCollectionForm key={edited.id} collection={edited} onClose={() => setEditing(null)} /></div>}
        {moreCollections.next && <div className="py-2"><Button size="lg" variant="secondary" loading={moreCollections.loading} onClick={() => void moreCollections.loadMore()}>{moreCollections.failed ? 'Riprova a caricare altri incassi' : 'Mostra altri incassi'}</Button></div>}
        {moreCollections.failed && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">Non riesco a leggere gli altri incassi. Riprova.</p>}
      </section>
    </section>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { workService } from '../../../../services/workService';
import type { FeeDocumentState, WorkCollection, WorkFeeDocument, WorkScope } from '../../../../types/work';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { Select } from '../../../ui/Select';
import { PracticeLink } from '../PracticeLink';
import { usePracticeNames } from '../usePracticeNames';
import { MUTED, ReadError, ReadSkeleton } from '../WorkRegisterParts';
import { useWorkRead } from '../WorkRegisterRead';
import { WORK_PATH } from '../workLabels';
import { BADGE, BADGE_TONE } from '../workStyles';
import { documentName, money, STATE_LABEL } from '../addebiti/addebitiFormat';
import { useMorePages } from '../addebiti/useMorePages';

const STATES = Object.keys(STATE_LABEL) as FeeDocumentState[];
/** The filter's words: a state of one document is «Annullata», the choice of the ones that are is «Annullati». The list hides them unless asked. */
const FILTER_LABEL: Record<FeeDocumentState, string> = { ...STATE_LABEL, cancelled: 'Annullati' };

/**
 * «Contabilità › Parcelle e incassi» (T169): every proforma and parcella of the scope, filtered by state, then every
 * collection. A document is changed on its practice («Apri nella pratica»), where its card is: here it is read.
 */
export function WorkDocumentsPanel({ scope }: { scope: WorkScope }) {
  const [state, setState] = useState<FeeDocumentState | ''>('');
  const documents = useWorkRead(() => workService.feeDocuments({ scope, ...(state ? { state } : {}) }), `fees-all-${scope}-${state}`);
  const collections = useWorkRead(() => workService.collections({ scope }), `collections-all-${scope}`);
  const moreDocuments = useMorePages(
    documents.data,
    (page) => ({ rows: page.documents, next: page.nextCursor }),
    async (cursor) => { const page = await workService.feeDocuments({ scope, cursor, ...(state ? { state } : {}) }); return { rows: page.documents, next: page.nextCursor }; },
  );
  const moreCollections = useMorePages(
    collections.data,
    (page) => ({ rows: page.collections, next: page.nextCursor }),
    async (cursor) => { const page = await workService.collections({ scope, cursor }); return { rows: page.collections, next: page.nextCursor }; },
  );
  return (
    <>
      <section aria-labelledby="contabilita-docs" className="grid gap-2">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 id="contabilita-docs" className="text-base font-semibold text-ink-900 dark:text-ink-50">Proforma e parcelle</h3>
          <div className="w-full sm:max-w-xs">
            <Select size="lg" label="Stato" value={state} onChange={(e) => setState(e.target.value as FeeDocumentState | '')}>
              <option value="">Tutti</option>
              {STATES.map((s) => <option key={s} value={s}>{FILTER_LABEL[s]}</option>)}
            </Select>
          </div>
        </div>
        {documents.failed && <ReadError what="i documenti" onRetry={documents.retry} />}
        {!documents.data && !documents.failed && <ReadSkeleton rows={3} />}
        {documents.data && moreDocuments.rows.length === 0 && (
          <p className={cn('text-sm', MUTED)}>{state ? `Nessun documento nello stato «${FILTER_LABEL[state]}».` : 'Nessun documento: si preparano dalla pratica o da «Da fatturare».'}</p>
        )}
        {moreDocuments.rows.length > 0 && <ul aria-label="Proforma e parcelle">{moreDocuments.rows.map((doc) => <DocumentRow key={doc.id} doc={doc} />)}</ul>}
        {moreDocuments.next && <div><Button size="lg" variant="secondary" loading={moreDocuments.loading} onClick={() => void moreDocuments.loadMore()}>{moreDocuments.failed ? 'Riprova a caricare altri documenti' : 'Mostra altri documenti'}</Button></div>}
      </section>
      <section aria-labelledby="contabilita-coll" className="grid gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <h3 id="contabilita-coll" className="text-base font-semibold text-ink-900 dark:text-ink-50">
          Incassi <span className={cn('text-sm font-normal', MUTED)}>{collections.data ? `in tutto ${money(collections.data.totalCents)}` : ''}</span>
        </h3>
        {collections.failed && <ReadError what="gli incassi" onRetry={collections.retry} />}
        {!collections.data && !collections.failed && <ReadSkeleton rows={2} />}
        {collections.data && moreCollections.rows.length === 0 && <p className={cn('text-sm', MUTED)}>Nessun incasso registrato.</p>}
        {moreCollections.rows.length > 0 && <ul aria-label="Incassi">{moreCollections.rows.map((c) => <CollectionRow key={c.id} collection={c} />)}</ul>}
        {moreCollections.next && <div><Button size="lg" variant="secondary" loading={moreCollections.loading} onClick={() => void moreCollections.loadMore()}>{moreCollections.failed ? 'Riprova a caricare altri incassi' : 'Mostra altri incassi'}</Button></div>}
      </section>
    </>
  );
}

/** Where a practice's accounts are: its dossier's page, on the tab «Contabilità». */
function useAccountsLink(code: string): string | null {
  const { identity } = usePracticeNames();
  const { dossierId } = identity(code);
  return dossierId ? WORK_PATH.practiceInDossier(dossierId, 'contabilita') : null;
}

function DocumentRow({ doc }: { doc: WorkFeeDocument }) {
  const link = useAccountsLink(doc.practice.code);
  const tone = doc.state === 'draft' ? BADGE_TONE.warn : doc.state === 'issued' || doc.state === 'part_collected' ? undefined : BADGE_TONE.info;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 py-2 first:border-t-0 dark:border-slate-800">
      <span className="min-w-0 flex-1 basis-56">
        <span className="block text-sm font-medium text-ink-900 dark:text-ink-50">
          {documentName(doc)}{doc.invoiceNumber ? ` · n. ${doc.invoiceNumber}` : ''}
        </span>
        <span className={cn('flex flex-wrap items-center gap-x-2 text-xs', MUTED)}>
          <PracticeLink code={doc.practice.code} className="inline-flex min-h-11 items-center" />
          {doc.recipient && <span>a {doc.recipient.name}</span>}
          {doc.issuedOn && <span>emesso il {formatDateForDisplay(doc.issuedOn)}</span>}
          {doc.dueOn && <span>entro il {formatDateForDisplay(doc.dueOn)}</span>}
        </span>
      </span>
      <span className={cn(BADGE, tone)}>{STATE_LABEL[doc.state]}</span>
      <span className="font-semibold tabular-nums">{money(doc.totalCents)}</span>
      {doc.outstandingCents > 0 && <span className="text-sm tabular-nums">da incassare {money(doc.outstandingCents)}</span>}
      {link && <Link to={link} className="inline-flex min-h-11 items-center text-sm font-medium text-ink-700 underline-offset-2 hover:underline dark:text-ink-200">Apri nella pratica<span className="sr-only"> {doc.practice.code}</span></Link>}
    </li>
  );
}

function CollectionRow({ collection: c }: { collection: WorkCollection }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 py-1.5 text-sm first:border-t-0 dark:border-slate-800">
      <span className={cn('tabular-nums', MUTED)}>{formatDateForDisplay(c.date)}</span>
      <span className="font-medium tabular-nums">{money(c.amountCents)}</span>
      <span className={MUTED}>{c.feeDocument ? `su ${documentName(c.feeDocument)}` : 'acconto'}</span>
      <PracticeLink code={c.practice.code} className="inline-flex min-h-11 items-center" />
      {c.note && <span className="min-w-0 break-words">{c.note}</span>}
    </li>
  );
}

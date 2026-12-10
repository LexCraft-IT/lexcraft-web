import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { workService } from '../../../../services/workService';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import type { SubjectRef, WorkCollection, WorkEntry, WorkFeeDocument, WorkFeeDocumentDetail } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { changedFields } from '../changedFields';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { FormButtons, MUTED, PANEL, ReadError, ReadSkeleton, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkRead } from '../WorkRegisterRead';
import { offerUndo } from '../WorkRegisterTrash';
import { BADGE, BADGE_TONE } from '../workStyles';
import { documentName, eurosText, hoursText, MISSING_LABEL, money, parseEuros, STATE_LABEL, todayIso } from './addebitiFormat';
import { useAddebitiWrite } from './useAddebitiWrite';
import { WorkCollectionForm } from './WorkCollectionForm';
import { WorkRecipientField } from './WorkRecipientField';

function EntryLine({ entry }: { entry: WorkEntry }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 border-t border-slate-200 py-1.5 text-sm first:border-t-0 dark:border-slate-800">
      <span className={MUTED}>{formatDateForDisplay(entry.date)}</span>
      <span className="min-w-0 flex-1 basis-40 break-words">{entry.description}</span>
      <span className={MUTED}>{entry.kind === 'time' ? hoursText(entry.minutes ?? 0) : 'Spesa'}</span>
      <span className="tabular-nums">{entry.valueCents === null ? 'senza tariffa' : money(entry.valueCents)}</span>
    </li>
  );
}

function CollectionLine({ collection, onEdit }: { collection: WorkCollection; onEdit: () => void }) {
  const { busy, error, run } = useAddebitiWrite();
  const [trashFrom, setTrashFrom] = useState<HTMLElement | null>(null);
  const trash = async () => {
    const gone = await run(() => workService.trashCollection(collection.id, collection.version), 'Non riesco a togliere l’incasso.');
    // The undo holds the id and the version the server gave back, not this row: the page reads again and the row is gone.
    if (gone) offerUndo({ code: gone.id, version: gone.version }, (t) => workService.restoreCollection(t.code, t.version), 'Incasso tolto');
  };
  return (
    <li className="flex flex-wrap items-center gap-x-3 border-t border-slate-200 py-1 text-sm first:border-t-0 dark:border-slate-800">
      <span className={MUTED}>{formatDateForDisplay(collection.date)}</span>
      <span className="font-medium tabular-nums">{money(collection.amountCents)}</span>
      {collection.note && <span className={cn('min-w-0 flex-1 break-words', MUTED)}>{collection.note}</span>}
      <span className="ml-auto flex gap-1">
        <Button size="lg" variant="quiet" onClick={onEdit}>Correggi<span className="sr-only"> l’incasso del {formatDateForDisplay(collection.date)}</span></Button>
        <Button size="lg" variant="quiet" loading={busy} onClick={(e) => setTrashFrom(e.currentTarget)}>
          Togli<span className="sr-only"> l’incasso del {formatDateForDisplay(collection.date)}</span>
        </Button>
      </span>
      {error && <WriteError message={error} />}
      <ConfirmDialog
        open={trashFrom !== null}
        variant="danger"
        focusCancel
        title="Togliere questo incasso?"
        message={`L’incasso di ${money(collection.amountCents)} del ${formatDateForDisplay(collection.date)} sparisce dal documento e dai conti. Subito dopo puoi annullare.`}
        confirmLabel="Togli"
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

/** The fields a document takes: all of them on a draft, the notes (and an invoice's number and day) once issued. */
function EditForm({ doc, onClose }: { doc: WorkFeeDocumentDetail; onClose: () => void }) {
  const draft = doc.status === 'draft';
  // As the form opened on it: what is sent is what differs from this, with the version read last (`doc`).
  const [opened] = useState(doc);
  const [recipient, setRecipient] = useState<SubjectRef | null>(doc.recipient);
  const [reason, setReason] = useState(doc.reason ?? '');
  const [follow, setFollow] = useState(!doc.amountSet);
  const [amount, setAmount] = useState(doc.amountSet ? eurosText(doc.amountCents) : '');
  const [number, setNumber] = useState(doc.invoiceNumber ?? '');
  const [day, setDay] = useState(doc.invoicedOn ?? '');
  const [notes, setNotes] = useState(doc.notes ?? '');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [pair, setPair] = useState<string | null>(null);
  /** An amount the lawyer wrote is about to be dropped for «segue le voci»: said once, confirmed by saving again. */
  const [dropping, setDropping] = useState(false);
  const { busy, error, run } = useAddebitiWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPair(null);
    if (doc.kind === 'invoice' && (number.trim() !== '') !== (day !== '')) {
      setPair('Il numero e la data della parcella vanno insieme: scrivili tutti e due, oppure lasciali vuoti.');
      return;
    }
    if (draft && follow && amount.trim() !== '' && !dropping) {
      setDropping(true);
      return;
    }
    let cents: number | null = null;
    if (draft && !follow) {
      cents = parseEuros(amount);
      if (cents === null) {
        setInvalid('Scrivi l’importo in euro, per esempio 1.250,00, oppure lascia che segua le voci.');
        return;
      }
    }
    setInvalid(null);
    const invoiceFields = doc.kind === 'invoice' ? { invoiceNumber: number.trim() || null, invoicedOn: day || null } : {};
    const invoiceBefore = doc.kind === 'invoice' ? { invoiceNumber: opened.invoiceNumber, invoicedOn: opened.invoicedOn } : {};
    const changed = draft
      ? changedFields(
        { recipientSubjectId: opened.recipient?.id ?? null, reason: opened.reason, amountCents: opened.amountSet ? opened.amountCents : null, notes: opened.notes, ...invoiceBefore },
        { recipientSubjectId: recipient?.id ?? null, reason: reason.trim() || null, amountCents: cents, notes: notes.trim() || null, ...invoiceFields },
      )
      : changedFields({ notes: opened.notes, ...invoiceBefore }, { notes: notes.trim() || null, ...invoiceFields });
    // The number and the day of an invoice go together: one changed takes the other with it.
    const input = { ...changed, ...('invoiceNumber' in changed || 'invoicedOn' in changed ? invoiceFields : {}), version: doc.version };
    const written = await run(() => workService.updateFeeDocument(doc.id, input), 'Non riesco a salvare il documento. Riprova.');
    if (written) onClose();
  };
  return (
    <form onSubmit={submit} className={cn('grid gap-3', PANEL)} aria-label={`Modifica ${documentName(doc)}`}>
      {draft && (
        <>
          <WorkRecipientField value={recipient} onChange={setRecipient} />
          <WorkInput label="Causale" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">Importo</legend>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={follow} onChange={(e) => { setFollow(e.target.checked); setDropping(false); }} /> L’importo segue le voci ({money(doc.entriesCents)})
            </label>
            {dropping && <p role="alert" className="text-sm font-medium text-amber-800 dark:text-amber-300">L’importo che hai scritto ({amount.trim()} €) viene scartato: il documento seguirà le voci ({money(doc.entriesCents)}). Per confermare, salva ancora.</p>}
            {!follow && <WorkInput label="Importo in euro" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setDropping(false); }} error={invalid ?? undefined} helperText="Un importo a corpo o scontato, scritto da te." />}
          </fieldset>
        </>
      )}
      {doc.kind === 'invoice' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <WorkInput label="Numero della parcella" maxLength={50} value={number} onChange={(e) => setNumber(e.target.value)} helperText="Come l’ha dato il tuo programma di fatturazione: LexCraft non numera." />
          <WorkInput type="date" label="Data della parcella" value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
      )}
      <WorkInput label="Note" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <WriteError message={pair ?? error} />
      <FormButtons busy={busy} saveLabel={dropping ? 'Scarta l’importo e salva' : 'Salva'} onCancel={onClose} />
    </form>
  );
}

/** «Emetti»: the day, and when something is missing, the list of what, by name; nothing is written then. */
function IssueForm({ doc, onClose }: { doc: WorkFeeDocumentDetail; onClose: () => void }) {
  const [day, setDay] = useState(todayIso());
  const { busy, error, missing, run } = useAddebitiWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const issued = await run(() => workService.issueFeeDocument(doc.id, { version: doc.version, issuedOn: day }), 'Non riesco a emettere il documento. Riprova.');
    if (issued) onClose();
  };
  return (
    <form onSubmit={submit} className={cn('grid gap-3', PANEL)} aria-label={`Emetti ${documentName(doc)}`}>
      <p className={cn('text-sm', MUTED)}>Emesso, il documento non si modifica più (salvo le note): l’importo e le tariffe restano quelli di oggi. Puoi riaprirlo finché non c’è un incasso.</p>
      <WorkInput type="date" label="Giorno di emissione" required value={day} onChange={(e) => setDay(e.target.value)} />
      {missing.length > 0 && (
        <div role="alert" className="border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          <p className="font-medium">Per emettere manca ancora:</p>
          <ul className="list-disc pl-5">{missing.map((m) => <li key={m}>{MISSING_LABEL[m]}</li>)}</ul>
          <p>Non è stato scritto nulla. Completa il documento con «Modifica».</p>
        </div>
      )}
      <WriteError message={missing.length > 0 ? null : error} />
      <FormButtons busy={busy} saveLabel="Emetti" onCancel={onClose} />
    </form>
  );
}

type Mode = 'edit' | 'issue' | 'collect' | null;

function Detail({ doc }: { doc: WorkFeeDocumentDetail }) {
  const [mode, setMode] = useState<Mode>(null);
  const [editing, setEditing] = useState<WorkCollection | null>(null);
  const [trashFrom, setTrashFrom] = useState<HTMLElement | null>(null);
  const { busy, error, run } = useAddebitiWrite();
  const draft = doc.status === 'draft';
  const ownEntries = !doc.proforma;
  const canInvoice = doc.kind === 'proforma' && !draft && doc.invoice === null;
  const canCollect = !draft && doc.state !== 'invoiced';
  return (
    <div className="grid gap-3 pt-2">
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {doc.recipient && <div><dt className={MUTED}>Destinatario</dt><dd>{doc.recipient.name}</dd></div>}
        <div><dt className={MUTED}>Causale</dt><dd className="break-words">{doc.reason ?? 'non indicata'}</dd></div>
        {doc.issuedOn && <div><dt className={MUTED}>Emesso il</dt><dd>{formatDateForDisplay(doc.issuedOn)}</dd></div>}
        {doc.kind === 'invoice' && <div><dt className={MUTED}>Numero e data della parcella</dt><dd>{doc.invoiceNumber ? `${doc.invoiceNumber}${doc.invoicedOn ? ` del ${formatDateForDisplay(doc.invoicedOn)}` : ''}` : 'non indicati'}</dd></div>}
        {doc.proforma && <div><dt className={MUTED}>Segue il proforma</dt><dd>{doc.proforma.number}</dd></div>}
        {doc.invoice && <div><dt className={MUTED}>Seguito dalla parcella</dt><dd>{doc.invoice.number} ({STATE_LABEL[doc.invoice.state]})</dd></div>}
        {!draft && <div><dt className={MUTED}>Incassato</dt><dd>{money(doc.collectedCents)}{doc.collectedOn ? `, l’ultimo il ${formatDateForDisplay(doc.collectedOn)}` : ''}</dd></div>}
        {!draft && doc.state !== 'invoiced' && <div><dt className={MUTED}>Da incassare</dt><dd>{money(doc.outstandingCents)}</dd></div>}
        {!draft && doc.collectedCents > doc.amountCents && <div><dt className={MUTED}>Incassato in più</dt><dd className="font-medium text-amber-800 dark:text-amber-300">{money(doc.collectedCents - doc.amountCents)}</dd></div>}
        {doc.notes && <div className="sm:col-span-2"><dt className={MUTED}>Note</dt><dd className="break-words">{doc.notes}</dd></div>}
      </dl>
      {draft && doc.missing.length > 0 && (
        <p className={cn(BADGE, BADGE_TONE.warn, 'text-sm')}>Per emetterlo manca: {doc.missing.map((m) => MISSING_LABEL[m]).join(', ')}.</p>
      )}
      {!draft && doc.amountSet === true && doc.entriesCents !== doc.amountCents && (
        <p role="note" className={cn(BADGE, BADGE_TONE.warn, 'text-sm')}>Attenzione: le voci valgono {money(doc.entriesCents)}, ma l’importo del documento è {money(doc.amountCents)}.</p>
      )}

      <section aria-label={`Voci di ${documentName(doc)}`}>
        <h4 className="text-sm font-semibold">
          Voci coperte <span className={cn('font-normal', MUTED)}>{doc.entriesCount} · {hoursText(doc.entriesMinutes)} · {money(doc.entriesCents)}</span>
        </h4>
        {doc.entries.length === 0
          ? <p className={cn('text-sm', MUTED)}>{ownEntries ? 'Nessuna voce. «Prendi le voci» aggiunge quelle da fatturare della pratica.' : 'Questa parcella copre le voci del suo proforma.'}</p>
          : <ul>{doc.entries.map((entry) => <EntryLine key={entry.id} entry={entry} />)}</ul>}
      </section>

      <section aria-label={`Incassi di ${documentName(doc)}`}>
        <h4 className="text-sm font-semibold">Incassi</h4>
        {doc.collections.length === 0
          ? <p className={cn('text-sm', MUTED)}>{draft ? 'Si registrano dopo l’emissione.' : 'Nessun incasso.'}</p>
          : <ul>{doc.collections.map((c) => <CollectionLine key={c.id} collection={c} onEdit={() => { setEditing(c); setMode(null); }} />)}</ul>}
        {editing && <div className={cn('mt-2', PANEL)}><WorkCollectionForm key={editing.id} collection={doc.collections.find((c) => c.id === editing.id) ?? editing} onClose={() => setEditing(null)} /></div>}
      </section>

      {mode === 'edit' && <EditForm doc={doc} onClose={() => setMode(null)} />}
      {mode === 'issue' && <IssueForm doc={doc} onClose={() => setMode(null)} />}
      {mode === 'collect' && <div className={PANEL}><WorkCollectionForm feeDocumentId={doc.id} suggestedCents={doc.outstandingCents} onClose={() => setMode(null)} /></div>}

      <WriteError message={error} />
      {mode === null && !editing && (
        <div className="flex flex-wrap gap-2">
          <Button size="lg" variant="secondary" onClick={() => setMode('edit')}>Modifica</Button>
          {draft && ownEntries && (
            <Button size="lg" variant="secondary" loading={busy} onClick={() => run(() => workService.takeEntries(doc.id, doc.version), 'Non riesco a prendere le voci. Riprova.')}>Prendi le voci</Button>
          )}
          {draft && <Button size="lg" onClick={() => setMode('issue')}>Emetti</Button>}
          {!draft && <Button size="lg" variant="secondary" loading={busy} onClick={() => run(() => workService.reopenFeeDocument(doc.id, doc.version), 'Non riesco a riaprire il documento.')}>Riapri</Button>}
          {canCollect && <Button size="lg" onClick={() => setMode('collect')}>Registra l’incasso</Button>}
          {canInvoice && (
            <Button size="lg" variant="secondary" loading={busy} onClick={() => run(() => workService.createFeeDocument({ practice: doc.practice.code, kind: 'invoice', proformaId: doc.id }), 'Non riesco a registrare la parcella.')}>
              Registra la parcella
            </Button>
          )}
          {draft && <Button size="lg" variant="quiet" onClick={(e) => setTrashFrom(e.currentTarget)}>Cestina</Button>}
        </div>
      )}
      <ConfirmDialog
        open={trashFrom !== null}
        variant="danger"
        focusCancel
        title={`Cestinare ${documentName(doc)}?`}
        message="Le sue voci tornano da fatturare. Dal cestino della pratica puoi ripristinare la bozza."
        confirmLabel="Cestina"
        origin={trashFrom}
        onCancel={() => setTrashFrom(null)}
        onConfirm={() => {
          setTrashFrom(null);
          void run(() => workService.trashFeeDocument(doc.id, doc.version), 'Non riesco a cestinare il documento.');
        }}
      />
    </div>
  );
}

/** A document of the practice: its state, its amount, and, opened, everything about it and what can be done. */
export function WorkFeeDocumentCard({ doc, defaultOpen = false }: { doc: WorkFeeDocument; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const detail = useWorkRead(() => (open ? workService.feeDocument(doc.id) : Promise.resolve(null)), open ? `fee-${doc.id}` : 'fee-closed');
  const shown = detail.data;
  return (
    <li className="border-t border-slate-200 py-2 first:border-t-0 dark:border-slate-800">
      <Button
        size="lg"
        variant="quiet"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="h-auto min-h-11 w-full justify-start gap-2 px-1 py-1 text-left"
      >
        {open ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
          <span className="font-medium">{documentName(doc)}</span>
          <span className={cn(BADGE, doc.state === 'draft' ? BADGE_TONE.warn : BADGE_TONE.info)}>{STATE_LABEL[doc.state]}</span>
          <span className={cn('min-w-0 truncate text-xs font-normal', MUTED)}>{doc.recipient?.name ?? 'senza destinatario'}</span>
        </span>
        <span className="tabular-nums">{money(doc.amountCents)}</span>
      </Button>
      {open && (
        <div className="pl-6">
          {detail.failed && <ReadError what="il documento" onRetry={detail.retry} />}
          {!shown && !detail.failed && <ReadSkeleton rows={2} />}
          {shown && <Detail doc={shown} />}
        </div>
      )}
    </li>
  );
}

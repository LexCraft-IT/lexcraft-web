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
import { memberLabel } from '../useWorkMembers';
import { BADGE, BADGE_TONE } from '../workStyles';
import { documentName, eurosText, hoursText, MISSING_LABEL, money, parseEuros, STATE_LABEL, todayIso } from './addebitiFormat';
import { useAddebitiWrite } from './useAddebitiWrite';
import { WorkCollectionForm } from './WorkCollectionForm';
import { CollectionLine } from './WorkCollectionLine';
import { WorkRecipientField } from './WorkRecipientField';
import { WorkDocumentLines } from './WorkDocumentLines';
import { WorkDocumentFollow } from './WorkDocumentFollow';
import { entryKindLabel } from '../tempo/tempoFormat';

function EntryLine({ entry }: { entry: WorkEntry }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 border-t border-slate-200 py-1.5 text-sm first:border-t-0 dark:border-slate-800">
      <span className={MUTED}>{formatDateForDisplay(entry.date)}</span>
      <span className="min-w-0 flex-1 basis-40 break-words">{entry.description}</span>
      <span className={MUTED}>{entry.kind === 'time' ? hoursText(entry.minutes ?? 0) : entryKindLabel(entry)}</span>
      <span className="tabular-nums">{entry.valueCents === null ? 'senza tariffa' : money(entry.valueCents)}</span>
    </li>
  );
}

/**
 * The fields a document takes: all of them on a draft; once issued the notes, an invoice's number and day, and the three
 * that say who follows it (the proceeding, «Entro il», the responsible).
 */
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
  const [proceeding, setProceeding] = useState(doc.proceeding?.code ?? '');
  const [dueOn, setDueOn] = useState(doc.dueOn ?? '');
  const [responsibleId, setResponsibleId] = useState(doc.responsible?.id ?? '');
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
        setInvalid('Scrivi il compenso in euro, per esempio 1.250,00, oppure lascia che segua le voci.');
        return;
      }
    }
    setInvalid(null);
    const invoiceFields = doc.kind === 'invoice' ? { invoiceNumber: number.trim() || null, invoicedOn: day || null } : {};
    const invoiceBefore = doc.kind === 'invoice' ? { invoiceNumber: opened.invoiceNumber, invoicedOn: opened.invoicedOn } : {};
    const followBefore = { proceeding: opened.proceeding?.code ?? null, dueOn: opened.dueOn, responsibleMemberId: opened.responsible?.id ?? null };
    const follow2 = { proceeding: proceeding || null, dueOn: dueOn || null, responsibleMemberId: responsibleId || null };
    const changed = draft
      ? changedFields(
        { recipientSubjectId: opened.recipient?.id ?? null, reason: opened.reason, amountCents: opened.amountSet ? opened.amountCents : null, notes: opened.notes, ...followBefore, ...invoiceBefore },
        { recipientSubjectId: recipient?.id ?? null, reason: reason.trim() || null, amountCents: cents, notes: notes.trim() || null, ...follow2, ...invoiceFields },
      )
      : changedFields({ notes: opened.notes, ...followBefore, ...invoiceBefore }, { notes: notes.trim() || null, ...follow2, ...invoiceFields });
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
            <legend className="text-sm font-medium">Compenso</legend>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={follow} onChange={(e) => { setFollow(e.target.checked); setDropping(false); }} /> Il compenso segue le ore e i compensi fissi delle voci
            </label>
            {dropping && <p role="alert" className="text-sm font-medium text-amber-800 dark:text-amber-300">Il compenso che hai scritto ({amount.trim()} €) viene scartato: il documento seguirà le voci. Per confermare, salva ancora.</p>}
            {!follow && <WorkInput label="Compenso in euro" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setDropping(false); }} error={invalid ?? undefined} helperText="A corpo o scontato, scritto da te. Le spese restano righe a parte." />}
          </fieldset>
        </>
      )}
      {doc.kind === 'invoice' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <WorkInput label="Numero della parcella" maxLength={50} value={number} onChange={(e) => setNumber(e.target.value)} helperText="Come l’ha dato il tuo programma di fatturazione: LexCraft non numera." />
          <WorkInput type="date" label="Data della parcella" value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
      )}
      <WorkDocumentFollow
        practice={doc.practice.code}
        proceeding={proceeding}
        onProceeding={setProceeding}
        dueOn={dueOn}
        onDueOn={setDueOn}
        responsibleId={responsibleId}
        responsible={doc.responsible}
        onResponsible={setResponsibleId}
      />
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
    // The figures the page shows go with the issue: if the firm's settings or the advances moved them, it is refused.
    const issued = await run(() => workService.issueFeeDocument(doc.id, { version: doc.version, issuedOn: day, totalCents: doc.totalCents, netCents: doc.netCents }), 'Non riesco a emettere il documento. Riprova.');
    if (issued) onClose();
  };
  return (
    <form onSubmit={submit} className={cn('grid gap-3', PANEL)} aria-label={`Emetti ${documentName(doc)}`}>
      <p className={cn('text-sm', MUTED)}>Emesso, il documento non si modifica più (salvo le note): il prospetto ({money(doc.totalCents)}, netto {money(doc.netCents)}), le percentuali e le tariffe restano quelli di oggi. Puoi riaprirlo finché non c’è un incasso.</p>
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

/**
 * On a draft, the two choices its lines follow: whether the client withholds (chosen on each document, C3; none in the
 * flat-rate regime, l. 190/2014 art. 1 co. 67) and whether the stamp duty is charged when due.
 */
function LineSwitches({ doc }: { doc: WorkFeeDocumentDetail }) {
  const { busy, error, run } = useAddebitiWrite();
  // The version a change was sent with: the switches wait for the document read again before the next one.
  const [sentAt, setSentAt] = useState<number | null>(null);
  const waiting = busy || sentAt === doc.version;
  const set = (patch: { withholding?: boolean; stamp?: boolean }) => {
    setSentAt(doc.version);
    return run(() => workService.updateFeeDocument(doc.id, { ...patch, version: doc.version }), 'Non riesco a salvare la scelta. Riprova.');
  };
  // An advance's fee was found for the net the client pays: a switch changed now would make another net.
  if (doc.advance) {
    return <p className={cn('text-xs', MUTED)}>Ritenuta e bollo dell’acconto sono quelli con cui il compenso è stato calcolato dal netto pagato: per cambiarli, cestina la bozza e registra di nuovo l’acconto.</p>;
  }
  return (
    <div className="grid gap-1">
      {doc.regime !== 'flat_rate' && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={doc.withholding} disabled={waiting} onChange={(e) => void set({ withholding: e.target.checked })} />
          Il cliente trattiene la ritenuta d’acconto (è sostituto d’imposta)
        </label>
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={doc.stamp} disabled={waiting} onChange={(e) => void set({ stamp: e.target.checked })} />
        Addebita il bollo quando è dovuto (oltre 77,47 € senza IVA)
      </label>
      <WriteError message={error} />
    </div>
  );
}

type Mode = 'edit' | 'issue' | 'collect' | null;

function Detail({ doc }: { doc: WorkFeeDocumentDetail }) {
  const [mode, setMode] = useState<Mode>(null);
  const [editing, setEditing] = useState<WorkCollection | null>(null);
  const [trashFrom, setTrashFrom] = useState<HTMLElement | null>(null);
  const [cancelFrom, setCancelFrom] = useState<HTMLElement | null>(null);
  const { busy, error, run } = useAddebitiWrite();
  const draft = doc.status === 'draft';
  // A cancelled document stays with its lines and totals and counts nowhere: it is read, and reopened to be a draft again.
  const cancelled = doc.status === 'cancelled';
  const issued = !draft && !cancelled;
  const ownEntries = !doc.proforma;
  // A cancelled invoice no longer stands for its proforma: another may follow it (core T199).
  const canInvoice = doc.kind === 'proforma' && issued && (doc.invoice === null || doc.invoice.state === 'cancelled');
  const canCollect = issued && doc.state !== 'invoiced';
  return (
    <div className="grid gap-3 pt-2">
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {doc.recipient && <div><dt className={MUTED}>Destinatario</dt><dd>{doc.recipient.name}</dd></div>}
        <div><dt className={MUTED}>Causale</dt><dd className="break-words">{doc.reason ?? 'non indicata'}</dd></div>
        {doc.issuedOn && <div><dt className={MUTED}>Emesso il</dt><dd>{formatDateForDisplay(doc.issuedOn)}</dd></div>}
        {doc.proceeding && <div><dt className={MUTED}>Procedimento</dt><dd>{doc.proceeding.code}</dd></div>}
        {doc.dueOn && <div><dt className={MUTED}>Entro il</dt><dd>{formatDateForDisplay(doc.dueOn)}</dd></div>}
        {doc.responsible && <div><dt className={MUTED}>Responsabile</dt><dd>{memberLabel(doc.responsible)}</dd></div>}
        {doc.kind === 'invoice' && <div><dt className={MUTED}>Numero e data della parcella</dt><dd>{doc.invoiceNumber ? `${doc.invoiceNumber}${doc.invoicedOn ? ` del ${formatDateForDisplay(doc.invoicedOn)}` : ''}` : 'non indicati'}</dd></div>}
        {doc.proforma && <div><dt className={MUTED}>Segue il proforma</dt><dd>{doc.proforma.number}</dd></div>}
        {doc.invoice && <div><dt className={MUTED}>Seguito dalla parcella</dt><dd>{doc.invoice.number} ({STATE_LABEL[doc.invoice.state]})</dd></div>}
        {issued && <div><dt className={MUTED}>Incassato</dt><dd>{money(doc.collectedCents)}{doc.collectedOn ? `, l’ultimo il ${formatDateForDisplay(doc.collectedOn)}` : ''}</dd></div>}
        {issued && doc.state !== 'invoiced' && <div><dt className={MUTED}>Da incassare</dt><dd>{money(doc.outstandingCents)}</dd></div>}
        {issued && doc.collectedCents > doc.netCents && <div><dt className={MUTED}>Incassato in più</dt><dd className="font-medium text-amber-800 dark:text-amber-300">{money(doc.collectedCents - doc.netCents)}</dd></div>}
        {doc.advance && issued && <div><dt className={MUTED}>Dell’acconto, già dedotto</dt><dd>{money(doc.advanceSettledCents)} · resta {money(doc.advanceLeftCents)}</dd></div>}
        {doc.notes && <div className="sm:col-span-2"><dt className={MUTED}>Note</dt><dd className="break-words">{doc.notes}</dd></div>}
      </dl>
      {cancelled && <p className={cn(BADGE, BADGE_TONE.warn, 'text-sm')}>Documento annullato: non conta in nessun conto. «Riapri» lo riporta in bozza.</p>}
      {draft && doc.missing.length > 0 && (
        <p className={cn(BADGE, BADGE_TONE.warn, 'text-sm')}>Per emetterlo manca: {doc.missing.map((m) => MISSING_LABEL[m]).join(', ')}.</p>
      )}

      <section aria-label={`Prospetto di ${documentName(doc)}`} className="grid gap-2">
        <h4 className="text-sm font-semibold">Prospetto</h4>
        <WorkDocumentLines doc={doc} />
        {draft && <LineSwitches doc={doc} />}
      </section>

      <section aria-label={`Voci di ${documentName(doc)}`}>
        <h4 className="text-sm font-semibold">
          Voci coperte <span className={cn('font-normal', MUTED)}>{doc.entriesCount} · {hoursText(doc.entriesMinutes)} · {money(doc.entriesCents)}</span>
        </h4>
        {doc.entries.length === 0
          ? <p className={cn('text-sm', MUTED)}>{!draft ? 'Nessuna voce.' : ownEntries ? 'Nessuna voce. «Prendi le voci» aggiunge quelle da fatturare della pratica.' : 'Questa parcella copre le voci del suo proforma.'}</p>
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
          {!cancelled && <Button size="lg" variant="secondary" onClick={() => setMode('edit')}>Modifica</Button>}
          {draft && ownEntries && (
            <Button size="lg" variant="secondary" loading={busy} onClick={() => run(() => workService.takeEntries(doc.id, doc.version), 'Non riesco a prendere le voci. Riprova.')}>Prendi le voci</Button>
          )}
          {draft && <Button size="lg" onClick={() => setMode('issue')}>Emetti</Button>}
          {!draft && <Button size="lg" variant="secondary" loading={busy} onClick={() => run(() => workService.reopenFeeDocument(doc.id, doc.version), 'Non riesco a riaprire il documento.')}>Riapri</Button>}
          {canCollect && <Button size="lg" onClick={() => setMode('collect')}>Registra l’incasso</Button>}
          {issued && <Button size="lg" variant="quiet" onClick={(e) => setCancelFrom(e.currentTarget)}>Annulla documento</Button>}
          {canInvoice && (
            <Button size="lg" variant="secondary" loading={busy} onClick={() => run(() => workService.createFeeDocument({ practice: doc.practice.code, kind: 'invoice', proformaId: doc.id }), 'Non riesco a registrare la parcella.')}>
              Registra la parcella
            </Button>
          )}
          {draft && <Button size="lg" variant="quiet" onClick={(e) => setTrashFrom(e.currentTarget)}>Cestina</Button>}
        </div>
      )}
      <ConfirmDialog
        open={cancelFrom !== null}
        variant="danger"
        focusCancel
        title={`Annullare ${documentName(doc)}?`}
        message="Il documento resta con il suo numero e i suoi totali, ma non conta più in nessun conto; le sue voci tornano da fatturare. Con «Riapri» torna in bozza. Non si annulla un documento con un incasso."
        confirmLabel="Annulla documento"
        cancelLabel="Non annullare"
        origin={cancelFrom}
        onCancel={() => setCancelFrom(null)}
        onConfirm={() => {
          setCancelFrom(null);
          void run(() => workService.cancelFeeDocument(doc.id, doc.version), 'Non riesco ad annullare il documento.');
        }}
      />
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
          <span className="font-medium">{doc.advance ? `Acconto · ${documentName(doc)}` : documentName(doc)}</span>
          <span className={cn(BADGE, doc.state === 'draft' ? BADGE_TONE.warn : BADGE_TONE.info)}>{STATE_LABEL[doc.state]}</span>
          <span className={cn('min-w-0 truncate text-xs font-normal', MUTED)}>{doc.recipient?.name ?? 'senza destinatario'}</span>
        </span>
        <span className="tabular-nums">{money(doc.totalCents)}{doc.lines.withholdingCents > 0 && <span className={cn('block text-xs font-normal', MUTED)}>netto {money(doc.netCents)}</span>}</span>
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

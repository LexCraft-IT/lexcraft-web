import { useState, type FormEvent } from 'react';
import { workService } from '../../../../services/workService';
import type { QuoteDocumentStatus, WorkQuote } from '../../../../types/work';
import { Select } from '../../../ui/Select';
import { changedFields } from '../changedFields';
import { FormButtons, PANEL, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkWrite } from '../WorkRegisterRead';
import { QUOTE_DOCUMENT_STATUS_LABEL } from '../workLabels';
import { eurosText, parseEuros, todayIso } from '../addebiti/addebitiFormat';
import { WorkDocumentFollow } from '../addebiti/WorkDocumentFollow';
import { cn } from '../../../../lib/utils';

const STATUSES = Object.keys(QUOTE_DOCUMENT_STATUS_LABEL) as QuoteDocumentStatus[];

/**
 * «Nuovo preventivo» and «Modifica» of a quote (T199, the firm's workbook): the day, the description, the amount in
 * euros (empty: none yet), the state, the proceeding, «Entro il», the responsible and the notes. Editing sends what
 * changed since the form opened and the version read last; the number is the server's and is never typed here.
 */
export function WorkQuoteForm({ practice, quote, onClose }: { practice: string; quote?: WorkQuote; onClose: () => void }) {
  // As the form opened on it: what is sent is what differs from this.
  const [opened] = useState(quote);
  const [date, setDate] = useState(quote ? (quote.date ?? '') : todayIso());
  const [description, setDescription] = useState(quote?.description ?? '');
  const [amount, setAmount] = useState(quote?.amountCents != null ? eurosText(quote.amountCents) : '');
  const [status, setStatus] = useState<QuoteDocumentStatus>(quote?.status ?? 'to_do');
  const [proceeding, setProceeding] = useState(quote?.proceeding?.code ?? '');
  const [dueOn, setDueOn] = useState(quote?.dueOn ?? '');
  const [responsibleId, setResponsibleId] = useState(quote?.responsible?.id ?? '');
  const [notes, setNotes] = useState(quote?.notes ?? '');
  const [invalid, setInvalid] = useState<string | null>(null);
  const { busy, error, run } = useWorkWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    let cents: number | null = null;
    if (amount.trim() !== '') {
      cents = parseEuros(amount);
      if (cents === null) {
        setInvalid('Scrivi l’importo in euro, per esempio 1.250,00, oppure lascialo vuoto.');
        return;
      }
    }
    setInvalid(null);
    const now = {
      proceeding: proceeding || null,
      date: date || null,
      description: description.trim() || null,
      amountCents: cents,
      status,
      dueOn: dueOn || null,
      responsibleMemberId: responsibleId || null,
      notes: notes.trim() || null,
    };
    const written = opened
      ? await run(
        () => workService.updateQuote(opened.id, {
          ...changedFields({ proceeding: opened.proceeding?.code ?? null, date: opened.date, description: opened.description, amountCents: opened.amountCents, status: opened.status, dueOn: opened.dueOn, responsibleMemberId: opened.responsible?.id ?? null, notes: opened.notes }, now),
          version: quote?.version ?? opened.version,
        }),
        'Non riesco a salvare il preventivo. Riprova.',
      )
      : await run(() => workService.createQuote({ practice, ...now }), 'Non riesco a registrare il preventivo. Riprova.');
    if (written) onClose();
  };
  return (
    <form onSubmit={submit} className={cn('grid gap-3', PANEL)} aria-label={quote ? `Modifica il preventivo ${quote.number}` : 'Nuovo preventivo'}>
      <div className="grid gap-3 sm:grid-cols-3">
        <WorkInput type="date" label="Data del preventivo" value={date} onChange={(e) => setDate(e.target.value)} />
        <WorkInput label="Importo in euro" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={invalid ?? undefined} />
        <Select size="lg" label="Stato" value={status} onChange={(e) => setStatus(e.target.value as QuoteDocumentStatus)}>
          {STATUSES.map((s) => <option key={s} value={s}>{QUOTE_DOCUMENT_STATUS_LABEL[s]}</option>)}
        </Select>
      </div>
      <WorkInput label="Descrizione" maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />
      <WorkDocumentFollow
        practice={practice}
        proceeding={proceeding}
        onProceeding={setProceeding}
        dueOn={dueOn}
        onDueOn={setDueOn}
        responsibleId={responsibleId}
        responsible={quote?.responsible ?? null}
        onResponsible={setResponsibleId}
      />
      <WorkInput label="Note" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <WriteError message={error} />
      <FormButtons busy={busy} saveLabel={quote ? 'Salva' : 'Registra il preventivo'} onCancel={onClose} />
    </form>
  );
}

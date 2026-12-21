import { useState, type FormEvent } from 'react';
import { workService } from '../../../../services/workService';
import type { WorkCollection } from '../../../../types/work';
import { FormButtons, WriteError, WorkInput } from '../WorkRegisterParts';
import { eurosText, money, parseEuros, todayIso } from './addebitiFormat';
import { useAddebitiWrite } from './useAddebitiWrite';
import { changedFields } from '../changedFields';

/**
 * Registers money that came in: on a document (`feeDocumentId`) or, with `practice`, an advance on the practice. With
 * `collection` it corrects one already written. Nothing is paid here: it is a note that the money arrived (G-636).
 */
export function WorkCollectionForm({ feeDocumentId, practice, collection, suggestedCents, onClose }: {
  feeDocumentId?: string;
  practice?: string;
  collection?: WorkCollection;
  /** What is still outstanding: the amount is offered, never sent unseen. */
  suggestedCents?: number;
  onClose: () => void;
}) {
  const [date, setDate] = useState(collection?.date ?? todayIso());
  const [amount, setAmount] = useState(collection ? eurosText(collection.amountCents) : suggestedCents ? eurosText(suggestedCents) : '');
  const [note, setNote] = useState(collection?.note ?? '');
  const [invalid, setInvalid] = useState<string | null>(null);
  /** Over the outstanding amount: the server takes it, so the lawyer is told and writes it a second time to confirm. */
  const [over, setOver] = useState<number | null>(null);
  const { busy, error, run } = useAddebitiWrite();
  // As the form opened on it: a correction sends what differs from this, with the version read last (`collection`).
  const [opened] = useState(collection);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cents = parseEuros(amount);
    if (cents === null || cents <= 0) {
      setInvalid('Scrivi un importo maggiore di zero, per esempio 250,00.');
      return;
    }
    setInvalid(null);
    if (suggestedCents !== undefined && !collection && cents > suggestedCents && over === null) {
      setOver(cents - suggestedCents);
      return;
    }
    const written = await run(
      () => collection && opened
        ? workService.updateCollection(collection.id, {
          ...changedFields({ date: opened.date, amountCents: opened.amountCents, note: opened.note }, { date, amountCents: cents, note: note.trim() || null }),
          version: collection.version,
        })
        : workService.createCollection({ ...(feeDocumentId ? { feeDocumentId } : { practice }), date, amountCents: cents, note: note.trim() || null }),
      'Non riesco a registrare l’incasso. Riprova.',
    );
    if (written) onClose();
  };
  return (
    <form onSubmit={submit} className="grid gap-3" aria-label={collection ? 'Correggi l’incasso' : feeDocumentId ? 'Registra l’incasso' : 'Registra un fondo spese'}>
      <div className="grid gap-3 sm:grid-cols-2">
        <WorkInput type="date" label="Giorno" required value={date} onChange={(e) => setDate(e.target.value)} />
        <WorkInput label="Importo in euro" required inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setOver(null); }} error={invalid ?? undefined} />
      </div>
      <WorkInput label="Nota" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      {over !== null && (
        <p role="alert" className="border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          L’importo supera il residuo di {money(over)}. Si può registrare lo stesso: l’eccedenza resta scritta sul documento. Se è giusto, conferma.
        </p>
      )}
      <WriteError message={error} />
      <FormButtons busy={busy} saveLabel={over !== null ? 'Registra comunque' : collection ? 'Salva' : 'Registra'} onCancel={onClose} />
    </form>
  );
}

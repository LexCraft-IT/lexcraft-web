import { useState, type FormEvent } from 'react';
import { workService } from '../../../../services/workService';
import type { WorkCollection } from '../../../../types/work';
import { FormButtons, WriteError, WorkInput } from '../WorkRegisterParts';
import { eurosText, parseEuros, todayIso } from './addebitiFormat';
import { useAddebitiWrite } from './useAddebitiWrite';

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
  const { busy, error, run } = useAddebitiWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cents = parseEuros(amount);
    if (cents === null || cents <= 0) {
      setInvalid('Scrivi un importo maggiore di zero, per esempio 250,00.');
      return;
    }
    setInvalid(null);
    const written = await run(
      () => collection
        ? workService.updateCollection(collection.id, { version: collection.version, date, amountCents: cents, note: note.trim() || null })
        : workService.createCollection({ ...(feeDocumentId ? { feeDocumentId } : { practice }), date, amountCents: cents, note: note.trim() || null }),
      'Non riesco a registrare l’incasso. Riprova.',
    );
    if (written) onClose();
  };
  return (
    <form onSubmit={submit} className="grid gap-3" aria-label={collection ? 'Correggi l’incasso' : feeDocumentId ? 'Registra l’incasso' : 'Registra un acconto'}>
      <div className="grid gap-3 sm:grid-cols-2">
        <WorkInput type="date" label="Giorno" required value={date} onChange={(e) => setDate(e.target.value)} />
        <WorkInput label="Importo in euro" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={invalid ?? undefined} />
      </div>
      <WorkInput label="Nota" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      <WriteError message={error} />
      <FormButtons busy={busy} saveLabel={collection ? 'Salva' : 'Registra'} onCancel={onClose} />
    </form>
  );
}

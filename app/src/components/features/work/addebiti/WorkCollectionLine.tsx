import { useState } from 'react';
import { workService } from '../../../../services/workService';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import type { WorkCollection } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { MUTED, WriteError } from '../WorkRegisterParts';
import { offerUndo } from '../WorkRegisterTrash';
import { money } from './addebitiFormat';
import { useAddebitiWrite } from './useAddebitiWrite';

/** A collection that can be corrected and taken off: on its document's card, or, an advance, in the practice's list. */
export function CollectionLine({ collection, onEdit }: { collection: WorkCollection; onEdit: () => void }) {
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
      {!collection.feeDocument && <span className={MUTED}>acconto, senza documento</span>}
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
        message={`L’incasso di ${money(collection.amountCents)} del ${formatDateForDisplay(collection.date)} sparisce ${collection.feeDocument ? 'dal documento e dai conti' : 'dai conti della pratica'}. Subito dopo puoi annullare.`}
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

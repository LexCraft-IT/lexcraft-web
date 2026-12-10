import { useState } from 'react';
import { Clock, Receipt } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { workService } from '../../../../services/workService';
import type { EntryKind, WorkEntry } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { offerUndo } from '../WorkRegisterTrash';
import { MUTED, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { workChanged } from '../workStore';
import { WorkEntryForm } from './WorkEntryForm';
import { WorkEntryRow } from './WorkEntryRow';
import { duration, euro } from './tempoFormat';

type Editing = { kind: EntryKind; entry?: WorkEntry } | null;

/**
 * The practice's «Tempo e spese»: the entries of time (minutes) and of expense (cents), newest day first, with the
 * totals of what is listed, «Registra un tempo» and «Aggiungi una spesa», change, trash (with «Annulla») and the trash's
 * restore. An entry on an issued document is not changed: the server's 409 `entry_billed` is shown as its words.
 * Mounted by `WorkPracticeSection` for the section `tempo`; `practice` is the practice's code.
 */
export function WorkTempoSection({ practice }: { practice: string }) {
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [more, setMore] = useState<WorkEntry[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const write = useWorkWrite();
  const read = useWorkRead(() => workService.entries({ practice, trashed }), `entries|${practice}|${trashed}`);
  const proceedings = useWorkRead(() => workService.listProceedings({ practice }), `entries-proceedings|${practice}`);

  // A fresh first page (after a write, or a change of view) starts the list again: the pages after it are not its own.
  const [firstPage, setFirstPage] = useState(read.data);
  if (read.data !== firstPage) {
    setFirstPage(read.data);
    setMore([]);
    setCursor(undefined);
  }
  const entries = [...(read.data?.entries ?? []), ...more];
  const next = cursor === undefined ? read.data?.nextCursor ?? null : cursor;

  const loadMore = async () => {
    if (!next) return;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await workService.entries({ practice, trashed, cursor: next });
      setMore((rows) => [...rows, ...page.entries]);
      setCursor(page.nextCursor);
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const minutes = entries.filter((e) => e.kind === 'time').reduce((sum, e) => sum + (e.minutes ?? 0), 0);
  const expenses = entries.filter((e) => e.kind === 'expense').reduce((sum, e) => sum + (e.amountCents ?? 0), 0);
  const worth = entries.filter((e) => e.kind === 'time').reduce((sum, e) => sum + (e.valueCents ?? 0), 0);
  const unrated = entries.filter((e) => e.kind === 'time' && e.valueCents === null).reduce((sum, e) => sum + (e.minutes ?? 0), 0);

  const trash = async (entry: WorkEntry) => {
    const answer = await write.run(() => workService.trashEntry(entry.id, entry.version), 'Non riesco a mettere la voce nel cestino. Riprova.');
    if (answer) offerUndo({ code: entry.id, version: answer.version }, (t) => workService.restoreEntry(t.code, t.version), 'Voce nel cestino');
  };
  const restore = async (entry: WorkEntry) => {
    await write.run(() => workService.restoreEntry(entry.id, entry.version), 'Non riesco a ripristinare la voce. Riprova.');
  };
  const saved = () => {
    setEditing(null);
    workChanged();
  };

  return (
    <section aria-labelledby="tempo-heading" className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="tempo-heading" tabIndex={-1} data-focus-fallback className="text-base font-semibold text-ink-900 dark:text-ink-50">Tempo e spese</h3>
        {!trashed && (
          <div className="flex flex-wrap gap-2">
            <Button size="lg" variant="secondary" icon={<Clock size={16} aria-hidden />} onClick={() => setEditing({ kind: 'time' })}>Registra un tempo</Button>
            <Button size="lg" variant="secondary" icon={<Receipt size={16} aria-hidden />} onClick={() => setEditing({ kind: 'expense' })}>Aggiungi una spesa</Button>
          </div>
        )}
      </div>

      {editing && (
        <WorkEntryForm
          key={editing.entry?.id ?? editing.kind}
          practice={practice}
          kind={editing.kind}
          // The row read last, for its version: after a conflict the list is read again and «Salva» can succeed.
          entry={editing.entry && (entries.find((e) => e.id === editing.entry?.id) ?? editing.entry)}
          proceedings={proceedings.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={saved}
        />
      )}

      {read.loading ? <ReadSkeleton /> : read.failed && !read.data ? <ReadError what="le voci" onRetry={read.retry} /> : (
        <>
          {entries.length > 0 && !trashed && (
            <dl aria-label="Totali delle voci elencate" className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <div><dt className={MUTED}>Ore registrate</dt><dd className="font-medium tabular-nums">{duration(minutes)}</dd></div>
              <div><dt className={MUTED}>Valore del tempo</dt><dd className="font-medium tabular-nums">{euro(worth)}</dd></div>
              <div><dt className={MUTED}>Spese</dt><dd className="font-medium tabular-nums">{euro(expenses)}</dd></div>
            </dl>
          )}
          {unrated > 0 && !trashed && (
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              {duration(unrated)} senza tariffa: non contano in euro finché non scrivi una tariffa (sulla voce, sulla pratica o sulla persona).
            </p>
          )}
          {read.failed && <ReadError what="le voci" onRetry={read.retry} />}
          {entries.length === 0 ? (
            <p className={cn('text-sm', MUTED)}>{trashed ? 'Il cestino delle voci è vuoto.' : 'Nessuna voce: registra il primo tempo o la prima spesa.'}</p>
          ) : (
            <ul aria-label={trashed ? 'Voci nel cestino' : 'Voci della pratica'}>
              {entries.map((entry) => (
                <WorkEntryRow
                  key={entry.id}
                  entry={entry}
                  trashed={trashed}
                  busy={write.busy}
                  onEdit={() => setEditing({ kind: entry.kind, entry })}
                  onTrash={() => void trash(entry)}
                  onRestore={() => void restore(entry)}
                />
              ))}
            </ul>
          )}
          {next && <div><Button size="lg" variant="secondary" loading={loadingMore} onClick={() => void loadMore()}>{moreFailed ? 'Riprova a caricare altre voci' : 'Mostra altre voci'}</Button></div>}
          {moreFailed && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">Non riesco a leggere le altre voci. Riprova.</p>}
        </>
      )}
      <WriteError message={write.error} />
      <div>
        <Button size="lg" variant="quiet" aria-pressed={trashed} onClick={() => { setTrashed((v) => !v); setEditing(null); }}>
          {trashed ? 'Torna alle voci' : 'Mostra il cestino'}
        </Button>
      </div>
    </section>
  );
}

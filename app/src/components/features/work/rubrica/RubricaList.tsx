import { useEffect, useState } from 'react';
import { Button } from '../../../ui/Button';
import { workService } from '../../../../services/workService';
import type { SubjectQuery, SubjectRow } from '../../../../types/work';
import { PracticeLink } from '../PracticeLink';
import { MUTED, ReadError, ReadSkeleton, WriteError } from '../WorkRegisterParts';
import { plannerStore } from '../../planner/plannerStore';
import { useWorkRead, useWorkWrite, workFailure } from '../WorkRegisterRead';
import { KIND_LABEL, PARTY_ROLE_LABEL } from './rubricaLabels';

const SHOWN_ROLES = 3;

/**
 * A page of the address book and the ones after it (`nextCursor`), kept together. The first page is read again after
 * every write; what was added with «Mostra altri» is dropped then, so a row never stays that the server no longer has.
 */
export function RubricaList({ query, onOpen, empty }: { query: SubjectQuery; onOpen: (id: string) => void; empty: string }) {
  const trashed = query.trashed === true;
  const { busy, error: restoreError, run } = useWorkWrite();
  // A subject in the trash has no card (the core reads live ones only): its row restores it, with the version the list gave.
  const restore = async (row: SubjectRow) => {
    const done = await run(() => workService.restoreSubject(row.id, row.version), 'Non riesco a ripristinare il soggetto. Riprova.');
    if (done) plannerStore.getState().notify('Soggetto ripristinato');
  };
  const key = JSON.stringify(query);
  const first = useWorkRead(() => workService.subjects(query), `subjects:${key}`);
  const [more, setMore] = useState<{ base: unknown; items: SubjectRow[]; cursor: string | null }>({ base: null, items: [], cursor: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  useEffect(() => {
    setMoreError(null);
  }, [first.data]);

  const base = first.data;
  const extra = more.base === base ? more : { items: [] as SubjectRow[], cursor: null as string | null };
  const items = base ? [...base.items, ...extra.items] : [];
  const cursor = more.base === base && more.items.length > 0 ? more.cursor : (base?.nextCursor ?? null);

  const showMore = async () => {
    if (!cursor || !base) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await workService.subjects({ ...query, cursor });
      setMore({ base, items: [...extra.items, ...page.items], cursor: page.nextCursor });
    } catch (failure) {
      console.warn('[work] a page of the rubrica failed', (failure as { status?: number } | null)?.status ?? 'no answer');
      setMoreError(workFailure(failure, 'Non riesco a leggere le altre pagine. Riprova.'));
    } finally {
      setLoadingMore(false);
    }
  };

  if (first.loading) return <ReadSkeleton rows={5} />;
  if (first.failed && !base) return <ReadError what="la rubrica" onRetry={first.retry} />;
  if (items.length === 0) return <p role="status" className={`text-sm ${MUTED}`}>{empty}</p>;
  return (
    <div className="grid gap-2">
      <p role="status" className={`text-sm ${MUTED}`}>{items.length}{cursor ? ' o più' : ''} {items.length === 1 && !cursor ? 'soggetto' : 'soggetti'}</p>
      <ul className="divide-y divide-slate-200 dark:divide-slate-800">
        {items.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
            {trashed ? (
              <>
                <div className="min-h-11 min-w-0 flex-1 basis-56 px-2 py-1.5">
                  <p className="text-sm font-medium text-ink-900 dark:text-ink-50">{row.name}</p>
                  <p className={`text-xs ${MUTED}`}>{KIND_LABEL[row.kind]}{row.taxCode ? ` · ${row.taxCode}` : ''}</p>
                </div>
                <Button size="lg" variant="secondary" disabled={busy} onClick={() => restore(row)}>Ripristina<span className="sr-only"> {row.name}</span></Button>
              </>
            ) : (
              <Button variant="quiet" size="lg" onClick={() => onOpen(row.id)} className="h-auto min-h-11 min-w-0 flex-1 basis-56 flex-col items-start justify-center gap-0 px-2 py-1.5 text-left">
                <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{row.name}</span>
                <span className={`text-xs font-normal ${MUTED}`}>{KIND_LABEL[row.kind]}{row.taxCode ? ` · ${row.taxCode}` : ''}</span>
              </Button>
            )}
            {row.roles.length > 0 && (
              <ul className={`flex min-w-0 flex-wrap gap-x-3 text-xs ${MUTED}`} aria-label="Ruoli nelle pratiche">
                {row.roles.slice(0, SHOWN_ROLES).map((r) => (
                  <li key={`${r.practice}-${r.proceeding ?? ''}-${r.role}`} className="inline-flex gap-1">
                    {PARTY_ROLE_LABEL[r.role]} in <PracticeLink code={r.practice} className="underline" />
                  </li>
                ))}
                {row.roles.length > SHOWN_ROLES && <li>e altre {row.roles.length - SHOWN_ROLES}</li>}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <WriteError message={moreError ?? restoreError} />
      {cursor && <div><Button size="lg" variant="secondary" loading={loadingMore} onClick={showMore}>{moreError ? 'Riprova' : 'Mostra altri'}</Button></div>}
    </div>
  );
}

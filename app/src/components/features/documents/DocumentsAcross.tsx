import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { workDocumentsService } from '../../../services/workDocumentsService';
import type { WorkDocument } from '../../../types/workDocuments';
import { factsOf, folderText } from '../work/documenti/documentiText';
import { ReadError, ReadSkeleton } from '../work/WorkRegisterParts';
import { useWorkRead } from '../work/WorkRegisterRead';
import { usePracticeNames } from '../work/usePracticeNames';
import { WORK_PATH } from '../work/workLabels';
import { QUADRO_HEADING } from '../work/workStyles';

/** A document's day with its year («10 dic 2026»): the list spans years. */
const dayText = (day: string) => new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`)).replace(/\./g, '');

/**
 * The documents of every practice, grouped by practice, the newest first (`GET /work/documents` with no practice, 100 a
 * page, «Mostra altri» for the next): all of them, or only those still to be filed (`unsorted`: the empty folder, «Da
 * smistare»). A row leads to its practice's «Documenti», where the file is read, filed and versioned.
 */
export function DocumentsAcross({ unsorted }: { unsorted: boolean }) {
  const key = unsorted ? 'documents-across-unsorted' : 'documents-across';
  const first = useWorkRead(() => workDocumentsService.list(unsorted ? { folder: '' } : {}), key);
  const [more, setMore] = useState<{ key: string; documents: WorkDocument[]; next: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const { identity } = usePracticeNames();
  // A new first page (another tab, a write elsewhere) starts the list again.
  useEffect(() => { setMore(null); setFailed(false); }, [first.data]);

  if (first.failed) return <ReadError what="i documenti" onRetry={first.retry} />;
  if (first.loading || !first.data) return <ReadSkeleton rows={5} />;
  const extra = more?.key === key ? more : null;
  const documents = [...first.data.documents, ...(extra?.documents ?? [])];
  const next = extra ? extra.next : first.data.nextCursor;
  if (documents.length === 0) {
    return unsorted
      ? <EmptyState variant="generic" align="start" title="Niente da smistare" description="Ogni documento delle pratiche ha la sua cartella." />
      : <EmptyState variant="dossier" align="start" title="Nessun documento" description="I documenti si aggiungono dalla linguetta Documenti di una pratica." />;
  }
  const showMore = async () => {
    if (!next) return;
    setLoading(true);
    setFailed(false);
    try {
      const page = await workDocumentsService.list(unsorted ? { folder: '', cursor: next } : { cursor: next });
      setMore({ key, documents: [...(extra?.documents ?? []), ...page.documents], next: page.nextCursor });
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  // Grouped by practice, in the order the newest document of each comes.
  const groups = new Map<string, WorkDocument[]>();
  for (const document of documents) groups.set(document.practice.code, [...(groups.get(document.practice.code) ?? []), document]);
  return (
    <div className="grid gap-6">
      {[...groups].map(([code, list]) => {
        const { name, dossierId } = identity(code);
        const to = dossierId ? WORK_PATH.practiceInDossier(dossierId, 'documenti') : null;
        const heading = `documents-${code}`;
        return (
          <section key={code} aria-labelledby={heading} className="grid gap-2">
            <h3 id={heading} className={QUADRO_HEADING}>
              {to ? <Link to={to} className="underline-offset-2 hover:underline">{name}</Link> : name}
              <span className="ml-2.5 font-sans text-[13px] font-normal text-ink-600 dark:text-ink-400">{code}</span>
            </h3>
            <ul className="divide-y divide-ink-200 border-y border-ink-200 dark:divide-ink-800 dark:border-ink-800">
              {list.map((document) => (
                <li key={document.id} data-document-row className="grid gap-0.5 px-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-4">
                  <span className="min-w-0">
                    {to
                      ? <Link to={to} className="font-serif text-base text-ink-900 underline-offset-2 [overflow-wrap:anywhere] hover:underline dark:text-ink-50">{document.name}</Link>
                      : <span className="font-serif text-base text-ink-900 [overflow-wrap:anywhere] dark:text-ink-50">{document.name}</span>}
                    <span className="block text-xs text-ink-600 dark:text-ink-400">{[folderText(document.folder), factsOf(document)].join(' · ')}</span>
                  </span>
                  <time dateTime={document.date} className="text-[13px] tabular-nums text-ink-600 dark:text-ink-400">{dayText(document.date)}</time>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {failed && <p role="alert" className="text-sm text-[hsl(var(--hl-red-fg))] dark:text-destructive">Non riesco a leggere gli altri documenti. Riprova.</p>}
      {next && (
        <Button type="button" size="lg" variant="secondary" loading={loading} onClick={() => void showMore()} className="justify-self-start">
          Mostra altri documenti
        </Button>
      )}
    </div>
  );
}

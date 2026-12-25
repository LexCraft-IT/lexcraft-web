import { useEffect, useState } from 'react';
import { cn } from '../../../lib/utils';
import { NOTE_WORDS_MAX, searchOwnNotes, type OwnNote } from '../../../services/ownNotesService';
import { readOwnNoteTarget } from '../../../utils/ownNoteTarget';
import { Arrive } from '../../ui/Arrive';
import { Button } from '../../ui/Button';
import { HistoryListSkeleton } from '../../ui/Skeleton';
import { OwnNoteEntry } from './OwnNoteEntry';
import { NOTES_UNREADABLE, isNoteShown, statusOf } from './ownNoteWords';
import { useOpenOwnNote } from './useOpenOwnNote';

const WORDS_DELAY_MS = 300;
const LINE = 'border-t border-slate-200 pt-4 text-[15px] text-slate-600 dark:border-slate-800 dark:text-slate-400';
const ROW = 'grid min-h-[44px] w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3.5 px-1 py-3 text-left md:grid-cols-[5.4rem_minmax(0,1fr)_auto]';

interface Reading { words: string; items: OwnNote[]; next: string | null; failed: boolean; moreFailed?: boolean }

/**
 * All the reader's notes and highlights, newest first, or those that hold the words written in the Cronologia's filter
 * (its «Note»): a page at a time. A reading that fails says so, and is never told as an empty list.
 */
export function OwnNotesList({ words, onShowAll }: { words: string; onShowAll: () => void }) {
  const asked = words.trim().slice(0, NOTE_WORDS_MAX);
  const [reading, setReading] = useState<Reading | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const open = useOpenOwnNote();

  useEffect(() => {
    let live = true;
    // The words change: the server stops looking for the old ones.
    const left = new AbortController();
    const timer = setTimeout(() => {
      searchOwnNotes({ words: asked, signal: left.signal }).then(
        ({ items, next }) => { if (live) setReading({ words: asked, items, next, failed: false }); },
        (error: unknown) => {
          if (!live) return;
          console.error('[own notes] reading failed', { status: statusOf(error) });
          setReading({ words: asked, items: [], next: null, failed: true });
        },
      );
    }, asked ? WORDS_DELAY_MS : 0);
    return () => {
      live = false;
      left.abort();
      clearTimeout(timer);
    };
  }, [asked, attempt]);

  const readMore = async () => {
    if (!reading?.next) return;
    setLoadingMore(true);
    try {
      const { items, next } = await searchOwnNotes({ words: reading.words, cursor: reading.next });
      // The words changed meanwhile: these rows are the old ones'.
      setReading((now) => (now === reading ? { ...now, items: [...now.items, ...items], next, moreFailed: false } : now));
    } catch (error) {
      console.error('[own notes] reading more failed', { status: statusOf(error) });
      setReading((now) => (now === reading ? { ...now, moreFailed: true } : now));
    } finally {
      setLoadingMore(false);
    }
  };

  const shown = reading?.items.filter(isNoteShown) ?? [];
  return (
    <Arrive loading={reading === null} placeholder={<><p role="status" className="sr-only">Leggo le tue note…</p><HistoryListSkeleton /></>}>
      {reading?.failed ? (
        <p role="alert" className={LINE}>
          {NOTES_UNREADABLE}{' '}
          <Button variant="link" onClick={() => { setReading(null); setAttempt((n) => n + 1); }}>Riprova</Button>
        </p>
      ) : shown.length === 0 && !reading?.next ? (
        reading?.words ? (
          <p role="status" className={LINE}>Nessuna nota con queste parole. <Button variant="link" onClick={onShowAll}>Mostra tutte</Button></p>
        ) : <p className={LINE}>Non hai ancora note. Seleziona un passo e premi Nota.</p>
      ) : (
        <ul className="border-b border-slate-200 dark:border-slate-800" aria-label="Le tue note ed evidenziazioni">
          {shown.map((note) => {
            const target = readOwnNoteTarget(note.normaKey);
            const entry = <OwnNoteEntry note={note} label={target.label} />;
            return (
              <li key={`${note.kind}-${note.id}`} data-own-note="" className="border-t border-slate-200 transition-colors hover:bg-slate-100/60 dark:border-slate-800 dark:hover:bg-slate-900/60">
                {target.kind === 'unknown' ? <div className={ROW}>{entry}</div> : (
                  // bare-button: a row of the list that is a whole entry, as the Cronologia's.
                  <button type="button" onClick={() => open(note)} className={cn(ROW, 'focus-visible:outline-none')}>{entry}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {reading?.next && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => void readMore()} loading={loadingMore}>
            {reading.words ? 'Cerca nelle note precedenti' : 'Mostra le note precedenti'}
          </Button>
          {reading.moreFailed && <p role="alert" className="text-sm text-slate-600 dark:text-slate-400">{NOTES_UNREADABLE} Riprova.</p>}
        </div>
      )}
    </Arrive>
  );
}

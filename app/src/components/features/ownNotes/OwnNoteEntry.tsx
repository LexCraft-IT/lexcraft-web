/**
 * One of the reader's notes or highlights as a line of an index (G-877), in ⌘K and in the Cronologia: what it is, what
 * it is on, its words with those found marked, the passage, the day. Everything is plain text: nothing is drawn as HTML.
 */
import type { ReactNode } from 'react';
import type { NoteSnippet, OwnNote } from '../../../services/ownNotesService';
import { getHighlightSwatch, highlightColorName } from '../../../utils/highlightColors';
import { ownNoteDay } from './ownNoteWords';

const LINE = 'block font-sans text-[13.5px]/[19px] text-ink-900 dark:text-ink-50';
const SMALL = 'block font-sans text-xs/[17px] text-ink-500 dark:text-ink-400';
/** The words found in a note, in the highlighter's own yellow, which has its pair for the dark theme. */
const FOUND = 'rounded-[2px] bg-[hsl(var(--hl-yellow-bg))] text-[hsl(var(--hl-yellow-fg))]';

/** A piece of a text with the words found in it marked. */
function Found({ snippet, className }: { snippet: NoteSnippet; className: string }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of snippet.ranges) {
    if (start > at) parts.push(snippet.text.slice(at, start));
    parts.push(<mark key={start} className={className}>{snippet.text.slice(start, end)}</mark>);
    at = end;
  }
  parts.push(snippet.text.slice(at));
  return <>{snippet.cutStart && '…'}{parts}{snippet.cutEnd && '…'}</>;
}

export function OwnNoteEntry({ note, label }: { note: OwnNote; label: string }) {
  const highlight = note.kind === 'highlight';
  const color = note.color ?? 'yellow';
  return (
    <>
      {/* The index's small capitals a little closer: «Evidenziato» is the longest, in the column of «Tema». */}
      <span className="col-span-full font-sans text-[11px]/4 font-semibold uppercase tracking-[0.02em] text-ink-500 md:col-span-1 md:leading-6 dark:text-ink-400">
        {highlight ? 'Evidenziato' : 'Nota'}
      </span>
      <span className="min-w-0">
        <span className="block font-serif text-lg/6 font-medium text-ink-900 dark:text-ink-50">{label}</span>
        <span className={`${LINE} line-clamp-2 [overflow-wrap:anywhere]`}>
          {highlight ? (
            // The whole of it in its colour, the words found in bold: a mark over a mark would not be seen.
            <span className="box-decoration-clone rounded-[2px] px-0.5" style={{ backgroundColor: getHighlightSwatch(color) }}>
              <Found snippet={note.text} className="bg-transparent font-semibold text-inherit" />
            </span>
          ) : <Found snippet={note.text} className={FOUND} />}
        </span>
        <span className={`${SMALL} line-clamp-1 [overflow-wrap:anywhere]`}>
          {highlight ? `in ${highlightColorName(color)}`
            : note.passage ? <>sul passo «<Found snippet={note.passage} className={FOUND} />»</>
            : 'nota generale, senza passo'}
        </span>
      </span>
      <span className="whitespace-nowrap font-sans text-xs/6 text-ink-500 dark:text-ink-400">{ownNoteDay(note.createdAt)}</span>
    </>
  );
}

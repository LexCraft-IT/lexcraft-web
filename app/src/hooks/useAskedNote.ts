import { useEffect, useEffectEvent, useSyncExternalStore, type RefObject } from 'react';
import type { Annotation, Highlight } from '../types';
import { resolveAnchors } from '../utils/articleAnnotations';
import { currentAskedNote, subscribeAskedNote, takeAskedNote } from '../utils/askedNote';
import { revealAnnotation } from '../utils/revealAnnotation';

/** The row that opened is brought into view first: the passage after it, or the two scrolls would fight. */
const AFTER_ROW_MS = 450;
/** The marks are drawn with the text, which may still be on its way. */
const TRY_AGAIN_MS = 200;
const TRIES = 15;

export const LOST_NOTE = 'Il passo non è più nel testo: ecco la tua nota';
export const lostHighlight = (text: string): string =>
  `Il passo non è più nel testo. Avevi evidenziato: «${text.length > 160 ? `${text.slice(0, 160).trimEnd()}…` : text}»`;

export interface AskedNoteSurface {
  /** False on a text that carries none of the reader's marks (a past one). */
  enabled: boolean;
  notes: readonly Annotation[];
  highlights: readonly Highlight[];
  /** The article the text on screen is: a note on an old section of it is not in the text. */
  articleId: string;
  /** The text's projection (rule 23), where the marks land. */
  plain: string;
  contentRef: RefObject<HTMLElement | null>;
  /** The highlights drawn again, if the reader had hidden them. */
  showHighlights: () => void;
  /** «Le tue note» open, on the note of this id. */
  openNotes: (id: string) => void;
  say: (message: string) => void;
}

/** The note's card in «Le tue note», brought into view and focused once the list is drawn. */
export function showNoteCard(root: () => HTMLElement | null, id: string): void {
  window.setTimeout(() => {
    const card = root()?.querySelector<HTMLElement>(`[data-spike-notes-list] [data-note-id="${CSS.escape(id)}"]`);
    card?.scrollIntoView({ block: 'nearest' });
    card?.focus({ preventScroll: true });
  }, AFTER_ROW_MS);
}

/** A passage inside the folded update notes: they open by their own command, which holds the fold. */
function unfold(root: HTMLElement, id: string) {
  const piece = root.querySelector(`[data-note-id="${CSS.escape(id)}"], [data-highlight="${CSS.escape(id)}"]`);
  if (piece?.closest('.vlx-updates-body')) root.querySelector<HTMLElement>('.vlx-updates-toggle[aria-expanded="false"]')?.click();
}

/**
 * The note asked from ⌘K or the Cronologia (`utils/askedNote.ts`), once this surface holds it: its passage scrolled to
 * and lit, as «Vai al passo»; a note on no passage in «Le tue note»; one whose words are no longer there said so, and
 * shown all the same.
 */
export function useAskedNote({ enabled, notes, highlights, articleId, plain, contentRef, showHighlights, openNotes, say }: AskedNoteSurface): void {
  const asked = useSyncExternalStore(subscribeAskedNote, currentAskedNote, currentAskedNote);
  const note = enabled && asked?.kind === 'note' ? notes.find((n) => n.id === asked.id) : undefined;
  const highlight = enabled && asked?.kind === 'highlight' ? highlights.find((h) => h.id === asked.id) : undefined;

  const show = useEffectEvent((held: { note?: Annotation; highlight?: Highlight }) => {
    if (held.note && (!held.note.anchorText || held.note.startOffset === undefined)) {
      openNotes(held.note.id);
      return;
    }
    const mark = held.note ?? held.highlight;
    if (!mark) return;
    const lands = mark.articleId === articleId
      && resolveAnchors(plain, held.highlight ? [held.highlight] : [], held.note ? [held.note] : []).length > 0;
    if (!lands) {
      if (held.note) openNotes(held.note.id);
      say(held.highlight ? lostHighlight(held.highlight.text) : LOST_NOTE);
      return;
    }
    if (held.highlight) showHighlights();
    const target = { kind: held.note ? 'note' as const : 'highlight' as const, id: mark.id };
    const reveal = (left: number) => {
      const root = contentRef.current;
      if (root) {
        unfold(root, target.id);
        if (revealAnnotation(root, target)) return;
      }
      if (left > 0) window.setTimeout(() => reveal(left - 1), TRY_AGAIN_MS);
    };
    window.setTimeout(() => reveal(TRIES), AFTER_ROW_MS);
  });

  useEffect(() => {
    if (asked && (note || highlight) && takeAskedNote(asked)) show({ note, highlight });
  }, [asked, note, highlight]);
}

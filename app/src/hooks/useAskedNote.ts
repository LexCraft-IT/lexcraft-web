import { useEffect, useEffectEvent, useSyncExternalStore, type RefObject } from 'react';
import { annotationService } from '../services/annotationService';
import { highlightService } from '../services/highlightService';
import type { Annotation, Highlight } from '../types';
import { resolveAnchors } from '../utils/articleAnnotations';
import { currentAskedNote, subscribeAskedNote, takeAskedNote, type AskedNote } from '../utils/askedNote';
import { revealAnnotation } from '../utils/revealAnnotation';
import { scrollToMiddle } from '../utils/scrollParent';
import { rangeFromPlainOffsets } from '../utils/selectionOffset';
import { annotationApiToStore, highlightApiToStore } from '../utils/storeApiMappers';

/** The row that opened is brought into view first: the passage after it, or the two scrolls would fight. */
const AFTER_ROW_MS = 450;
/** The marks are drawn with the text, which may still be on its way. */
const TRY_AGAIN_MS = 200;
const TRIES = 15;
/** How long a reader of the same article waits for the note to be among its own before it shows it as it can. */
const NOT_HELD_MS = 2_500;
/** A past text, or none: longer, since the text in force may be on its way in another reader. */
const NOT_MARKED_MS = 6_000;

export const LOST_NOTE = 'Il passo non è più nel testo: ecco la tua nota';
const short = (text: string): string => (text.length > 160 ? `${text.slice(0, 160).trimEnd()}…` : text);
export const lostHighlight = (text: string): string => `Il passo non è più nel testo. Avevi evidenziato: «${short(text)}»`;
export const lostNote = (text: string): string => `Il passo non è più nel testo: ecco la tua nota: «${short(text)}»`;
export const noteHere = (text: string): string => `La tua nota: «${short(text)}»`;
export const highlightHere = (text: string): string => `Avevi evidenziato: «${short(text)}»`;
export const NOTE_GONE = 'Questa nota non c’è più.';
export const NOTE_UNREAD = 'La tua nota non si legge in questo momento. Riprova.';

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
  /** The text alone, whose words the offsets count; absent where none is drawn. */
  textRef?: RefObject<HTMLElement | null>;
  /** Whether a stored key is on this text, also when it was written another way. */
  isHere: (wireKey: string) => boolean;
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

/** A note no mark of this text shows, lit through its block: no element is added to the text (rule 23). */
function lightWords(root: HTMLElement, start: number, end: number): boolean {
  const at = rangeFromPlainOffsets(root, start, end)?.startContainer.parentElement;
  const block = at?.closest<HTMLElement>('.vlx-b, .vlx-dec-para') ?? at;
  if (!block) return false;
  if (block.closest('.vlx-updates-body')) root.querySelector<HTMLElement>('.vlx-updates-toggle[aria-expanded="false"]')?.click();
  scrollToMiddle(block, 'smooth');
  block.classList.add('vlx-flash');
  window.setTimeout(() => block.classList.remove('vlx-flash'), 1600);
  return true;
}

async function readAsked({ kind, id, wireKey }: AskedNote): Promise<{ note?: Annotation; highlight?: Highlight }> {
  if (kind === 'note') {
    const row = (await annotationService.getByNormaKey(wireKey)).find((one) => one.id === id);
    return row ? { note: annotationApiToStore(row) } : {};
  }
  const row = (await highlightService.getByNormaKey(wireKey)).find((one) => one.id === id);
  return row ? { highlight: highlightApiToStore(row) } : {};
}

/**
 * The note asked from ⌘K or the Cronologia (`utils/askedNote.ts`), once this surface holds it: its passage scrolled to
 * and lit, as «Vai al passo»; a note on no passage in «Le tue note»; one whose words are no longer there said so, and
 * shown all the same. One this text cannot carry — kept under a key written another way, or asked on a past text — is
 * read by itself and told in the notification, its passage lit where the words are: never an article opened in silence.
 */
export function useAskedNote({ enabled, notes, highlights, articleId, plain, contentRef, textRef, isHere, showHighlights, openNotes, say }: AskedNoteSurface): void {
  const asked = useSyncExternalStore(subscribeAskedNote, currentAskedNote, currentAskedNote);
  const heldNote = asked?.kind === 'note' ? notes.find((n) => n.id === asked.id) : undefined;
  const heldHighlight = asked?.kind === 'highlight' ? highlights.find((h) => h.id === asked.id) : undefined;
  const note = enabled ? heldNote : undefined;
  const highlight = enabled ? heldHighlight : undefined;
  const waits = asked !== null && !note && !highlight && isHere(asked.wireKey);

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

  const showApart = useEffectEvent(async (one: AskedNote) => {
    let found: { note?: Annotation; highlight?: Highlight };
    try {
      found = heldNote || heldHighlight ? { note: heldNote, highlight: heldHighlight } : await readAsked(one);
    } catch (error) {
      console.error('[own notes] reading the note asked failed', { status: (error as { status?: unknown } | null)?.status });
      say(NOTE_UNREAD);
      return;
    }
    const mark = found.note ?? found.highlight;
    if (!mark) {
      say(NOTE_GONE);
      return;
    }
    const [anchor] = resolveAnchors(plain, found.highlight ? [found.highlight] : [], found.note ? [found.note] : []);
    const root = textRef?.current;
    const lit = !!anchor && !!root && lightWords(root, anchor.start, anchor.end);
    const onWords = !!found.highlight || !!found.note?.anchorText;
    // «No longer in the text» only of the text in force: a past one, or none, says nothing of it.
    if (onWords && !lit && enabled) say(found.note ? lostNote(found.note.text) : lostHighlight(mark.text));
    else say(found.note ? noteHere(found.note.text) : highlightHere(mark.text));
  });
  useEffect(() => {
    if (!asked || !waits) return undefined;
    const timer = window.setTimeout(() => {
      if (takeAskedNote(asked)) void showApart(asked);
    }, enabled ? NOT_HELD_MS : NOT_MARKED_MS);
    return () => window.clearTimeout(timer);
  }, [asked, waits, enabled]);
}

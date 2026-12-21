/**
 * The words a note or a gloss is being written on, kept marked in the text while the editor has the focus. The browser's
 * own selection is lost when the focus moves into the editor, so the reader would no longer see what the note is about:
 * the span is painted with the CSS Custom Highlight API (`::highlight(vlx-composing)`, index.css), which adds no element
 * and changes no node of the text (root rule 23). One span on the page at a time — the last reader to mark one owns it,
 * and only its owner clears it. Where the API is missing every call is a no-op, as for «Cerca nel testo»
 * (`findHighlights.ts`) and the gloss's words (`glossPassage.ts`).
 */

const NAME = 'vlx-composing';
let owner: string | null = null;

const supported = () => typeof CSS !== 'undefined' && !!CSS.highlights && typeof Highlight !== 'undefined';

export function showComposingMark(ownerId: string, range: Range | null): void {
  if (!supported()) return;
  if (!range) {
    clearComposingMark(ownerId);
    return;
  }
  owner = ownerId;
  CSS.highlights.set(NAME, new Highlight(range));
}

export function clearComposingMark(ownerId: string): void {
  if (!supported() || owner !== ownerId) return;
  owner = null;
  CSS.highlights.delete(NAME);
}

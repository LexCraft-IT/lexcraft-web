import { useEffect, type RefObject } from 'react';
import { isExactSelection, wholeWordsRange } from '../utils/inkSelection';

/** The spans a citation is drawn as (a norm's, a decision's); a citation cut by a highlight is several sharing one key. */
const CITATION = '.citation-hover, .decision-cite';
const keyOf = (el: Element) => el.getAttribute('data-cache-key') ?? el.getAttribute('data-decision-path') ?? '';

/**
 * `range` as the reader means it: each edge that cuts a word moved to the word's edge (as the highlighter takes it,
 * `wholeWordsRange`), then widened over every citation it touches, all of that citation's pieces (the spans in a row a
 * highlight cut it into, never the same norm cited again further on). Selecting part of
 * «codice penale» in «art. 575 codice penale» takes the citation whole (the owners' walkthrough, 12 December 2026:
 * «L'evidenziatore lo fa… voglio che sia fatto anche per il selettore generico»).
 */
export function readerRange(root: HTMLElement, range: Range): Range {
  const widened = wholeWordsRange(root, range);
  const all = [...root.querySelectorAll(CITATION)];
  const touched = all.filter((el) => widened.intersectsNode(el));
  if (touched.length === 0) return widened;
  // A citation a highlight cut is several spans in a row with one key; the key is the norm's or the decision's, so the
  // same citation written again further on shares it: only the pieces with nothing visible between them are one.
  const pieces = new Set(touched);
  const joined = (a: Element, b: Element) => {
    const gap = document.createRange();
    gap.setStartAfter(a);
    gap.setEndBefore(b);
    return keyOf(a) !== '' && keyOf(a) === keyOf(b) && gap.toString() === '';
  };
  for (let i = all.indexOf(touched[0]); i > 0 && joined(all[i - 1], all[i]); i -= 1) pieces.add(all[i - 1]);
  for (let i = all.indexOf(touched[touched.length - 1]); i < all.length - 1 && joined(all[i], all[i + 1]); i += 1) pieces.add(all[i + 1]);
  const result = widened === range ? range.cloneRange() : widened;
  for (const piece of pieces) {
    const around = document.createRange();
    around.selectNodeContents(piece);
    if (result.compareBoundaryPoints(Range.START_TO_START, around) > 0) result.setStart(around.startContainer, around.startOffset);
    if (result.compareBoundaryPoints(Range.END_TO_END, around) < 0) result.setEnd(around.endContainer, around.endOffset);
  }
  return result;
}

/**
 * The selection made with the pointer in a reading surface's text (`rootRef`), set to `readerRange` as the press ends:
 * what is seen selected, copied, noted or highlighted is whole words and whole citations. Alt held while selecting
 * keeps the piece exactly (`isExactSelection`, the highlighter's rule); a selection made from the keyboard is left as
 * made (the listener is the pointer's). Its direction is kept, so Shift and the arrows go on from where they were.
 */
export function useWholeWordSelection(rootRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    // In the capture phase: before the selection's own readers (the selection bar) take it on the way up.
    const onPointerUp = () => {
      const selection = document.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
      const range = selection.getRangeAt(0);
      if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;
      if (isExactSelection(selection)) return;
      const snapped = readerRange(root, range);
      if (snapped === range
        || (snapped.compareBoundaryPoints(Range.START_TO_START, range) === 0 && snapped.compareBoundaryPoints(Range.END_TO_END, range) === 0)) return;
      const backward = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset
        && !(selection.anchorNode === range.startContainer && selection.anchorOffset === range.startOffset);
      if (backward) selection.setBaseAndExtent(snapped.endContainer, snapped.endOffset, snapped.startContainer, snapped.startOffset);
      else selection.setBaseAndExtent(snapped.startContainer, snapped.startOffset, snapped.endContainer, snapped.endOffset);
    };
    root.addEventListener('pointerup', onPointerUp, true);
    root.addEventListener('mouseup', onPointerUp, true);
    return () => {
      root.removeEventListener('pointerup', onPointerUp, true);
      root.removeEventListener('mouseup', onPointerUp, true);
    };
  });
}

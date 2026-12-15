import { useEffect, useId, type RefObject } from 'react';
import { rangeFromPlainOffsets } from '../utils/selectionOffset';
import { clearComposingMark, showComposingMark } from '../utils/composingMark';

/** The span a note or a gloss is being written on: `start` and the words, in the projection the anchors count in. */
export interface ComposingSpan {
  start: number;
  text: string;
}

/**
 * Keeps `span` marked over the reader's text root while its editor is open (`utils/composingMark.ts`): the selection that
 * opened the editor is gone by then. `plain` is the projection `start` counts in; a span that no longer reads the same
 * there (the text changed under the editor) is not painted. A redraw of the text (`contentKey`) paints it on the new nodes.
 */
export function useComposingMark(
  textRootRef: RefObject<HTMLElement | null>,
  plain: string,
  span: ComposingSpan | null,
  contentKey: string,
) {
  const owner = useId();
  const start = span?.start;
  const text = span?.text;
  useEffect(() => {
    const root = textRootRef.current;
    const lands = start !== undefined && text !== undefined && text.length > 0 && plain.startsWith(text, start);
    const range = root && lands ? rangeFromPlainOffsets(root, start, start + text.length) : null;
    if (range) showComposingMark(owner, range);
    else clearComposingMark(owner);
  }, [owner, textRootRef, plain, start, text, contentKey]);
  useEffect(() => () => clearComposingMark(owner), [owner]);
}

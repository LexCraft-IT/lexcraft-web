import { useEffect, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { READER_SLOT_ATTR } from '../../../utils/selectionOffset';

export interface TextSlotProps {
  /** The reader's text root, where the blocks are. */
  rootRef: RefObject<HTMLElement | null>;
  /** The block the slot stands after. Looked up again at every render: `SafeHTML` replaces every node on a redraw. */
  after: (root: HTMLElement) => Element | null;
  /** The classes of the slot's own element: the text's serif, figures and size are the source's, the slot speaks the app's. */
  className?: string;
  children: ReactNode;
}

/**
 * A place of the page's own inside a source's text, after one of its blocks (R1: the line under an article's rubrica
 * that says what text this is). One element, the page's and not the source's: `READER_SLOT_ATTR` keeps it out of the
 * stored offsets, the find and the copy (`selectionOffset.ts`, as a `BlockSpace`'s); the host's own classes keep it
 * out of a native selection too (`select-none` where it holds no field). A redraw of the text takes it away with every node: it is put back after its block. While the block
 * is not there (the text still coming, a text without it) the slot is nowhere and draws nothing.
 */
/** Puts the host after its block (or takes it out when the block is not there); whether it stands in the text. */
function placeSlot(host: HTMLElement, root: HTMLElement | null, after: (root: HTMLElement) => Element | null, className: string): boolean {
  if (host.className !== className) host.className = className;
  const target = root ? after(root) : null;
  if (target && host.previousElementSibling !== target) target.after(host);
  if (!target && host.isConnected) host.remove();
  return host.isConnected;
}

export function TextSlot({ rootRef, after, className = '', children }: TextSlotProps) {
  const [host] = useState(() => {
    const el = document.createElement('div');
    el.setAttribute(READER_SLOT_ATTR, '');
    return el;
  });
  const [placed, setPlaced] = useState(false);

  // After every render on purpose: a redraw of the text comes with no prop of this one. Its updates are guarded. In the
  // layout phase, so it stands before the paint; and again after it, for a text root drawn later in the same commit
  // (its ref is set after this effect when it comes after the slot in the tree).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => setPlaced(placeSlot(host, rootRef.current, after, className)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPlaced(placeSlot(host, rootRef.current, after, className)));


  // Gone with its reader, it leaves the text.
  useEffect(() => () => host.remove(), [host]);

  return placed ? createPortal(children, host) : null;
}

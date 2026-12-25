import { useRef } from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation, Highlight } from '../types';
import { askNote, currentAskedNote, forgetAskedNote } from '../utils/askedNote';
import { LOST_NOTE, lostHighlight, useAskedNote } from './useAskedNote';

const revealAnnotation = vi.hoisted(() => vi.fn(() => true));
vi.mock('../utils/revealAnnotation', () => ({ revealAnnotation }));

const plain = 'Qualunque fatto doloso o colposo, che cagiona ad altri un danno ingiusto';
const passage = 'cagiona ad altri';
const note = (over: Partial<Annotation> = {}): Annotation => ({
  id: 'n1', normaKey: 'k', articleId: '2043', text: 'verificare', createdAt: '', anchorText: passage, startOffset: plain.indexOf(passage), ...over,
});
const highlight = (over: Partial<Highlight> = {}): Highlight => ({
  id: 'h1', normaKey: 'k', articleId: '2043', text: 'danno ingiusto', color: 'yellow', rangeSerialized: '', startOffset: plain.indexOf('danno ingiusto'), ...over,
});

const showHighlights = vi.fn();
const openNotes = vi.fn();
const say = vi.fn();
function Reader({ notes = [], highlights = [], enabled = true }: { notes?: Annotation[]; highlights?: Highlight[]; enabled?: boolean }) {
  const contentRef = useRef<HTMLDivElement>(null);
  useAskedNote({ enabled, notes, highlights, articleId: '2043', plain, contentRef, showHighlights, openNotes, say });
  return <div ref={contentRef} />;
}
const later = () => act(() => { vi.advanceTimersByTime(5_000); });

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); revealAnnotation.mockReturnValue(true); });
afterEach(() => { forgetAskedNote(); vi.useRealTimers(); });

describe('useAskedNote', () => {
  it('brings the note\'s passage into view once its notes are read, and once only', () => {
    askNote('note', 'n1');
    const { rerender } = render(<Reader />);
    later();
    expect(revealAnnotation).not.toHaveBeenCalled();
    rerender(<Reader notes={[note()]} />);
    later();
    expect(revealAnnotation).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLElement), { kind: 'note', id: 'n1' });
    expect(currentAskedNote()).toBeNull();
    expect(say).not.toHaveBeenCalled();
    rerender(<Reader notes={[note()]} highlights={[highlight()]} />);
    later();
    expect(revealAnnotation).toHaveBeenCalledTimes(1);
  });

  it('works on an article already open', () => {
    render(<Reader notes={[note()]} />);
    act(() => askNote('note', 'n1'));
    later();
    expect(revealAnnotation).toHaveBeenCalledTimes(1);
  });

  it('shows the highlights again before it lights one, and waits for the text to be drawn', () => {
    revealAnnotation.mockReturnValueOnce(false).mockReturnValueOnce(false);
    askNote('highlight', 'h1');
    render(<Reader highlights={[highlight()]} />);
    later();
    expect(showHighlights).toHaveBeenCalledTimes(1);
    expect(revealAnnotation).toHaveBeenCalledTimes(3);
  });

  it('opens «Le tue note» for a note on no passage, with nothing said', () => {
    askNote('note', 'n1');
    render(<Reader notes={[note({ anchorText: undefined, startOffset: undefined })]} />);
    later();
    expect(openNotes).toHaveBeenCalledExactlyOnceWith('n1');
    expect(say).not.toHaveBeenCalled();
    expect(revealAnnotation).not.toHaveBeenCalled();
  });

  it('says the passage is gone, and shows the note or the words highlighted all the same', () => {
    askNote('note', 'n1');
    const { unmount } = render(<Reader notes={[note({ startOffset: 0 })]} />);
    expect(openNotes).toHaveBeenCalledWith('n1');
    expect(say).toHaveBeenCalledWith(LOST_NOTE);
    unmount();
    askNote('highlight', 'h1');
    render(<Reader highlights={[highlight({ articleId: '2043/brocardi/ratio' })]} />);
    expect(say).toHaveBeenLastCalledWith(lostHighlight('danno ingiusto'));
    later();
    expect(revealAnnotation).not.toHaveBeenCalled();
  });

  it('leaves it alone on a past text, and forgets one nobody took within a minute', () => {
    askNote('note', 'n1');
    const { rerender } = render(<Reader notes={[note()]} enabled={false} />);
    act(() => { vi.advanceTimersByTime(61_000); });
    expect(currentAskedNote()).not.toBeNull();
    rerender(<Reader notes={[note()]} />);
    later();
    expect(revealAnnotation).not.toHaveBeenCalled();
  });
});

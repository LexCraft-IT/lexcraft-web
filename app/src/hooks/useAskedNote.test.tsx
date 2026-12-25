import { useRef } from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation, Highlight } from '../types';
import { askNote, currentAskedNote, forgetAskedNote } from '../utils/askedNote';
import { LOST_NOTE, NOTE_GONE, NOTE_UNREAD, lostHighlight, lostNote, noteHere, useAskedNote } from './useAskedNote';

const revealAnnotation = vi.hoisted(() => vi.fn(() => true));
vi.mock('../utils/revealAnnotation', () => ({ revealAnnotation }));
const getNotes = vi.hoisted(() => vi.fn());
vi.mock('../services/annotationService', () => ({ annotationService: { getByNormaKey: getNotes } }));

const plain = 'Qualunque fatto doloso o colposo, che cagiona ad altri un danno ingiusto';
const passage = 'cagiona ad altri';
const WIRE = 'codice-civile--2043::art::2043';
const row = (over = {}) => ({ id: 'n1', normaKey: WIRE, content: 'verificare', createdAt: '', textContext: passage, position: plain.indexOf(passage), ...over });
const settle = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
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
  useAskedNote({ enabled, notes, highlights, articleId: '2043', plain, contentRef, textRef: contentRef, isHere: (key) => key === WIRE, showHighlights, openNotes, say });
  return <div ref={contentRef}><p className="vlx-b">{plain}</p></div>;
}
const later = () => act(() => { vi.advanceTimersByTime(5_000); });

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); revealAnnotation.mockReturnValue(true); });
afterEach(() => { forgetAskedNote(); vi.useRealTimers(); });

describe('useAskedNote', () => {
  it('brings the note\'s passage into view once its notes are read, and once only', () => {
    askNote('note', 'n1', WIRE);
    const { rerender } = render(<Reader />);
    act(() => { vi.advanceTimersByTime(2_000); });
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
    act(() => askNote('note', 'n1', WIRE));
    later();
    expect(revealAnnotation).toHaveBeenCalledTimes(1);
  });

  it('shows the highlights again before it lights one, and waits for the text to be drawn', () => {
    revealAnnotation.mockReturnValueOnce(false).mockReturnValueOnce(false);
    askNote('highlight', 'h1', WIRE);
    render(<Reader highlights={[highlight()]} />);
    later();
    expect(showHighlights).toHaveBeenCalledTimes(1);
    expect(revealAnnotation).toHaveBeenCalledTimes(3);
  });

  it('opens «Le tue note» for a note on no passage, with nothing said', () => {
    askNote('note', 'n1', WIRE);
    render(<Reader notes={[note({ anchorText: undefined, startOffset: undefined })]} />);
    later();
    expect(openNotes).toHaveBeenCalledExactlyOnceWith('n1');
    expect(say).not.toHaveBeenCalled();
    expect(revealAnnotation).not.toHaveBeenCalled();
  });

  it('says the passage is gone, and shows the note or the words highlighted all the same', () => {
    askNote('note', 'n1', WIRE);
    const { unmount } = render(<Reader notes={[note({ startOffset: 0 })]} />);
    expect(openNotes).toHaveBeenCalledWith('n1');
    expect(say).toHaveBeenCalledWith(LOST_NOTE);
    unmount();
    askNote('highlight', 'h1', WIRE);
    render(<Reader highlights={[highlight({ articleId: '2043/brocardi/ratio' })]} />);
    expect(say).toHaveBeenLastCalledWith(lostHighlight('danno ingiusto'));
    later();
    expect(revealAnnotation).not.toHaveBeenCalled();
  });

  it('reads by itself a note kept under a key written another way, lights its words and tells it', async () => {
    getNotes.mockResolvedValue([row()]);
    askNote('note', 'n1', WIRE);
    const { container } = render(<Reader />);
    await settle(2_600);
    expect(getNotes).toHaveBeenCalledExactlyOnceWith(WIRE);
    expect(container.querySelector('.vlx-b')).toHaveClass('vlx-flash');
    expect(say).toHaveBeenCalledExactlyOnceWith(noteHere('verificare'));
  });

  it('never leaves an article opened in silence: the passage gone, the note gone, the note not readable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Reader />);
    for (const [answer, words] of [
      [() => Promise.resolve([row({ position: 0 })]), lostNote('verificare')],
      [() => Promise.resolve([]), NOTE_GONE],
      [() => Promise.reject({ status: 500 }), NOTE_UNREAD],
    ] as const) {
      getNotes.mockImplementationOnce(answer);
      act(() => askNote('note', 'n1', WIRE));
      await settle(2_600);
      expect(say).toHaveBeenLastCalledWith(words);
    }
  });

  it('on a past text tells the note, after the text in force had its time to come', async () => {
    askNote('note', 'n1', WIRE);
    render(<Reader notes={[note({ startOffset: 0 })]} enabled={false} />);
    await settle(3_000);
    expect(say).not.toHaveBeenCalled();
    await settle(3_100);
    expect(say).toHaveBeenCalledExactlyOnceWith(noteHere('verificare'));
  });

  it('leaves alone one that is on another text, and forgets one nobody took within a minute', () => {
    askNote('note', 'n1', 'altro');
    const { rerender } = render(<Reader notes={[note()]} enabled={false} />);
    act(() => { vi.advanceTimersByTime(61_000); });
    expect(currentAskedNote()).not.toBeNull();
    rerender(<Reader notes={[note()]} />);
    later();
    expect(revealAnnotation).not.toHaveBeenCalled();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NoteToolButton } from './NoteToolButton';
import { HighlighterButton } from './HighlighterButton';
import { appStore } from '../../../store/useAppStore';
import { registerInkTarget } from '../../../utils/inkTargets';

const desktopApp = vi.hoisted(() => ({ inApp: false }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => desktopApp.inApp }));

afterEach(() => {
  desktopApp.inApp = false;
  appStore.setState({ readingTool: null, noteToolKind: 'note' });
  window.getSelection()?.removeAllRanges();
});

const tool = () => screen.getByRole('button', { name: 'Strumento nota (nota personale)' });
const glossTool = () => screen.getByRole('button', { name: 'Strumento nota (glossa)' });

/** A text that takes notes, its words selected: what each reader's selection bar registers. */
function selectedText() {
  const p = document.createElement('p');
  p.textContent = 'Il danno ingiusto obbliga al risarcimento.';
  document.body.appendChild(p);
  const range = document.createRange();
  range.setStart(p.firstChild!, 3);
  range.setEnd(p.firstChild!, 8);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  const note = vi.fn();
  const unregister = registerInkTarget({ holds: (r) => p.contains(r.commonAncestorContainer), read: () => ({ apply: vi.fn(), note }) });
  return { note, done: () => { unregister(); p.remove(); } };
}

describe('NoteToolButton — the note tool, beside the highlighter (A4 §6)', () => {
  it('with nothing selected, a press turns the tool on and another turns it off; on, it turns the highlighter off', () => {
    render(<><HighlighterButton /><NoteToolButton gloss /></>);
    expect(tool()).toHaveAccessibleName('Strumento nota (nota personale)');
    fireEvent.click(screen.getByRole('button', { name: /^Evidenziatore \(/ }));
    expect(appStore.getState().readingTool).toBe('highlight');
    fireEvent.click(tool());
    expect(appStore.getState().readingTool).toBe('note');
    expect(tool()).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^Evidenziatore \(/ })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(tool());
    expect(appStore.getState().readingTool).toBeNull();
  });

  it('with words selected, a press opens the editor of a note on them at once and leaves the tool off', () => {
    const text = selectedText();
    try {
      render(<NoteToolButton gloss />);
      fireEvent.pointerDown(tool());
      fireEvent.click(tool());
      expect(text.note).toHaveBeenCalledExactlyOnceWith('note');
      expect(appStore.getState().readingTool).toBeNull();
    } finally {
      text.done();
    }
  });

  it('has a toggle a kind, no menu (Luca 28-11): «Glossa» turns the tool on writing glosses, and with words selected opens its editor on them', () => {
    render(<NoteToolButton gloss />);
    expect(screen.queryByRole('button', { name: 'Tipo di nota' })).toBeNull();
    fireEvent.click(glossTool());
    expect(appStore.getState()).toMatchObject({ readingTool: 'note', noteToolKind: 'gloss' });
    expect(glossTool()).toHaveAttribute('aria-pressed', 'true');
    expect(tool()).toHaveAttribute('aria-pressed', 'false');
    // The note's toggle, pressed while the gloss is on, switches the kind (the tool stays on).
    fireEvent.click(tool());
    expect(appStore.getState()).toMatchObject({ readingTool: 'note', noteToolKind: 'note' });
    fireEvent.click(tool());
    expect(appStore.getState().readingTool).toBeNull();

    const text = selectedText();
    try {
      fireEvent.pointerDown(glossTool());
      fireEvent.click(glossTool());
      expect(text.note).toHaveBeenCalledExactlyOnceWith('gloss');
      expect(appStore.getState()).toMatchObject({ readingTool: null, noteToolKind: 'gloss' });
    } finally {
      text.done();
    }
  });

  it('where the reader has no discussions, the toggle alone, writing personal notes whatever was chosen elsewhere', () => {
    appStore.setState({ noteToolKind: 'gloss' });
    const text = selectedText();
    try {
      render(<NoteToolButton />);
      expect(screen.queryByRole('button', { name: 'Tipo di nota' })).toBeNull();
      expect(tool()).toHaveAccessibleName('Strumento nota (nota personale)');
      fireEvent.pointerDown(tool());
      fireEvent.click(tool());
      expect(text.note).toHaveBeenCalledExactlyOnceWith('note');
    } finally {
      text.done();
    }
  });

  it('Esc turns it off, and it goes off when the last bar holding it leaves the screen', async () => {
    const first = render(<NoteToolButton />);
    fireEvent.click(tool());
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(appStore.getState().readingTool).toBeNull();
    fireEvent.click(tool());
    expect(appStore.getState().readingTool).toBe('note');
    first.unmount();
    await act(async () => {});
    expect(appStore.getState().readingTool).toBeNull();
  });

  it('a highlighter\'s bar going leaves the note tool on', async () => {
    const highlighter = render(<HighlighterButton />);
    render(<NoteToolButton />);
    fireEvent.click(tool());
    highlighter.unmount();
    await act(async () => {});
    expect(appStore.getState().readingTool).toBe('note');
  });

  it('in the desktop app writes personal notes only, and offers no «Glossa» that would not be public (G-850)', () => {
    desktopApp.inApp = true;
    appStore.setState({ noteToolKind: 'gloss' });
    render(<NoteToolButton gloss />);
    expect(screen.queryByRole('button', { name: 'Strumento nota (glossa)' })).toBeNull();
    expect(tool()).toBeInTheDocument();
  });
});

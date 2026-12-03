import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Framer reads the preference once per module; the test sets it per case.
const motion = vi.hoisted(() => ({ reduce: false }));
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  useReducedMotion: () => motion.reduce,
}));

import { UPLOAD } from '../../../lib/motion';
import { DropZone } from '../../features/documents/DropZone';
import { UploadStatus } from '../UploadStatus';

afterEach(() => {
  vi.useRealTimers();
  motion.reduce = false;
});

describe('UploadStatus — honest progress', () => {
  it('draws no percentage when the work reports none, only the stage in words', () => {
    render(<UploadStatus stage="working" name="atto.txt" words="Lettura…" />);
    expect(document.querySelector('[data-upload-percent]')).toBeNull();
    expect(screen.getByText('Lettura…', { selector: '[data-upload-words]' })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\d+\s?%/);
  });

  it('draws the percentage when the progress is real', () => {
    render(<UploadStatus stage="working" name="atto.pdf" words="Invio…" progress={42} />);
    expect(document.querySelector('[data-upload-percent]')?.textContent).toBe('42%');
  });

  it('fades the name near the end of a real progress', () => {
    render(<UploadStatus stage="working" name="atto.pdf" words="Invio…" progress={96} />);
    expect(document.querySelector<HTMLElement>('[data-upload-name]')?.style.opacity).toBe('0');
  });

  it('says its stage in a polite live region', () => {
    render(<UploadStatus stage="working" name="atto.txt" words="Cerco le citazioni…" />);
    const live = screen.getByRole('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.textContent).toBe('Cerco le citazioni…: atto.txt');
  });
});

describe('UploadStatus — the stages', () => {
  it('goes fill, confirm, then folds into the «Caricato» pill, with a spark', () => {
    vi.useFakeTimers();
    const { container } = render(<UploadStatus stage="done" name="atto.txt" words="x" />);
    const root = container.querySelector('[data-upload]')!;
    expect(root.getAttribute('data-step')).toBe('fill');
    act(() => void vi.advanceTimersByTime(UPLOAD.fill));
    expect(root.getAttribute('data-step')).toBe('confirm');
    act(() => void vi.advanceTimersByTime(UPLOAD.confirm));
    expect(root.getAttribute('data-step')).toBe('pill');
  });

  it('under reduced motion goes straight to the pill: no fill, no spark', async () => {
    motion.reduce = true;
    const { container } = render(<UploadStatus stage="done" name="atto.txt" words="x" />);
    expect(container.querySelector('[data-step="pill"]')).not.toBeNull();
    expect(container.querySelector('[data-upload-fill]')).toBeNull();
    expect(await screen.findByText('Caricato')).toBeTruthy();
    expect(container.querySelector('[data-upload-spark]')).toBeNull();
  });
});

describe('DropZone — upload states', () => {
  const base = { phase: 'idle' as const, landings: 0, touch: false, busy: false, onChoose: () => {} };

  it('at rest and over: the drop words', () => {
    const { rerender } = render(<DropZone {...base} />);
    expect(screen.getByRole('button').textContent).toContain('Trascina qui il documento');
    rerender(<DropZone {...base} phase="over" />);
    expect(screen.getByRole('button').textContent).toContain('Rilascia per leggerlo');
  });

  it('working: the status replaces the box', () => {
    render(<DropZone {...base} busy upload={{ stage: 'working', name: 'a.txt', words: 'Lettura…' }} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.querySelector('[data-upload="working"]')).not.toBeNull();
  });

  it('error: the box stays, to try again, with the reason as an alert', () => {
    render(<DropZone {...base} upload={{ stage: 'error', reason: 'Il file supera 15 MB.' }} />);
    expect(screen.getByRole('button')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Il file supera 15 MB.');
  });
});

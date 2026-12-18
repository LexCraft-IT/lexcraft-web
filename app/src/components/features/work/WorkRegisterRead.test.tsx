import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useWorkWrite, workFailure } from './WorkRegisterRead';

describe('useWorkWrite', () => {
  it('sends a write once when it is run twice before the first ends', async () => {
    const { result } = renderHook(() => useWorkWrite());
    let finish: () => void = () => undefined;
    const write = vi.fn(() => new Promise<string>((resolve) => { finish = () => resolve('ok'); }));
    let first!: Promise<string | undefined>;
    let second!: Promise<string | undefined>;
    act(() => {
      first = result.current.run(write, 'no');
      second = result.current.run(write, 'no');
    });
    expect(await second).toBeUndefined();
    await act(async () => { finish(); await first; });
    expect(write).toHaveBeenCalledTimes(1);
    expect(await first).toBe('ok');
    await act(async () => { await result.current.run(async () => 'again', 'no'); });
    expect(result.current.busy).toBe(false);
  });
});

describe('workFailure', () => {
  const rejected = (status: number, data: unknown = {}) => ({ status, message: 'Importazione in corso: riprovare tra poco.', data });

  it('says the server\'s words for a refusal of a 4xx kind, and for the 503 of an import that holds Work', () => {
    expect(workFailure(rejected(404), 'no')).toBe('Importazione in corso: riprovare tra poco.');
    expect(workFailure(rejected(503, { error: 'work_busy' }), 'no')).toBe('Importazione in corso: riprovare tra poco.');
    // The other words the same code carries: the archive is held by something else.
    expect(workFailure({ status: 503, message: 'L’archivio è occupato: riprovare tra poco.', data: { error: 'work_busy' } }, 'no')).toBe('L’archivio è occupato: riprovare tra poco.');
  });

  it('keeps its own words for any other 5xx, and for a 503 that is not «work_busy»', () => {
    expect(workFailure(rejected(500), 'no')).toBe('no');
    expect(workFailure(rejected(503), 'no')).toBe('no');
    expect(workFailure(rejected(503, { error: 'other' }), 'no')).toBe('no');
    expect(workFailure({ message: 'Il server non risponde.' }, 'no')).toBe('no');
  });
});

import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useWorkWrite } from './WorkRegisterRead';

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

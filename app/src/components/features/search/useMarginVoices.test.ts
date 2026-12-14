import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMarginVoices } from './useMarginVoices';

describe('useMarginVoices', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('opens every voice beside the text and none under it', () => {
    expect(renderHook(() => useMarginVoices(true)).result.current.isOpen('caselaw')).toBe(true);
    expect(renderHook(() => useMarginVoices(false)).result.current.isOpen('caselaw')).toBe(false);
  });

  it('keeps what the reader closes for the next text read in the tab', () => {
    const first = renderHook(() => useMarginVoices(true));
    act(() => first.result.current.toggle('cards', false));
    expect(first.result.current.isOpen('cards')).toBe(false);
    expect(first.result.current.isOpen('caselaw')).toBe(true);
    first.unmount();
    expect(renderHook(() => useMarginVoices(true)).result.current.isOpen('cards')).toBe(false);
  });

  it('remembers each place on its own', () => {
    const beside = renderHook(() => useMarginVoices(true));
    act(() => beside.result.current.toggle('notes', false));
    const below = renderHook(() => useMarginVoices(false));
    act(() => below.result.current.toggle('caselaw', true));
    expect(renderHook(() => useMarginVoices(false)).result.current.isOpen('notes')).toBe(false);
    expect(renderHook(() => useMarginVoices(false)).result.current.isOpen('caselaw')).toBe(true);
    expect(renderHook(() => useMarginVoices(true)).result.current.isOpen('caselaw')).toBe(true);
    expect(renderHook(() => useMarginVoices(true)).result.current.isOpen('notes')).toBe(false);
  });

  it('follows the place as the window widens', () => {
    const { result, rerender } = renderHook(({ beside }) => useMarginVoices(beside), { initialProps: { beside: false } });
    expect(result.current.isOpen('vigenza')).toBe(false);
    rerender({ beside: true });
    expect(result.current.isOpen('vigenza')).toBe(true);
  });
});

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const { readCalculators } = vi.hoisted(() => ({ readCalculators: vi.fn() }));
vi.mock('../../services/localCalculators', () => ({ readCalculators }));

import { ASK_AGAIN_MS, useCalculatorsShipped } from './useCalculatorsShipped';

beforeEach(() => { vi.useFakeTimers(); readCalculators.mockReset(); });
afterEach(() => vi.useRealTimers());
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it('stays hidden while the app cannot answer, and asks again until it does', async () => {
  readCalculators.mockRejectedValueOnce({ status: 503 }).mockRejectedValueOnce({ status: 503 }).mockResolvedValue({ groups: [] });
  const { result } = renderHook(() => useCalculatorsShipped(true));
  await pass(0);
  expect(result.current).toBe(false);
  await pass(ASK_AGAIN_MS);
  expect(result.current).toBe(false);
  await pass(ASK_AGAIN_MS);
  expect(result.current).toBe(true);
});

it('asks nothing on the web, once in an app without them, and nothing once the page is closed', async () => {
  renderHook(() => useCalculatorsShipped(false));
  await pass(ASK_AGAIN_MS);
  expect(readCalculators).not.toHaveBeenCalled();
  readCalculators.mockResolvedValue(null);
  const { result } = renderHook(() => useCalculatorsShipped(true));
  await pass(ASK_AGAIN_MS * 3);
  expect(result.current).toBe(false);
  expect(readCalculators).toHaveBeenCalledTimes(1);
  readCalculators.mockRejectedValue({ status: 503 });
  const { unmount } = renderHook(() => useCalculatorsShipped(true));
  await pass(0);
  unmount();
  await pass(ASK_AGAIN_MS * 3);
  expect(readCalculators).toHaveBeenCalledTimes(2);
});

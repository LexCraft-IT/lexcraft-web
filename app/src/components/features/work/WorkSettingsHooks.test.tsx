import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useLoad } from './WorkSettingsHooks';
import { workChanged, resetWork } from './workStore';

describe('useLoad', () => {
  it('keeps the newest answer when an older read lands after it', async () => {
    resetWork();
    const finish: Array<(value: string) => void> = [];
    const { result } = renderHook(() => useLoad(() => new Promise<string>((resolve) => { finish.push(resolve); })));
    await waitFor(() => expect(finish).toHaveLength(1));
    act(() => workChanged());
    await waitFor(() => expect(finish).toHaveLength(2));
    await act(async () => { finish[1]('new'); });
    await act(async () => { finish[0]('old'); });
    expect(result.current.data).toBe('new');
  });
});

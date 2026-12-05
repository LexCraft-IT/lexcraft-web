import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const getOnlineState = vi.hoisted(() => vi.fn());
vi.mock('../services/localOnline', () => ({ getOnlineState: (...args: unknown[]) => getOnlineState(...args) }));
// The setup stands in for the hook in every other test; this file tests the real one.
vi.mock('./useInDesktopApp', async (importOriginal) => importOriginal());

import { _resetInDesktopAppForTests, useInDesktopApp } from './useInDesktopApp';

function Probe() {
  return <span data-testid="app">{String(useInDesktopApp())}</span>;
}

beforeEach(() => {
  getOnlineState.mockReset();
  _resetInDesktopAppForTests();
});

describe('useInDesktopApp', () => {
  it('is false on the web online, where /local/online is absent', async () => {
    getOnlineState.mockResolvedValue(null);
    render(<Probe />);
    expect(screen.getByTestId('app')).toHaveTextContent('false');
    await waitFor(() => expect(getOnlineState).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('app')).toHaveTextContent('false');
  });

  it('is true in the app, whatever the sign-in', async () => {
    getOnlineState.mockResolvedValue({ available: true, signedIn: false, glosse: false });
    render(<Probe />);
    await waitFor(() => expect(screen.getByTestId('app')).toHaveTextContent('true'));
  });

  it('asks once per page load, however many ask, and the second to come knows at once', async () => {
    getOnlineState.mockResolvedValue({ available: false, signedIn: false, glosse: false });
    const first = render(<><Probe /><Probe /></>);
    await waitFor(() => expect(screen.getAllByTestId('app').map((e) => e.textContent)).toEqual(['true', 'true']));
    first.unmount();
    render(<Probe />);
    expect(screen.getByTestId('app')).toHaveTextContent('true');
    expect(getOnlineState).toHaveBeenCalledTimes(1);
  });

  it('is the web\'s way when the question itself fails, and asks again the next time', async () => {
    getOnlineState.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ available: true, signedIn: true, glosse: true });
    const first = render(<Probe />);
    await waitFor(() => expect(getOnlineState).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('app')).toHaveTextContent('false');
    first.unmount();
    render(<Probe />);
    await waitFor(() => expect(screen.getByTestId('app')).toHaveTextContent('true'));
    expect(getOnlineState).toHaveBeenCalledTimes(2);
  });
});

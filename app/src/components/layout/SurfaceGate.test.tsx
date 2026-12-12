import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const here = vi.hoisted(() => ({ surface: 'web' as 'web' | 'app' | undefined }));
vi.mock('../../hooks/useSurface', () => ({ useSurface: () => here.surface }));

import { SURFACE_WAIT_MS, SurfaceGate } from './SurfaceGate';

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Where />
      <Routes>
        <Route path="*" element={<SurfaceGate><p>la pagina</p></SurfaceGate>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  here.surface = 'web';
});

describe('SurfaceGate — the router reads the table', () => {
  it('leads an address absent on the web where its row says', () => {
    open('/work/quadro');
    expect(screen.getByTestId('where')).toHaveTextContent('/work/scadenziario');
  });

  it('draws the same address in the app', () => {
    here.surface = 'app';
    open('/work/quadro');
    expect(screen.getByText('la pagina')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/work/quadro');
  });

  it('draws nothing while the surface is unknown, for a function that differs between them', () => {
    here.surface = undefined;
    open('/work/quadro');
    expect(screen.queryByText('la pagina')).toBeNull();
    expect(screen.getByTestId('where')).toHaveTextContent('/work/quadro');
  });

  it('draws the page after a long wait, so a failed question never leaves it blank', () => {
    vi.useFakeTimers();
    try {
      here.surface = undefined;
      open('/work/quadro');
      expect(screen.queryByText('la pagina')).toBeNull();
      act(() => { vi.advanceTimersByTime(SURFACE_WAIT_MS); });
      expect(screen.getByText('la pagina')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('draws at once a function that is on both, and an address no function names', () => {
    here.surface = undefined;
    open('/pratiche');
    expect(screen.getByText('la pagina')).toBeInTheDocument();
  });

  it('leaves the router its 404', () => {
    open('/nowhere');
    expect(screen.getByText('la pagina')).toBeInTheDocument();
  });
});

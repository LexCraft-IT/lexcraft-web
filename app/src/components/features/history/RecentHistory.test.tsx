// The pile of «Letto di recente»: one sheet whole at a time (the one under the pointer or the focus).
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const rows = Array.from({ length: 6 }, (_, i) => ({ id: `n${i}`, act_type: 'codice civile', decision_key: null, article: String(2043 + i), created_at: '2026-11-28T10:00:00.000Z' }));
vi.mock('../../../services/historyService', () => ({ getHistory: () => Promise.resolve(rows) }));
vi.mock('../../../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));
import { RecentHistory } from './RecentHistory';

describe('the pile', () => {
  it('has one sheet whole: the front at rest, the one under the pointer or the focus once fanned', async () => {
    const { container } = render(<MemoryRouter><RecentHistory rowClassName="" /></MemoryRouter>);
    await waitFor(() => expect(container.querySelectorAll('[data-sheet]').length).toBeGreaterThan(2));
    const active = () => [...container.querySelectorAll('[data-sheet]')].map((el, i) => (el.hasAttribute('data-active') ? i : -1)).filter((i) => i >= 0);
    const sheets = container.querySelectorAll('[data-sheet]');
    const pile = container.querySelector('[data-pila-v2]')!;
    expect(active()).toEqual([0]);
    fireEvent.pointerEnter(pile);
    fireEvent.pointerEnter(sheets[2]);
    expect(active()).toEqual([2]);
    fireEvent.focus(sheets[4].querySelector('button')!);
    expect(active()).toEqual([4]);
    fireEvent.pointerLeave(pile);
    expect(active()).toEqual([0]);
  });
});

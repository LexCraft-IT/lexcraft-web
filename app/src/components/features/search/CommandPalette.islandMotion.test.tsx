import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const motion = vi.hoisted(() => ({ still: false }));
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  useReducedMotion: () => motion.still,
}));
vi.mock('../../../hooks/useTour', () => ({
  useTour: () => ({ tryStartTour: vi.fn(), startTour: vi.fn(), hasSeenTour: () => true }),
}));

import { CommandPalette } from './CommandPalette';

const open = () => render(<CommandPalette isOpen onClose={vi.fn()} onSearch={vi.fn()} />);

describe('CommandPalette — the opening\'s flourish (island-motion.css)', () => {
  it('marks the opening, cascades at most eight rows, and has the focus at once', () => {
    motion.still = false;
    const { container } = open();
    expect(container.querySelector('[data-opening]')).not.toBeNull();
    const slots = [...container.querySelectorAll<HTMLElement>('[data-cascade]')].map((r) => r.style.getPropertyValue('--cascade'));
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.length).toBeLessThanOrEqual(8);
    expect(slots[0]).toBe('0');
    expect(screen.getByPlaceholderText(/^Norma, sentenza o tema/)).toHaveFocus();
  });

  it('under reduced motion marks nothing: no class for the css to animate', () => {
    motion.still = true;
    const { container } = open();
    expect(container.querySelector('[data-opening]')).toBeNull();
    expect(screen.getByPlaceholderText(/^Norma, sentenza o tema/)).toHaveFocus();
  });
});

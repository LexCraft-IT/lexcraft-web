import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FilterChip } from './FilterChip';

describe('FilterChip', () => {
  it('off is an outline with no check; on is ink with a check, and says so to a screen reader', () => {
    const { rerender } = render(<FilterChip pressed={false}>Scadute</FilterChip>);
    const chip = screen.getByRole('button', { name: 'Scadute' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    expect(chip).toHaveAttribute('type', 'button');
    expect(chip).toHaveClass('bg-transparent', 'border-ink-300');
    expect(chip.querySelector('[data-filter-check]')).toBeNull();

    rerender(<FilterChip pressed>Scadute</FilterChip>);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(chip).toHaveClass('bg-inv', 'text-inv-ink');
    expect(chip.querySelector('[data-filter-check]')).not.toBeNull();
  });

  it('says its count after its words', () => {
    render(<FilterChip pressed={false} count={3}>Questa settimana</FilterChip>);
    // The comma is for a screen reader; how a name joins its parts is the reader's, so only the order is asked.
    expect(screen.getByRole('button', { name: /^Questa settimana\s*,\s*3$/ })).toBeInTheDocument();
  });

  it('draws no count when none is given', () => {
    render(<FilterChip pressed={false}>Tutte</FilterChip>);
    expect(screen.getByRole('button').querySelector('[data-filter-count]')).toBeNull();
    expect(screen.getByRole('button')).toHaveTextContent(/^Tutte$/);
  });

  it('hands its button to a ref, and keeps `type` and `aria-pressed` its own whatever is spread in', () => {
    const ref = createRef<HTMLButtonElement>();
    const loose = { type: 'submit', 'aria-pressed': true } as unknown as Record<string, never>;
    render(<FilterChip ref={ref} pressed={false} {...loose}>Tutte</FilterChip>);
    expect(ref.current).toBe(screen.getByRole('button'));
    expect(ref.current).toHaveAttribute('type', 'button');
    expect(ref.current).toHaveAttribute('aria-pressed', 'false');
  });

  it('a count of zero is still said', () => {
    render(<FilterChip pressed={false} count={0}>Senza eventi</FilterChip>);
    expect(screen.getByRole('button')).toHaveTextContent('Senza eventi, 0');
  });

  it('calls onClick, and not when it is disabled', () => {
    const onClick = vi.fn();
    const { rerender } = render(<FilterChip pressed={false} onClick={onClick}>Tutte</FilterChip>);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<FilterChip pressed={false} onClick={onClick} disabled>Tutte</FilterChip>);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is 44 px to touch on a phone and 28 from md', () => {
    render(<FilterChip pressed={false}>Tutte</FilterChip>);
    expect(screen.getByRole('button')).toHaveClass('min-h-11', 'md:min-h-7');
  });
});

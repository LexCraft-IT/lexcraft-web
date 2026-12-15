import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MarginVoice } from './MarginVoice';

function Voice({ initial = true, count }: { initial?: boolean; count?: number }) {
  const [open, setOpen] = useState(initial);
  return (
    <MarginVoice id="notes" title="Le tue note" count={count} open={open} onToggle={setOpen}>
      <p>Una nota scritta a metà</p>
    </MarginVoice>
  );
}

describe('MarginVoice', () => {
  it('is a heading that holds its toggle, named by its title, and controls its body', () => {
    render(<Voice />);
    const toggle = screen.getByRole('button', { name: 'Le tue note' });
    expect(toggle.closest('h3')).not.toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const body = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    expect(body).toContainElement(screen.getByText('Una nota scritta a metà'));
  });

  it('says how much it holds beside its title, and reads the count with the name', () => {
    render(<Voice count={3} />);
    expect(screen.getByRole('button', { name: 'Le tue note, 3' })).toHaveTextContent('Le tue note3');
  });

  it('shows a zero, read as the title alone', () => {
    render(<Voice count={0} />);
    expect(screen.getByRole('button', { name: 'Le tue note' })).toHaveTextContent('Le tue note0');
  });

  it('shows no count for a voice that is a fact, not a list', () => {
    render(<Voice />);
    expect(screen.getByRole('button', { name: 'Le tue note' })).toHaveTextContent(/^Le tue note$/);
  });

  it('closed, keeps what it draws: hidden, not removed', () => {
    render(<Voice />);
    const toggle = screen.getByRole('button', { name: 'Le tue note' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const kept = screen.getByText('Una nota scritta a metà');
    expect(kept).not.toBeVisible();
    fireEvent.click(toggle);
    expect(screen.getByText('Una nota scritta a metà')).toBe(kept);
    expect(kept).toBeVisible();
  });

  it('drawn closed, holds its body from the start', () => {
    render(<Voice initial={false} />);
    expect(screen.getByText('Una nota scritta a metà')).not.toBeVisible();
  });
});

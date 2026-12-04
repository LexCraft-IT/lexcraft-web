import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Listbox, type ListboxOption } from '../Listbox';

const OPTIONS: ListboxOption[] = [
  { value: '', label: 'Ogni stato' },
  { value: 'active', label: 'Attiva' },
  { value: 'waiting', label: 'In attesa' },
  { value: 'closed', label: 'Chiusa', disabled: true },
  { value: 'suspended', label: 'Sospesa' },
];

function Harness({ onChange = () => {}, initial = '' }: { onChange?: (value: string) => void; initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <Listbox aria-label="Stato" value={value} options={OPTIONS} onChange={(next) => { setValue(next); onChange(next); }} />
      <button type="button">dopo</button>
    </>
  );
}

const field = () => screen.getByRole('combobox', { name: 'Stato' });

describe('Listbox', () => {
  it('is a combobox that names the chosen option and opens a listbox of options', async () => {
    const user = userEvent.setup();
    render(<Harness initial="waiting" />);
    expect(field()).toHaveTextContent('In attesa');
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    await user.click(field());
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    const list = screen.getByRole('listbox', { name: 'Stato' });
    expect(field()).toHaveAttribute('aria-controls', list.id);
    expect(screen.getAllByRole('option')).toHaveLength(5);
    expect(screen.getByRole('option', { name: 'In attesa' })).toHaveAttribute('aria-selected', 'true');
    // The lit option is the chosen one, and the focus stays on the field.
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'In attesa' }).id);
    expect(field()).toHaveFocus();
  });

  it('chooses with a click, closes and keeps the focus on the field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(field());
    await user.click(screen.getByRole('option', { name: 'Attiva' }));
    expect(onChange).toHaveBeenCalledWith('active');
    expect(field()).toHaveTextContent('Attiva');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field()).toHaveFocus();
  });

  it('works by keyboard: arrows skip a disabled option, Home and End, Enter chooses, Escape closes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    field().focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    // «Chiusa» is disabled: the third step lands on «Sospesa».
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Sospesa' }).id);
    await user.keyboard('{Home}');
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Ogni stato' }).id);
    await user.keyboard('{End}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('suspended');
    expect(screen.queryByRole('listbox')).toBeNull();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field()).toHaveFocus();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('opens on Space and ArrowUp, and Tab closes it without choosing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    field().focus();
    await user.keyboard(' ');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{Tab}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'dopo' })).toHaveFocus();
  });

  it('jumps to the option that begins with what is typed, open or shut', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    field().focus();
    // Shut: it chooses, as a native select does.
    await user.keyboard('s');
    expect(onChange).toHaveBeenLastCalledWith('suspended');
    await user.keyboard('{ArrowDown}');
    // Open: it lights the option, «In attesa» (two letters typed within the delay).
    await user.keyboard('in');
    expect(field()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'In attesa' }).id);
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('waiting');
  });

  it('closes on a click outside and never chooses a disabled option', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(field());
    await user.click(screen.getByRole('option', { name: 'Chiusa' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.click(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('shows the placeholder while no option has the value, and does nothing when disabled', async () => {
    const user = userEvent.setup();
    render(<Listbox aria-label="Persona" value="x" placeholder="Scegli" options={OPTIONS} onChange={() => {}} disabled />);
    const box = screen.getByRole('combobox', { name: 'Persona' });
    expect(box).toHaveTextContent('Scegli');
    await user.click(box);
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

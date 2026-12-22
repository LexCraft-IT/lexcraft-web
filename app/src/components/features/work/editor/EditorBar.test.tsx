import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Bold, Italic, Scale } from 'lucide-react';
import { CharacterCounter } from './CharacterCounter';
import { EditorBar, type EditorBarItem } from './EditorBar';

const commands = (run = vi.fn()): EditorBarItem[] => [
  { id: 'bold', label: 'Grassetto', icon: Bold, pressed: true, onRun: () => run('bold') },
  { id: 'italic', label: 'Corsivo', icon: Italic, pressed: false, onRun: () => run('italic') },
  'separator',
  { id: 'cite', label: 'Cita una norma', icon: Scale, words: true, title: 'Inserisce la citazione e la tiene collegata alla fonte', onRun: () => run('cite') },
];

describe('EditorBar — the editor\'s short bar', () => {
  it('is a toolbar with the few commands by name, a switch saying whether it is on', async () => {
    const run = vi.fn();
    render(<EditorBar commands={commands(run)} />);
    const bar = screen.getByRole('toolbar', { name: 'Scrittura' });
    expect(within(bar).getByRole('button', { name: 'Grassetto' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(bar).getByRole('button', { name: 'Corsivo' })).toHaveAttribute('aria-pressed', 'false');
    // An action is no switch; its words are written and its tooltip says more.
    const cite = within(bar).getByRole('button', { name: 'Cita una norma' });
    expect(cite).not.toHaveAttribute('aria-pressed');
    expect(cite).toHaveTextContent('Cita una norma');
    expect(cite).toHaveAttribute('title', 'Inserisce la citazione e la tiene collegata alla fonte');
    await userEvent.click(cite);
    await userEvent.click(within(bar).getByRole('button', { name: 'Corsivo' }));
    expect(run.mock.calls.map(([id]) => id)).toEqual(['cite', 'italic']);
    // With nothing behind it, no «⋯».
    expect(within(bar).queryByRole('button', { name: /comandi/ })).toBeNull();
  });

  it('«⋯» gives every other command to the caller', async () => {
    const all = vi.fn();
    render(<EditorBar commands={commands()} onAllCommands={all} />);
    await userEvent.click(screen.getByRole('button', { name: 'Tutti i comandi…' }));
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('«⋯» opens the rest as a menu, the engine\'s commands last', async () => {
    const all = vi.fn();
    const undo = vi.fn();
    render(<EditorBar commands={commands()} more={[{ label: 'Annulla', onSelect: undo }]} onAllCommands={all} />);
    await userEvent.click(screen.getByRole('button', { name: 'Altri comandi' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Annulla', 'Tutti i comandi…']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Annulla' }));
    expect(undo).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Altri comandi' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Tutti i comandi…' }));
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('the arrows walk its buttons, Home and End reach the ends', async () => {
    render(<EditorBar commands={commands()} onAllCommands={() => {}} />);
    const names = () => (document.activeElement as HTMLElement).getAttribute('aria-label');
    screen.getByRole('button', { name: 'Grassetto' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(names()).toBe('Corsivo');
    await userEvent.keyboard('{End}');
    expect(names()).toBe('Tutti i comandi…');
    await userEvent.keyboard('{ArrowRight}');
    expect(names()).toBe('Grassetto');
    await userEvent.keyboard('{ArrowLeft}');
    expect(names()).toBe('Tutti i comandi…');
    await userEvent.keyboard('{Home}');
    expect(names()).toBe('Grassetto');
  });

  it('inside the open «⋯» menu Home, End and the arrows stay the menu\'s', async () => {
    render(<EditorBar commands={commands()} more={[{ label: 'Annulla', onSelect: () => {} }, { label: 'Ripeti', onSelect: () => {} }]} onAllCommands={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Altri comandi' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toHaveTextContent('Tutti i comandi…');
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toHaveTextContent('Annulla');
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(document.activeElement?.getAttribute('role')).toMatch(/^menuitem/);
  });

  it('says the state of the saving in the caller\'s words, outside the toolbar', () => {
    const { rerender } = render(<EditorBar commands={commands()} status="Salvato · cifrato sul computer · versione 4" />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Salvato · cifrato sul computer · versione 4');
    expect(status).toHaveAttribute('data-editor-status', 'saved');
    expect(screen.getByRole('toolbar')).not.toContainElement(status);
    rerender(<EditorBar commands={commands()} status="Non salvato: il disco è pieno" statusTone="failed" />);
    expect(screen.getByRole('status')).toHaveAttribute('data-editor-status', 'failed');
    rerender(<EditorBar commands={commands()} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('holds the counter at its right end, which draws nothing without its data', () => {
    const limit = { actType: 'memoria', characters: 50000, applies: 'yes' } as const;
    const { rerender } = render(<EditorBar commands={commands()} counter={<CharacterCounter count={null} limit={limit} />} />);
    expect(document.querySelector('[data-character-counter]')).toBeNull();
    rerender(<EditorBar commands={commands()} counter={<CharacterCounter count={17840} limit={null} />} />);
    expect(document.querySelector('[data-character-counter]')).toBeNull();
    rerender(<EditorBar commands={commands()} counter={<CharacterCounter count={17840} limit={limit} />} />);
    const counter = screen.getByRole('group', { name: 'Lunghezza dell’atto' });
    expect(counter).toHaveTextContent('17.840 di 50.000 caratteri');
    expect(counter).toHaveTextContent('D.M. 110/2023, processo civile · escluse le parti dell’art. 4, da sottrarre');
    expect(counter).toHaveAttribute('data-tone', 'plain');
    expect((counter.querySelector('[data-counter-fill]') as HTMLElement).style.width).toBe('36%');
    expect(screen.getByRole('toolbar')).not.toContainElement(counter);
  });
});

describe('CharacterCounter — the tones', () => {
  const limit = { actType: 'memoria', characters: 50000, applies: 'yes' } as const;

  it('turns amber near the limit and red over it, and says it once for who does not see the colour', () => {
    const { rerender } = render(<CharacterCounter count={46000} limit={limit} />);
    expect(screen.getByRole('group')).toHaveAttribute('data-tone', 'near');
    expect(screen.getByRole('status')).toHaveTextContent('Vicino al limite di 50.000 caratteri.');
    rerender(<CharacterCounter count={52310} limit={limit} />);
    expect(screen.getByRole('group')).toHaveAttribute('data-tone', 'over');
    expect(screen.getByRole('group')).toHaveTextContent('2.310 oltre il limite: per il superamento vedi l’art. 5');
    expect(screen.getByRole('status')).toHaveTextContent('Oltre il limite di 50.000 caratteri. Per il superamento vedi l’art. 5 del decreto.');
  });

  it('with no value of the case shows the limit as a reference; where it does not apply, no line', () => {
    const { rerender } = render(<CharacterCounter count={61000} limit={{ ...limit, applies: 'unknown' }} />);
    expect(screen.getByRole('group')).toHaveAttribute('data-tone', 'reference');
    expect(screen.getByRole('group')).toHaveTextContent('Valore della causa non indicato: 50.000 è solo un riferimento');
    rerender(<CharacterCounter count={61000} limit={{ ...limit, applies: 'no' }} />);
    expect(screen.getByRole('group')).toHaveTextContent('Il limite non si applica');
    expect(document.querySelector('[data-counter-fill]')).toBeNull();
  });
});

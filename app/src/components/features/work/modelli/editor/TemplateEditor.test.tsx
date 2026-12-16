import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TemplateFieldInfo, TemplateText } from '../../../../../types/workTemplates';
import TemplateEditor from './TemplateEditor';

const fields: TemplateFieldInfo[] = [
  { name: 'cliente.nome', label: 'Nome del cliente', group: 'Cliente' } as TemplateFieldInfo,
  { name: 'pratica.codice', label: 'Codice della pratica', group: 'Pratica' } as TemplateFieldInfo,
];
const body: TemplateText = { schemaVersion: 1, content: [{ type: 'paragraph', style: 'text', content: [{ type: 'text', text: '[PROVA] Testo del modello' }] }] } as TemplateText;

// jsdom lays nothing out: the editor asks where the caret is when it scrolls to it after a command.
beforeAll(() => {
  const none = () => ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} }) as unknown as DOMRectList;
  const box = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect;
  for (const proto of [Range.prototype, Element.prototype, Text.prototype] as Array<{ getClientRects?: unknown; getBoundingClientRect?: unknown }>) {
    proto.getClientRects ??= none;
    proto.getBoundingClientRect ??= box;
  }
});

const mount = (onChange = vi.fn()) => {
  render(<TemplateEditor initial={body} fields={fields} label="Testo del modello" onChange={onChange} />);
  return onChange;
};

describe('TemplateEditor — the sheet and the short bar (rifinitura 2, R11)', () => {
  it('writes on a white sheet, in the dark too, lying on its table', () => {
    mount();
    const sheet = screen.getByRole('textbox', { name: 'Testo del modello' });
    expect(sheet).toHaveTextContent('[PROVA] Testo del modello');
    // The paper is the document's: no `dark:` turns it.
    expect(sheet.className).toContain('bg-white');
    expect(sheet.className).toContain('text-stone-900');
    expect(sheet.className).not.toMatch(/dark:(bg|text)-/);
    expect(sheet.parentElement?.className).toContain('overflow-y-auto');
  });

  it('keeps few commands in view: the style, the marks, a list, a field and a question', () => {
    mount();
    const bar = screen.getByRole('toolbar', { name: 'Formato' });
    expect(within(bar).getByRole('combobox', { name: 'Stile del paragrafo' })).toHaveValue('text');
    expect(within(bar).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Grassetto', 'Corsivo', 'Sottolineato', 'Elenco numerato', 'Inserisci una domanda', 'Altri comandi',
    ]);
    expect(within(bar).getByRole('combobox', { name: 'Inserisci un campo' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Grassetto' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('holds the rest behind «⋯»: the bullets, a table, a new page, the alignment, undo and redo', async () => {
    mount();
    await userEvent.click(screen.getByRole('button', { name: 'Altri comandi' }));
    const menu = screen.getByRole('menu');
    expect([...menu.querySelectorAll('[role^="menuitem"]')].map((item) => item.getAttribute('aria-label') ?? item.textContent)).toEqual([
      'Elenco puntato', 'Inserisci una tabella', 'Nuova pagina',
      'Allineamento dello stile', 'Allineamento: a sinistra', 'Allineamento: al centro', 'Allineamento: a destra', 'Allineamento: giustificato',
      'Annulla l’ultima modifica', 'Ripeti la modifica',
    ]);
    // Nothing written yet: nothing to undo.
    expect(within(menu).getByRole('menuitem', { name: 'Annulla l’ultima modifica' })).toBeDisabled();
    expect(within(menu).getByRole('menuitemradio', { name: 'Allineamento dello stile' })).toHaveAttribute('aria-checked', 'true');
  });

  it('a command of the menu changes the text and gives the core\'s tree', async () => {
    const onChange = mount();
    await userEvent.click(screen.getByRole('button', { name: 'Altri comandi' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Allineamento: al centro' }));
    expect(onChange).toHaveBeenCalled();
    const last = onChange.mock.calls[onChange.mock.calls.length - 1][0] as TemplateText;
    expect(last.content[0]).toMatchObject({ type: 'paragraph', align: 'center' });
  });

  it('«Inserisci una domanda» opens its small form under the commands, and says it is open', async () => {
    mount();
    const ask = screen.getByRole('button', { name: 'Inserisci una domanda' });
    expect(ask).toHaveAttribute('aria-expanded', 'false');
    expect(ask).not.toHaveAttribute('aria-pressed');
    await userEvent.click(ask);
    expect(ask).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Che cosa chiedere a chi usa il modello')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inserisci' })).toBeDisabled();
  });
});

import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DocumentTemplate, DocumentTemplateDetail, Letterhead, TemplateFieldInfo, TemplateText } from '../../../../types/workTemplates';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
import { members } from '../__fixtures__';
import { templateExtensions } from './editor/extensions';
import { fromEditor, toEditor } from './editor/templateJson';
import { DocumentTemplatesPanel, NewFromTemplate } from './index';

const saveBlob = vi.hoisted(() => vi.fn());
vi.mock('../../../../utils/saveBlob', () => ({ saveBlob }));

const fields: TemplateFieldInfo[] = [{ name: 'cliente.nome', label: 'nome del cliente', group: 'Cliente' }, { name: 'cliente.pec', label: 'PEC del cliente', group: 'Cliente' }, { name: 'oggi', label: 'data di oggi', group: 'Documento' }];
const body: TemplateText = {
  schemaVersion: 1,
  content: [
    { type: 'paragraph', style: 'title', align: 'center', content: [{ type: 'text', text: 'Diffida', marks: ['bold'] }] },
    { type: 'paragraph', style: 'text', content: [{ type: 'text', text: 'Gentile ' }, { type: 'field', name: 'cliente.nome', marks: ['bold', 'underline'] }, { type: 'break' }, { type: 'ask', label: 'Somma' }, { type: 'ask', label: 'I fatti', long: true }] },
    { type: 'list', ordered: true, items: [{ content: [{ type: 'paragraph', style: 'text', content: [{ type: 'text', text: 'uno' }] }, { type: 'list', ordered: false, items: [{ content: [{ type: 'paragraph', style: 'text', content: [] }] }] }] }] },
    { type: 'table', headerRow: true, rows: [[[{ type: 'paragraph', style: 'text', content: [{ type: 'text', text: 'Voce' }] }], [{ type: 'paragraph', style: 'text', content: [] }]], [[{ type: 'paragraph', style: 'text', content: [] }], [{ type: 'paragraph', style: 'text', content: [{ type: 'field', name: 'oggi' }] }]]] },
    { type: 'pageBreak' },
    { type: 'paragraph', style: 'signature', content: [] },
  ],
};
const firm: DocumentTemplate = { id: 't-1', origin: 'firm', version: 2, name: 'La mia diffida', description: null, folder: 'Corrispondenza', letterhead: true, currentVersion: 2, fields: ['cliente.nome', 'cliente.pec'], asks: [{ label: 'Somma', long: false }, { label: 'I fatti', long: true }], approvedOn: null, copiedFrom: null, updatedAt: '2026-12-10T10:00:00.000Z', deletedAt: null };
const app: DocumentTemplate = { ...firm, id: 'lexcraft.diffida', origin: 'lexcraft', version: 1, currentVersion: 1, name: 'Diffida di pagamento', updatedAt: null };
const detail = (template: DocumentTemplate): DocumentTemplateDetail => ({ ...template, body, versions: [], source: template.origin === 'lexcraft' ? { text: 'mcp-legal-it', licence: 'Apache-2.0', norms: ['art. 1219 c.c.'] } : null });
const letterhead: Letterhead = { version: 3, above: [{ text: 'Studio Prova', align: 'left', bold: true }], below: [], hasLogo: false, logoPlace: 'left', pageNumbers: false, font: 'Times New Roman', size: 12, spacing: 'oneAndHalf', margins: { top: 25, right: 25, bottom: 25, left: 25 } };

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => { api?.restore(); saveBlob.mockReset(); });
const routes = (extra: FakeWorkRoutes = {}): FakeWorkRoutes => ({
  'GET /work/document-templates': (c) => ({ data: { templates: c.params?.trashed === 'true' ? [{ ...firm, deletedAt: 'x' }] : [app, firm] } }),
  'GET /work/document-templates/fields': { data: { fields } },
  'GET /work/document-templates/t-1': { data: detail(firm) },
  'GET /work/document-templates/lexcraft.diffida': { data: detail(app) },
  'GET /work/members': { data: { members } },
  'GET /work/letterhead': { data: letterhead },
  ...extra,
});
const sent = (method: string, url: string) => api!.sent.filter((c) => c.method === method && c.url === url);

describe('the editor', () => {
  const editorOf = (text: TemplateText) => new Editor({ extensions: templateExtensions(fields), content: toEditor(text), injectCSS: false });

  it('gives back the text it was given, node by node', () => {
    const editor = editorOf(body);
    expect(fromEditor(editor.getJSON())).toEqual(body);
    editor.destroy();
  });

  it('keeps of a pasted page only what a template can hold, and evens out a table with merged cells', () => {
    const editor = editorOf({ schemaVersion: 1, content: [{ type: 'paragraph', style: 'text', content: [] }] });
    editor.commands.setContent('<h1 onclick="x">Titolo</h1><h3>Sotto</h3><p style="color:red;text-align:right"><a href="https://example.invalid">link</a> <img src="x"><b>forte</b><span data-field="pratica.note">x</span></p><script>1</script><table><tr><td colspan="2">a</td></tr><tr><td>b</td><td>c</td></tr></table>');
    const text = fromEditor(editor.getJSON());
    expect(text.content[0]).toEqual({ type: 'paragraph', style: 'title', content: [{ type: 'text', text: 'Titolo' }] });
    expect(text.content[1]).toMatchObject({ style: 'subtitle' });
    expect(text.content[2]).toMatchObject({ align: 'right', content: [{ type: 'text', text: 'link ' }, { type: 'text', text: 'forte', marks: ['bold'] }, { type: 'text', text: 'x' }] });
    const table = text.content.find((block) => block.type === 'table');
    expect(table?.type === 'table' && table.rows.map((row) => row.length)).toEqual([2, 2]);
    expect(JSON.stringify(text)).not.toMatch(/example|onclick|red|pratica\.note/);
    editor.destroy();
  });
});

describe('Modelli di documento', () => {
  it('lists the firm’s and LexCraft’s, and says which nobody approved', async () => {
    api = fakeWorkApi(routes());
    render(<DocumentTemplatesPanel />);
    const mine = await screen.findByRole('list', { name: 'Modelli dello studio' });
    expect(within(mine).getByText(/Corrispondenza · con carta intestata · versione 2/)).toBeInTheDocument();
    const theirs = screen.getByRole('list', { name: 'Modelli di LexCraft' });
    expect(within(theirs).getByText(/Da approvare/)).toBeInTheDocument();
    expect(within(theirs).queryByRole('button', { name: /^Modifica/ })).not.toBeInTheDocument();
    expect(within(mine).queryByText(/Da approvare/)).not.toBeInTheDocument();
  });

  it('shows one of LexCraft’s with its source and its gaps, and copies it', async () => {
    api = fakeWorkApi(routes({ 'POST /work/document-templates/lexcraft.diffida/copy': { status: 201, data: detail(firm) } }));
    const user = userEvent.setup();
    render(<DocumentTemplatesPanel />);
    await user.click(await screen.findByRole('button', { name: 'Leggi Diffida di pagamento' }));
    expect(await screen.findByText('art. 1219 c.c.')).toBeInTheDocument();
    expect(screen.getByText('[manca: nome del cliente]')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copia e modifica' }));
    await user.clear(screen.getByLabelText('Nome della copia'));
    await user.type(screen.getByLabelText('Nome della copia'), 'La mia diffida');
    await user.click(screen.getByRole('button', { name: 'Copia e modifica' }));
    expect(await screen.findByRole('form', { name: 'Modifica La mia diffida' })).toBeInTheDocument();
    expect(JSON.parse(sent('post', '/work/document-templates/lexcraft.diffida/copy')[0].data)).toEqual({ name: 'La mia diffida' });
  });

  it('changes a name without sending the text, and asks before leaving what was typed', async () => {
    api = fakeWorkApi(routes({ 'PATCH /work/document-templates/t-1': { data: detail({ ...firm, version: 3 }) } }));
    const user = userEvent.setup();
    render(<DocumentTemplatesPanel />);
    await user.click(await screen.findByRole('button', { name: 'Modifica La mia diffida' }));
    expect(await screen.findByRole('textbox', { name: 'Testo del modello' })).toHaveTextContent('Gentile nome del cliente');
    await user.type(screen.getByLabelText('Nome del modello'), ' bis');
    await user.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(screen.getByText('Il modello ha modifiche non salvate.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continua a scrivere' }));
    await user.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText('Modello salvato.')).toBeInTheDocument();
    expect(JSON.parse(sent('patch', '/work/document-templates/t-1')[0].data)).toEqual({ name: 'La mia diffida bis', version: 2 });
  });

  it('exports after a question, and says where the known data are when refused', async () => {
    let refused = true;
    api = fakeWorkApi(routes({ 'GET /work/document-templates/t-1/export': () => {
      if (!refused) return { data: { format: 'lexcraft-template', formatVersion: 1, name: 'x', description: null, body } };
      refused = false;
      return { status: 409, data: { detail: 'Il modello contiene dati di persone.', error: 'template_names_people', places: [{ where: 'text', block: 1, kind: 'name' }] } };
    } }));
    const user = userEvent.setup();
    render(<DocumentTemplatesPanel />);
    const ask = async () => {
      await user.click(await screen.findByRole('button', { name: 'Esporta La mia diffida' }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'L’ho riletto, esporta' }));
    };
    await ask();
    expect(await screen.findByText('Nel testo, blocco 2: un nome')).toBeInTheDocument();
    expect(saveBlob).not.toHaveBeenCalled();
    await ask();
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'La mia diffida.json'));
  });

  it('saves the letterhead with the version read, and never says whether there is a logo', async () => {
    api = fakeWorkApi(routes({ 'PUT /work/letterhead': { data: letterhead } }));
    const user = userEvent.setup();
    render(<DocumentTemplatesPanel />);
    await user.click(await screen.findByRole('button', { name: 'Carta intestata' }));
    await user.type(await screen.findByLabelText('Righe in alto, riga 1'), ' e altri');
    await user.selectOptions(screen.getByLabelText('Carattere'), 'Garamond');
    await user.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(sent('put', '/work/letterhead')).toHaveLength(1));
    const put = JSON.parse(sent('put', '/work/letterhead')[0].data);
    expect(put).toMatchObject({ version: 3, font: 'Garamond', above: [{ text: 'Studio Prova e altri', align: 'left', bold: true }] });
    expect(put).not.toHaveProperty('hasLogo');
  });
});

describe('Nuovo da modello', () => {
  const preview = { number: 2, fields: [{ name: 'cliente.nome', label: 'nome del cliente', value: 'Anna' }, { name: 'cliente.pec', label: 'PEC del cliente', value: null }], asks: [{ ask: 'Somma', value: '100' }, { ask: 'I fatti', value: null }], clients: 2, counterparties: 0, proposedName: 'La mia diffida P-001.docx', folder: 'Corrispondenza', approved: true, body };
  const show = (extra: FakeWorkRoutes = {}) => {
    const onMade = vi.fn();
    api = fakeWorkApi(routes({ 'POST /work/document-templates/t-1/preview': { data: preview }, 'POST /work/documents/from-template': { status: 201, data: { document: { name: 'x.docx' }, missing: { fields: ['cliente.pec'], asks: ['I fatti'] } } }, ...extra }));
    render(<NewFromTemplate practice="P-001" proceedings={[{ code: 'P-001-A', court: 'Tribunale di Roma' } as never]} onClose={() => {}} onMade={onMade} />);
    return onMade;
  };

  it('asks, shows what is missing, and makes the document only from a fresh preview', async () => {
    const onMade = show();
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Modello'), 't-1');
    await user.type(screen.getByLabelText('Somma'), '100');
    await user.click(screen.getByRole('button', { name: 'Mostra l’anteprima' }));
    expect(await screen.findByText(/Mancano 2 dati/)).toBeInTheDocument();
    expect(screen.getByText(/I clienti sono 2/)).toBeInTheDocument();
    expect(JSON.parse(sent('post', '/work/document-templates/t-1/preview')[0].data)).toEqual({ practice: 'P-001', proceeding: 'P-001-A', signer: null, answers: [{ ask: 'Somma', value: '100' }] });
    // Something changed: the old preview makes no document.
    await user.type(screen.getByLabelText('I fatti'), 'x');
    expect(screen.getByRole('button', { name: 'Crea il documento' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Aggiorna l’anteprima' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crea il documento' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Crea il documento' }));
    await waitFor(() => expect(onMade).toHaveBeenCalledWith({ name: 'x.docx' }, 2));
    expect(JSON.parse(sent('post', '/work/documents/from-template')[0].data)).toMatchObject({ template: 't-1', number: 2, practice: 'P-001' });
  });

  it('has a changed template previewed again', async () => {
    show({ 'POST /work/documents/from-template': { status: 409, data: { detail: 'Il modello è cambiato dopo l’anteprima.', error: 'template_changed' } } });
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Modello'), 't-1');
    await user.click(screen.getByRole('button', { name: 'Mostra l’anteprima' }));
    await user.click(await screen.findByRole('button', { name: 'Crea il documento' }));
    expect(await screen.findByText('Il modello è cambiato dopo l’anteprima.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crea il documento' })).toBeDisabled();
  });

  it('warns on a template nobody approved', async () => {
    show();
    await userEvent.setup().selectOptions(await screen.findByLabelText('Modello'), 'lexcraft.diffida');
    expect(screen.getByText(/Il documento lo dirà in testa/)).toBeInTheDocument();
  });
});

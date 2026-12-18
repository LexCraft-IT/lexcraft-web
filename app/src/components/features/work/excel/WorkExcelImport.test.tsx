import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { InternalAxiosRequestConfig } from 'axios';
import { apiClient } from '../../../../services/api';
import type { WorkExcelNextChecks, WorkExcelPreview } from '../../../../types/work';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
import { memberCarlo, members } from '../__fixtures__';
import { workStore } from '../workStore';
import { WorkExcelPanel } from './WorkExcelPanel';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

const counts = { create: 0, update: 0, unchanged: 0, conflict: 0, invalid: 0 };
const nextChecks: WorkExcelNextChecks = {
  count: 1,
  text: 'Una verifica ricorrente chiusa dal file crea la prossima.',
  truncated: false,
  rows: [{ after: 'E-0001', code: 'E-0003', title: 'Controllo PEC', date: '2027-03-17' }],
};
const preview = (extra: Partial<WorkExcelPreview> = {}): WorkExcelPreview => ({
  previewId: 'p-1',
  expiresAt: '2027-03-10T10:15:00.000Z',
  file: { sha256: 'a'.repeat(64), bytes: 1000 },
  format: { id: 'lexcraft', name: 'LexCraft' },
  choices: { people: [], subjects: [] },
  canApply: true,
  blocking: [],
  ignoredSheets: ['Appunti'],
  totals: { ...counts, update: 1, invalid: 1 },
  indirectDates: { count: 1, text: "1 scadenza cambia data per effetto dell'importazione.", truncated: false, rows: [{ code: 'E-0009', before: '2027-04-01', after: '2027-04-02' }] },
  nextChecks,
  sheets: [
    {
      id: 'events', name: 'Eventi', error: null, warnings: [], truncated: false, counts: { ...counts, update: 1, invalid: 1 },
      refusedBy: [{ reason: 'Riga senza codice: non viene importata.', rows: 1 }],
      adjustedBy: [],
      rows: [
        { line: 2, code: 'E-0001', outcome: 'update', reasons: [], notes: [], changes: [{ field: 'Stato', before: 'Da fare', after: 'Fatta' }] },
        { line: 3, code: null, outcome: 'invalid', reasons: ['Riga senza codice: non viene importata.'], notes: [], changes: [] },
      ],
    },
  ],
  ...extra,
});

function draw(routes: FakeWorkRoutes) {
  api = fakeWorkApi({ 'GET /work/excel': { data: { linked: false, export: true, import: true } }, ...routes });
  render(<WorkExcelPanel />);
}
const choose = async () => userEvent.click(await screen.findByRole('button', { name: 'Scegli il file da importare' }));

describe('the import of a workbook', () => {
  it('shows what would change, the next checks and the dates it moves, then writes it and says what it did', async () => {
    draw({
      'POST /work/excel/import/preview': { data: preview() },
      'POST /work/excel/import/p-1/apply': { data: { applied: true, created: 0, updated: 1, unchanged: 0, skipped: { conflict: 0, invalid: 1 }, nextChecks } },
    });
    await choose();
    expect(await screen.findByRole('heading', { name: /Anteprima/ })).toHaveFocus();
    expect(screen.getByText(/E-0003, «Controllo PEC», 17\/03\/2027 \(dopo E-0001\)/)).toBeInTheDocument();
    expect(screen.getByText(/Da fare → Fatta/)).toBeInTheDocument();
    expect(screen.getByText('Riga senza codice: non viene importata.')).toBeInTheDocument();
    // Why rows are not imported, grouped, under the sheet's counts and open without a click.
    expect(screen.getByText('Righe non importate:')).toBeVisible();
    expect(screen.getByText('1 riga: Riga senza codice: non viene importata.')).toBeVisible();
    expect(screen.getByText(/E-0009: 01\/04\/2027 → 02\/04\/2027/)).toBeInTheDocument();
    expect(screen.getByText(/Appunti/)).toBeInTheDocument();

    const before = workStore.getState().version;
    await userEvent.click(screen.getByRole('button', { name: 'Importa' }));
    expect(await screen.findByText(/0 righe create, 1 modificata, 1 saltata\. In più, 1 nuova verifica creata da una ricorrente\./)).toBeInTheDocument();
    expect(workStore.getState().version).toBe(before + 1);
    expect(screen.queryByRole('heading', { name: /Anteprima/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scegli il file da importare' })).toHaveFocus();
    // No path and no file leave the page, and a slow choice in the dialog is not cut.
    const sent = api!.sent.filter((c) => c.url?.startsWith('/work/excel/import'));
    expect(sent.map((c) => [JSON.parse(c.data as string), c.timeout])).toEqual([[{}, 0], [{}, 0]]);
  });

  it('cannot be applied when the server says so, with its reasons', async () => {
    draw({ 'POST /work/excel/import/preview': { data: preview({ canApply: false, blocking: ['Eventi: manca la colonna Codice.'] }) } });
    await choose();
    expect(await screen.findByRole('alert')).toHaveTextContent('Eventi: manca la colonna Codice.');
    expect(screen.getByRole('button', { name: 'Importa' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(await screen.findByRole('button', { name: 'Scegli il file da importare' })).toHaveFocus();
  });

  it('says in the server\'s words a dialog closed without a choice, and a preview that is no longer good', async () => {
    let closed = true;
    draw({
      'POST /work/excel/import/preview': () => (closed ? { status: 409, data: { error: 'conflict', detail: 'Importazione annullata.' } } : { data: preview() }),
      'POST /work/excel/import/p-1/apply': { status: 409, data: { error: 'conflict', detail: "I dati sono cambiati dopo l'anteprima: rifare l'anteprima." } },
    });
    await choose();
    expect(await screen.findByRole('alert')).toHaveTextContent('Importazione annullata.');
    closed = false;
    await choose();
    await userEvent.click(await screen.findByRole('button', { name: 'Importa' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("rifare l'anteprima");
    expect(screen.getByRole('button', { name: 'Scegli il file da importare' })).toBeEnabled();
  });

  it('is not offered by a server that does not have it', async () => {
    draw({ 'GET /work/excel': { data: { linked: false, export: true } } });
    expect(await screen.findByRole('button', { name: 'Esporta in Excel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Scegli il file da importare' })).not.toBeInTheDocument();
  });
});

// --- The firm's workbook (T199, PR F) ---------------------------------------------------------------------------------

const SUBJECT_A = '5f1d0000-0000-4000-8000-00000000000a';
const SUBJECT_B = '5f1d0000-0000-4000-8000-00000000000b';
const firmPreview = (extra: Partial<WorkExcelPreview> = {}): WorkExcelPreview =>
  preview({
    format: { id: 'firm', name: 'Scadenzario dello studio (v3)' },
    totals: { ...counts, create: 3 },
    choices: {
      people: [
        { key: 'persona uno', name: 'Persona Uno', rows: 2, sheets: ['Eventi', 'Pratiche'], reason: null, suggested: null },
        { key: 'rossi & bianchi', name: 'Rossi & Bianchi', rows: 1, sheets: ['Pratiche'], reason: 'composite', suggested: null },
        { key: 'mario', name: 'Mario', rows: 1, sheets: ['Pratiche'], reason: 'party', suggested: null },
      ],
      subjects: [
        {
          key: 'mario rossi', name: 'Mario Rossi', rows: 2,
          candidates: [
            { id: SUBJECT_A, name: 'Mario Rossi', pec: 'mario@pec.example.invalid', kind: 'person' },
            { id: SUBJECT_B, name: 'Mario Rossi', pec: null, kind: 'organisation' },
          ],
        },
      ],
    },
    ...extra,
  });
const drawFirm = (routes: FakeWorkRoutes) => draw({ 'GET /work/members': { data: { members } }, ...routes });
const send = () => JSON.parse(api!.sent.find((c) => c.url === '/work/excel/import/p-1/apply')!.data as string);

describe('the import of the firm\'s workbook', () => {
  it('names the format recognised, and does not apply until every name and every doubt has its choice', async () => {
    drawFirm({
      'POST /work/excel/import/preview': { data: firmPreview() },
      'POST /work/excel/import/p-1/apply': { data: { applied: true, created: 3, updated: 0, unchanged: 0, skipped: { conflict: 0, invalid: 0 }, nextChecks: { ...nextChecks, count: 0, rows: [] } } },
    });
    await choose();
    expect(await screen.findByText('Scadenzario dello studio (v3)')).toBeInTheDocument();
    const apply = screen.getByRole('button', { name: 'Importa' });
    expect(apply).toBeDisabled();
    expect(screen.getByText('Mancano 4 scelte: finché non le hai fatte non puoi importare.')).toBeInTheDocument();

    // A name that is no member: with its count of rows and sheets; create, a member, or empty.
    const person = screen.getByRole('combobox', { name: 'Persona Uno' });
    expect(screen.getByText(/2 righe: Eventi, Pratiche\./)).toBeInTheDocument();
    expect(within(person).getAllByRole('option').map((o) => o.textContent)).toEqual(['Scegli…', 'Crea persona', 'È Anna Rossi', 'È Carlo Neri', 'È Luca Bianchi', 'Lascia vuoto']);
    // A composite name and a party's: said why, and never «Crea persona».
    const composite = screen.getByRole('combobox', { name: 'Rossi & Bianchi' });
    expect(within(composite).queryByRole('option', { name: 'Crea persona' })).not.toBeInTheDocument();
    expect(screen.getByText(/Sono più persone nello stesso campo/)).toBeInTheDocument();
    const party = screen.getByRole('combobox', { name: 'Mario' });
    expect(within(party).queryByRole('option', { name: 'Crea persona' })).not.toBeInTheDocument();
    expect(screen.getByText(/È anche il nome di una parte/)).toBeInTheDocument();
    // A party in doubt: the candidates, and «Uno nuovo».
    const subject = screen.getByRole('combobox', { name: 'Mario Rossi' });
    expect(within(subject).getAllByRole('option').map((o) => o.textContent)).toEqual(['Scegli…', 'Mario Rossi (persona, mario@pec.example.invalid)', 'Mario Rossi (organizzazione)', 'Uno nuovo']);

    await userEvent.selectOptions(person, 'create');
    await userEvent.selectOptions(composite, 'leave');
    await userEvent.selectOptions(party, `member:${memberCarlo.id}`);
    expect(apply).toBeDisabled();
    expect(screen.getByText('Manca una scelta: finché non l’hai fatta non puoi importare.')).toBeInTheDocument();
    await userEvent.selectOptions(subject, SUBJECT_B);
    expect(apply).toBeEnabled();
    expect(screen.queryByText(/Manca/)).not.toBeInTheDocument();

    await userEvent.click(apply);
    expect(await screen.findByText(/Importazione riuscita: 3 righe create/)).toBeInTheDocument();
    // The choices go in exactly as the server's strict body has them.
    expect(send()).toEqual({
      people: [
        { name: 'Persona Uno', action: 'create' },
        { name: 'Rossi & Bianchi', action: 'leave' },
        { name: 'Mario', action: 'member', memberId: memberCarlo.id },
      ],
      subjects: [{ key: 'mario rossi', subjectId: SUBJECT_B }],
    });
  });

  it('sends «uno nuovo» as a null subject, and no choices at all for a workbook that asks none', async () => {
    drawFirm({
      'POST /work/excel/import/preview': { data: firmPreview({ choices: { people: [], subjects: firmPreview().choices.subjects } }) },
      'POST /work/excel/import/p-1/apply': { data: { applied: true, created: 3, updated: 0, unchanged: 0, skipped: { conflict: 0, invalid: 0 }, nextChecks: { ...nextChecks, count: 0, rows: [] } } },
    });
    await choose();
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Mario Rossi' }), 'new');
    await userEvent.click(screen.getByRole('button', { name: 'Importa' }));
    await screen.findByText(/Importazione riuscita/);
    expect(send()).toEqual({ subjects: [{ key: 'mario rossi', subjectId: null }] });
    // LexCraft's own format took an empty body (the first test of this file), and a firm's with no name to ask the same.
    expect(api!.sent.some((c) => c.url === '/work/members')).toBe(false);
  });

  it('keeps the preview when the server asks for the choices again, so they are not lost', async () => {
    drawFirm({
      'POST /work/excel/import/preview': { data: firmPreview({ choices: { people: [], subjects: firmPreview().choices.subjects } }) },
      'POST /work/excel/import/p-1/apply': { status: 409, data: { error: 'excel_choices_invalid', detail: 'Una scelta non è ammessa: un nome composto o uguale a quello di una parte si assegna a un membro o si lascia vuoto.' } },
    });
    await choose();
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Mario Rossi' }), SUBJECT_A);
    await userEvent.click(screen.getByRole('button', { name: 'Importa' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Una scelta non è ammessa');
    // Still the preview, with the choice made: the server holds it too.
    expect(screen.getByRole('heading', { name: /Anteprima/ })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Mario Rossi' })).toHaveValue(SUBJECT_A);
    expect(screen.getByRole('button', { name: 'Importa' })).toBeEnabled();
  });

  it('says so when the members cannot be read, and still offers the other choices', async () => {
    draw({ 'POST /work/excel/import/preview': { data: firmPreview({ choices: { people: [firmPreview().choices.people[0]], subjects: [] } }) } });
    await choose();
    expect(await screen.findByText(/Non riesco a leggere i membri dello studio/)).toBeInTheDocument();
    expect(within(screen.getByRole('combobox', { name: 'Persona Uno' })).getAllByRole('option').map((o) => o.textContent)).toEqual(['Scegli…', 'Crea persona', 'Lascia vuoto']);
  });
});

describe('what the server suggests, and what it says it refuses', () => {
  const suggestedPreview = () =>
    firmPreview({
      choices: {
        people: [
          { key: 'persona uno', name: 'Persona Uno', rows: 2, sheets: ['Eventi'], reason: null, suggested: 'create' },
          { key: 'persona due', name: 'Persona Due', rows: 1, sheets: ['Diario'], reason: null, suggested: 'leave' },
          { key: 'persona tre', name: 'Persona Tre', rows: 1, sheets: ['Pratiche'], reason: null, suggested: null },
          { key: 'mario', name: 'Mario', rows: 1, sheets: ['Pratiche'], reason: 'party', suggested: null },
        ],
        subjects: [],
      },
    });
  const applied = { data: { applied: true, created: 3, updated: 0, unchanged: 0, skipped: { conflict: 0, invalid: 0 }, nextChecks: { ...nextChecks, count: 0, rows: [] } } };

  it('starts each name from the suggestion and leaves «Scegli…» where there is none; each can be changed', async () => {
    drawFirm({ 'POST /work/excel/import/preview': { data: suggestedPreview() }, 'POST /work/excel/import/p-1/apply': applied });
    await choose();
    expect(await screen.findByRole('combobox', { name: 'Persona Uno' })).toHaveValue('create');
    expect(screen.getByRole('combobox', { name: 'Persona Due' })).toHaveValue('leave');
    expect(screen.getByRole('combobox', { name: 'Persona Tre' })).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Mario' })).toHaveValue('');
    expect(screen.getByText(/ho già indicato la risposta più probabile/)).toBeInTheDocument();
    // Only the two that the lawyer must decide are missing.
    expect(screen.getByText('Mancano 2 scelte: finché non le hai fatte non puoi importare.')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Persona Tre' }), 'create');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mario' }), `member:${memberCarlo.id}`);
    // A suggestion is changed like any answer.
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Persona Uno' }), 'leave');
    await userEvent.click(screen.getByRole('button', { name: 'Importa' }));
    await screen.findByText(/Importazione riuscita/);
    expect(send()).toEqual({
      people: [
        { name: 'Persona Uno', action: 'leave' },
        { name: 'Persona Due', action: 'leave' },
        { name: 'Persona Tre', action: 'create' },
        { name: 'Mario', action: 'member', memberId: memberCarlo.id },
      ],
    });
  });

  it('applies at once when every name has a suggestion', async () => {
    const all = suggestedPreview();
    all.choices.people = all.choices.people.slice(0, 2);
    drawFirm({ 'POST /work/excel/import/preview': { data: all }, 'POST /work/excel/import/p-1/apply': applied });
    await choose();
    expect(await screen.findByRole('button', { name: 'Importa' })).toBeEnabled();
    expect(screen.queryByText(/Manca/)).not.toBeInTheDocument();
  });

  it('never starts a name that has a reason on «Crea persona», whatever the server suggested', async () => {
    const odd = suggestedPreview();
    odd.choices.people = [{ key: 'rossi & bianchi', name: 'Rossi & Bianchi', rows: 1, sheets: ['Pratiche'], reason: 'composite', suggested: 'create' }];
    drawFirm({ 'POST /work/excel/import/preview': { data: odd } });
    await choose();
    expect(await screen.findByRole('combobox', { name: 'Rossi & Bianchi' })).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Importa' })).toBeDisabled();
  });

  it('lists under each sheet why rows are not imported, grouped, with the rows behind a second click, and nothing for a sheet that refuses none', async () => {
    const refusing = firmPreview({ choices: { people: [], subjects: [] } });
    refusing.sheets = [
      {
        ...refusing.sheets[0],
        refusedBy: [
          { reason: "Evento senza data e senza calcolo: nell'app ogni evento ha una data o si calcola da un altro.", rows: 35 },
          { reason: 'La regola non esiste.', rows: 1 },
        ],
      },
      { id: 'practices', name: 'Pratiche', error: null, warnings: [], truncated: false, counts: { ...counts, create: 3 }, rows: [], refusedBy: [], adjustedBy: [] },
    ];
    drawFirm({ 'POST /work/excel/import/preview': { data: refusing } });
    await choose();
    expect(await screen.findByText('Righe non importate:')).toBeVisible();
    expect(screen.getAllByText('Righe non importate:')).toHaveLength(1);
    expect(screen.getByText("35 righe: Evento senza data e senza calcolo: nell'app ogni evento ha una data o si calcola da un altro.")).toBeVisible();
    expect(screen.getByText('1 riga: La regola non esiste.')).toBeVisible();
    // The sheet's rows are behind «Elenco delle righe»; the sheet that refuses none is as before.
    expect(screen.getByText('Elenco delle righe')).toBeVisible();
    expect(screen.getByText(/Da fare → Fatta/)).not.toBeVisible();
    await userEvent.click(screen.getByText('Elenco delle righe'));
    expect(screen.getByText(/Da fare → Fatta/)).toBeVisible();
    expect(screen.getByText(/^Pratiche: 3 righe nuove/).closest('details')).not.toHaveAttribute('open');
  });

  it('lists under the sheet the rows imported with a correction, as a note and not an error, opening the sheet by itself', async () => {
    const adjusting = firmPreview({ choices: { people: [], subjects: [] } });
    adjusting.sheets = [
      {
        ...adjusting.sheets[0],
        refusedBy: [],
        adjustedBy: [{ reason: "Calcolo da ripristinare: l'evento di partenza non ha una data scritta a mano. Creato senza data, da verificare.", rows: 4 }],
      },
      { id: 'practices', name: 'Pratiche', error: null, warnings: [], truncated: false, counts: { ...counts, create: 3 }, rows: [], refusedBy: [], adjustedBy: [] },
    ];
    drawFirm({ 'POST /work/excel/import/preview': { data: adjusting } });
    await choose();
    const title = await screen.findByText('Righe importate con una correzione:');
    expect(title).toBeVisible();
    expect(title.closest('div')).toHaveClass('text-amber-800');
    expect(title.closest('div')).not.toHaveClass('text-red-800');
    expect(screen.getByText("4 righe: Calcolo da ripristinare: l'evento di partenza non ha una data scritta a mano. Creato senza data, da verificare.")).toBeVisible();
    expect(screen.queryByText('Righe non importate:')).not.toBeInTheDocument();
    // The rows of the sheet wait behind a second click; the sheet with nothing to say stays closed.
    expect(screen.getByText('Elenco delle righe')).toBeVisible();
    expect(screen.getByText(/Da fare → Fatta/)).not.toBeVisible();
    expect(screen.getByText(/^Pratiche: 3 righe nuove/).closest('details')).not.toHaveAttribute('open');
  });

  it('says both lists on one sheet, the refusals first', async () => {
    const both = firmPreview({ choices: { people: [], subjects: [] } });
    both.sheets = [{ ...both.sheets[0], refusedBy: [{ reason: 'La regola non esiste.', rows: 1 }], adjustedBy: [{ reason: 'Creato senza data.', rows: 2 }] }];
    drawFirm({ 'POST /work/excel/import/preview': { data: both } });
    await choose();
    const refused = await screen.findByText('Righe non importate:');
    const adjusted = screen.getByText('Righe importate con una correzione:');
    expect(refused.compareDocumentPosition(adjusted) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('says that the import is running and may take minutes, with the button busy, then no more', async () => {
    drawFirm({ 'POST /work/excel/import/preview': { data: firmPreview({ choices: { people: [], subjects: [] } }) }, 'POST /work/excel/import/p-1/apply': applied });
    await choose();
    const importa = await screen.findByRole('button', { name: 'Importa' });
    expect(screen.queryByText(/Importazione in corso/)).not.toBeInTheDocument();
    // The apply is held, as a long transaction is.
    const inner = apiClient.defaults.adapter as (config: InternalAxiosRequestConfig) => Promise<unknown>;
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    apiClient.defaults.adapter = async (config) => {
      if (config.url?.endsWith('/apply')) await gate;
      return inner(config) as never;
    };
    await userEvent.click(importa);
    expect(await screen.findByText('Importazione in corso: può richiedere qualche minuto. Non chiudere LexCraft.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Importa' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled();
    release();
    await screen.findByText(/Importazione riuscita/);
    expect(screen.queryByText(/Importazione in corso/)).not.toBeInTheDocument();
  });
});

describe('a server that does not send what the page now reads', () => {
  it('draws a sheet with no `refusedBy` and names with no `suggested` as before, without the sentence about suggestions', async () => {
    const old = firmPreview();
    old.sheets = old.sheets.map((sheet) => ({ ...sheet, refusedBy: undefined as never, adjustedBy: undefined as never }));
    old.choices.people = old.choices.people.map((entry) => ({ ...entry, suggested: undefined as never }));
    drawFirm({ 'POST /work/excel/import/preview': { data: old } });
    await choose();
    expect(await screen.findByRole('combobox', { name: 'Persona Uno' })).toHaveValue('');
    expect(screen.queryByText(/ho già indicato/)).not.toBeInTheDocument();
    expect(screen.queryByText('Righe non importate:')).not.toBeInTheDocument();
    expect(screen.queryByText('Righe importate con una correzione:')).not.toBeInTheDocument();
    expect(screen.getByText(/^Eventi: /)).toBeInTheDocument();
  });

  it('says a busy Work in the server\'s words when the apply is refused with 503', async () => {
    drawFirm({
      'POST /work/excel/import/preview': { data: firmPreview({ choices: { people: [], subjects: [] } }) },
      'POST /work/excel/import/p-1/apply': { status: 503, data: { error: 'work_busy', detail: 'Importazione in corso: riprovare tra poco.' } },
    });
    await choose();
    await userEvent.click(await screen.findByRole('button', { name: 'Importa' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Importazione in corso: riprovare tra poco.');
  });

  it('keeps the note of a running import as a live region from the start, and gives it its words only while it runs', async () => {
    drawFirm({ 'POST /work/excel/import/preview': { data: firmPreview({ choices: { people: [], subjects: [] } }) } });
    await choose();
    await screen.findByRole('button', { name: 'Importa' });
    const regions = screen.getAllByRole('status').filter((node) => node.tagName === 'P');
    expect(regions.some((node) => node.textContent === '')).toBe(true);
  });
});

describe('the choices of the firm\'s workbook, as counted', () => {
  it('a choice taken back to «Scegli…» is missing again, for a person and for a subject', async () => {
    const { missingChoices } = await import('./useWorkExcelImport');
    const preview = {
      choices: {
        people: [{ key: 'prova rossi', name: '[PROVA] Rossi', rows: 2, sheets: ['Pratiche'], reason: null, suggested: null }],
        subjects: [{ key: 's1', name: '[PROVA] Bianchi', rows: 1, candidates: [] }],
      },
    } as unknown as WorkExcelPreview;
    expect(missingChoices(preview, { people: { 'prova rossi': 'create' }, subjects: { s1: 'new' } })).toBe(0);
    expect(missingChoices(preview, { people: { 'prova rossi': '' }, subjects: { s1: 'new' } })).toBe(1);
    expect(missingChoices(preview, { people: { 'prova rossi': 'create' }, subjects: { s1: '' } })).toBe(1);
  });
});

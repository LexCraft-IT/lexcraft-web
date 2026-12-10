import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WorkExcelNextChecks, WorkExcelPreview } from '../../../../types/work';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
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
  canApply: true,
  blocking: [],
  ignoredSheets: ['Appunti'],
  totals: { ...counts, update: 1, invalid: 1 },
  indirectDates: { count: 1, text: "1 scadenza cambia data per effetto dell'importazione.", truncated: false, rows: [{ code: 'E-0009', before: '2027-04-01', after: '2027-04-02' }] },
  nextChecks,
  sheets: [
    {
      id: 'events', name: 'Eventi', error: null, warnings: [], truncated: false, counts: { ...counts, update: 1, invalid: 1 },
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

import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import type { WorkFirmExportReport } from '../../../../types/work';
import { WorkExcelPanel } from './WorkExcelPanel';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('Excel', () => {
  it('offers the export with the log box, and says the file name once written', async () => {
    api = fakeWorkApi({
      'GET /work/excel': { data: { linked: false, export: true } },
      'POST /work/excel/export': { data: { written: true, name: 'LexCraft-registro-2027-03-10.xlsx' } },
    });
    render(<WorkExcelPanel />);
    expect(await screen.findByRole('heading', { name: 'Excel' })).toBeInTheDocument();
    const log = await screen.findByRole('checkbox', { name: 'Includi il registro delle modifiche' });
    expect(log).not.toBeChecked();

    await userEvent.click(log);
    await userEvent.click(screen.getByRole('button', { name: 'Esporta in Excel' }));

    expect(await screen.findByText(/LexCraft-registro-2027-03-10\.xlsx/)).toBeInTheDocument();
    const sent = api?.sent.find((c) => c.url === '/work/excel/export');
    expect(JSON.parse(sent?.data as string)).toEqual({ includeLog: true });
  });

  it('says a cancelled dialog as the server said it', async () => {
    api = fakeWorkApi({
      'GET /work/excel': { data: { linked: false, export: true } },
      'POST /work/excel/export': { status: 409, data: { error: 'conflict', detail: 'Esportazione annullata.' } },
    });
    render(<WorkExcelPanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Esporta in Excel' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esportazione annullata.');
  });

  it('says it is not available when export is off', async () => {
    api = fakeWorkApi({ 'GET /work/excel': { data: { linked: false, export: false } } });
    render(<WorkExcelPanel />);
    expect(await screen.findByText(/non è disponibile/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Esporta in Excel' })).not.toBeInTheDocument();
  });

  it('the client asks the status and the export', async () => {
    api = fakeWorkApi({
      'GET /work/excel': { data: { linked: false, export: true } },
      'POST /work/excel/export': { data: { written: true, name: 'LexCraft-registro-2027-03-10.xlsx' } },
    });
    expect(await workService.excelStatus()).toEqual({ linked: false, export: true });
    await waitFor(() => expect((api?.sent.length ?? 0) > 0).toBe(true));
    expect((await workService.exportExcel({ includeLog: false })).written).toBe(true);
  });
});

const REPORT: WorkFirmExportReport = {
  written: true,
  name: 'Scadenzario-2027-03-10.xlsx',
  rows: { practices: 3, proceedings: 3, events: 3, accounting: 4 },
  lengthened: { practices: 97, events: 97 },
  differentDates: ['E-0002', 'E-0006'],
  cut: { lists: [{ list: 'courts', cut: 7 }], partialCosts: ['P-002-A'], severalCollections: ['PP-002'], courtHolidays: 1, partiesWithoutColumn: 2, duplicateCodes: ['PP-001'] },
  missing: { sheets: ['Liste'], columns: [{ sheet: 'Eventi', header: 'Preavviso (gg)' }] },
};
const firmRoutes = (extra: Parameters<typeof fakeWorkApi>[0] = {}) => ({ 'GET /work/excel': { data: { linked: false, export: true, import: true } }, ...extra });

describe('the export into the firm\'s template', () => {
  it('writes into the template, with the body the server\'s strict schema takes, and reports what it did and what did not fit', async () => {
    api = fakeWorkApi(firmRoutes({ 'POST /work/excel/firm/export': { data: REPORT } }));
    render(<WorkExcelPanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Esporta nel formato dello studio' }));

    expect(await screen.findByText('Scadenzario scritto nel file «Scadenzario-2027-03-10.xlsx».')).toBeInTheDocument();
    const sent = api.sent.find((c) => c.url === '/work/excel/firm/export');
    // No path leaves the page, and the choice of the template in the shell's dialog is not cut by a timeout.
    expect([JSON.parse(sent?.data as string), sent?.timeout]).toEqual([{}, 0]);

    const report = screen.getByRole('region', { name: 'Che cosa è stato scritto nel file' });
    expect(within(report).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Pratiche: 3 righe', 'Procedimenti: 3 righe', 'Eventi: 3 righe', 'Preventivi e parcelle: 4 righe',
      'Pratiche: +97 righe', 'Eventi: +97 righe',
      expect.stringContaining('2 eventi hanno una data diversa da quella che il modello calcola: E-0002, E-0006'),
      'Uffici giudiziari: 7 valori non entrano nel modello e sono rimasti fuori.',
      expect.stringContaining('Spese incassate solo in parte'),
      'Parcelle con più incassi, scritte come somma e ultimo giorno: PP-002.',
      '1 festività di un solo ufficio giudiziario: il modello non ha dove scriverle.',
      '2 parti di un ruolo per cui il modello non ha una colonna: non scritte.',
      expect.stringContaining('(PP-001)'),
      'Fogli che il modello non ha, quindi non scritti: Liste.',
      'Colonne che il modello non ha, quindi non scritte: Eventi › Preavviso (gg).',
    ]);
    expect(within(report).getByText(/P-002-A/)).toBeInTheDocument();
  });

  it('«Cambia il modello» asks for another template', async () => {
    api = fakeWorkApi(firmRoutes({ 'POST /work/excel/firm/export': { data: { ...REPORT, lengthened: {}, differentDates: [], cut: { ...REPORT.cut, lists: [], partialCosts: [], severalCollections: [], courtHolidays: 0, partiesWithoutColumn: 0, duplicateCodes: [] }, missing: { sheets: [], columns: [] } } } }));
    render(<WorkExcelPanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cambia il modello' }));
    expect(await screen.findByText(/Scadenzario scritto nel file/)).toBeInTheDocument();
    expect(JSON.parse(api.sent.find((c) => c.url === '/work/excel/firm/export')?.data as string)).toEqual({ changeTemplate: true });
    // Nothing left out: said so, not left to be guessed.
    expect(screen.getByText('Nel modello è entrato tutto.')).toBeInTheDocument();
    expect(screen.queryByText('Fogli allungati: il modello non aveva righe a sufficienza')).not.toBeInTheDocument();
  });

  it.each([
    ['excel_template', 'Il file scelto non è lo scadenzario dello studio: mancano i fogli o le intestazioni che lo riconoscono. Sceglierne un altro.'],
    ['excel_template_target', 'Il file di destinazione è il modello: scegliere un altro nome, il modello non si sovrascrive.'],
    ['excel_template_lengthen', "Il modello non si può allungare con certezza: Settimana!A1 legge Eventi!$A$3:$A$4, che non arriva all'ultima riga (5)"],
    ['conflict', 'Esportazione annullata.'],
  ])('says a refusal (%s) in the server\'s words, with no report', async (error, detail) => {
    api = fakeWorkApi(firmRoutes({ 'POST /work/excel/firm/export': { status: 409, data: { error, detail } } }));
    render(<WorkExcelPanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Esporta nel formato dello studio' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(detail);
    expect(screen.queryByRole('region', { name: 'Che cosa è stato scritto nel file' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Esporta nel formato dello studio' })).toBeEnabled();
  });

  it('is not offered where export is off', async () => {
    api = fakeWorkApi({ 'GET /work/excel': { data: { linked: false, export: false } } });
    render(<WorkExcelPanel />);
    await screen.findByText(/non è disponibile/);
    expect(screen.queryByRole('button', { name: 'Esporta nel formato dello studio' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cambia il modello' })).not.toBeInTheDocument();
  });
});

describe('the export report, what did not fit', () => {
  it('names the views that show fewer open events, and the template\'s own lists in Italian', async () => {
    const { WorkFirmExportReport: Report } = await import('./WorkFirmExportReport');
    const report: WorkFirmExportReport = {
      ...REPORT,
      cut: { ...REPORT.cut, lists: [{ list: 'persons', cut: 2 }, { list: 'degrees', cut: 1 }], views: [{ view: 'Scadenzario atti', open: 450, shown: 300 }] },
    };
    render(<Report report={report} />);
    expect(screen.getByText(/«Scadenzario atti» mostra 300 dei 450 eventi aperti/)).toBeInTheDocument();
    expect(screen.getByText(/^Persone: 2 valori non entrano/)).toBeInTheDocument();
    expect(screen.getByText(/^Grado: 1 valore non entra/)).toBeInTheDocument();
    expect(screen.queryByText('Nel modello è entrato tutto.')).not.toBeInTheDocument();
  });
});

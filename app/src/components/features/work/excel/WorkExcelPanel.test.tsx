import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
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

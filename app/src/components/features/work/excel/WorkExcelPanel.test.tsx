import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { WorkExcelPanel } from './WorkExcelPanel';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('Excel', () => {
  it('says «in arrivo»', () => {
    render(<WorkExcelPanel />);
    expect(screen.getByRole('heading', { name: 'Excel' })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo/)).toBeInTheDocument();
  });

  it('the client asks the status and the export; the route lives in this test, not in a shared file', async () => {
    api = fakeWorkApi({
      'GET /work/excel': { data: { linked: false, export: true } },
      'POST /work/excel/export': { data: { written: true, name: 'LexCraft-registro-2027-03-10.xlsx' } },
    });
    expect(await workService.excelStatus()).toEqual({ linked: false, export: true });
    expect((await workService.exportExcel({ includeLog: false })).written).toBe(true);
  });
});

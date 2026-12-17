import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { WorkInsolvencyBlock } from './WorkInsolvencyBlock';
import { isInsolvencyType } from './WorkRegisterFields';
import { resetWork, workStore } from './workStore';
import { fakeWorkApi, type FakeWorkRoutes } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';
import type { WorkInsolvency, WorkProceeding } from '../../../types/work';

let api: ReturnType<typeof fakeWorkApi>;
beforeEach(() => {
  resetWork();
  workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
});
afterEach(() => api?.restore());

const bankrupt: WorkProceeding = { ...fx.proceedingCivil, type: 'Concorsuale' };
const URL = `/work/proceedings/${bankrupt.code}/insolvency`;
const row: WorkInsolvency = {
  proceeding: { code: bankrupt.code }, version: 3, procedureType: 'Liquidazione giudiziale', rank: 'privilegiato art. 2751-bis n. 2', claimStatus: 'filed', notes: 'Domanda depositata.',
  createdAt: '2027-02-01T09:00:00.000Z', updatedAt: '2027-02-01T09:00:00.000Z',
};
const routes = (insolvency: WorkInsolvency | null, extra: FakeWorkRoutes = {}): FakeWorkRoutes => ({ [`GET ${URL}`]: { data: { insolvency } }, ...extra });
const show = (proceeding = bankrupt) => render(<MemoryRouter><WorkInsolvencyBlock proceeding={proceeding} /></MemoryRouter>);
const sentTo = (method: string) => api.sent.find((c) => c.method === method && c.url === URL);

describe('«Procedura concorsuale» of a proceeding (T199)', () => {
  it('knows a «Concorsuale» type, whatever its case', () => {
    expect(isInsolvencyType('Concorsuale')).toBe(true);
    expect(isInsolvencyType(' concorsuale ')).toBe(true);
    expect(isInsolvencyType('Cognizione ordinaria')).toBe(false);
    expect(isInsolvencyType(null)).toBe(false);
  });

  it('draws the block on a «Concorsuale» proceeding with no data yet, and writes them whole at version 0', async () => {
    api = fakeWorkApi(routes(null, { [`PUT ${URL}`]: { data: row } }));
    show();
    expect(await screen.findByRole('heading', { name: 'Procedura concorsuale' })).toBeInTheDocument();
    expect(await screen.findByText('Nessun dato della procedura.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: `Modifica i dati della procedura di ${bankrupt.code}` }));
    const form = await screen.findByRole('form');
    const claim = within(form).getByLabelText('Stato della domanda');
    expect(within(claim).getAllByRole('option').map((o) => o.textContent)).toEqual([
      '—', 'Da depositare', 'Depositata', 'Tardiva da depositare', 'Tardiva depositata', 'Ammessa', 'Ammessa in parte', 'Esclusa', 'Chiuso',
    ]);
    await userEvent.type(within(form).getByLabelText('Tipo di procedura'), 'Fallimento');
    await userEvent.selectOptions(claim, 'to_file');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(sentTo('put')).toBeTruthy());
    expect(JSON.parse(sentTo('put')!.data as string)).toEqual({ version: 0, procedureType: 'Fallimento', rank: null, claimStatus: 'to_file', notes: null });
  });

  it('shows the four fields it has, and a save sends all four with the version read, the ones untouched as they were', async () => {
    api = fakeWorkApi(routes(row, { [`PUT ${URL}`]: { data: { ...row, claimStatus: 'admitted', version: 4 } } }));
    show();
    const block = await screen.findByRole('region', { name: 'Procedura concorsuale' });
    expect(await within(block).findByText('Liquidazione giudiziale')).toBeInTheDocument();
    expect(block).toHaveTextContent('privilegiato art. 2751-bis n. 2');
    expect(block).toHaveTextContent('Depositata');
    expect(block).toHaveTextContent('Domanda depositata.');
    await userEvent.click(within(block).getByRole('button', { name: `Modifica i dati della procedura di ${bankrupt.code}` }));
    const form = await screen.findByRole('form');
    await userEvent.selectOptions(within(form).getByLabelText('Stato della domanda'), 'admitted');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(sentTo('put')).toBeTruthy());
    expect(JSON.parse(sentTo('put')!.data as string)).toEqual({ version: 3, procedureType: 'Liquidazione giudiziale', rank: 'privilegiato art. 2751-bis n. 2', claimStatus: 'admitted', notes: 'Domanda depositata.' });
  });

  it('empties the data after asking, with the version read', async () => {
    api = fakeWorkApi(routes(row, { [`DELETE ${URL}`]: { data: { version: 4 } } }));
    show();
    await userEvent.click(await screen.findByRole('button', { name: /^Svuota/ }));
    const ask = await screen.findByRole('alertdialog');
    expect(ask).toHaveTextContent('Svuotare i dati della procedura?');
    expect(api.work().some((r) => r.startsWith('DELETE'))).toBe(false);
    await userEvent.click(within(ask).getByRole('button', { name: 'Svuota' }));
    await waitFor(() => expect(sentTo('delete')).toBeTruthy());
    expect(sentTo('delete')!.params).toEqual({ version: 3 });
  });

  it('draws nothing on another proceeding that has no data, and says nothing if the read fails', async () => {
    api = fakeWorkApi({});
    show(fx.proceedingCivil);
    await waitFor(() => expect(api.work()).toContain(`GET /work/proceedings/${fx.proceedingCivil.code}/insolvency`));
    expect(screen.queryByRole('heading', { name: 'Procedura concorsuale' })).toBeNull();
    expect(screen.queryByRole('alert')?.textContent ?? '').not.toMatch(/Non riesco a leggere/);
  });

  it('draws the block on a proceeding of another type that already has data', async () => {
    api = fakeWorkApi({ [`GET /work/proceedings/${fx.proceedingCivil.code}/insolvency`]: { data: { insolvency: { ...row, proceeding: { code: fx.proceedingCivil.code } } } } });
    show(fx.proceedingCivil);
    expect(await screen.findByRole('heading', { name: 'Procedura concorsuale' })).toBeInTheDocument();
    expect(await screen.findByText('Liquidazione giudiziale')).toBeInTheDocument();
  });

  it('says it cannot read, with «Riprova», where the type says it is an insolvency', async () => {
    api = fakeWorkApi({ [`GET ${URL}`]: { status: 500, data: {} } });
    show();
    expect(await screen.findByText(/Non riesco a leggere i dati della procedura/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Scrivi i dati/ })).toBeNull();
  });
});

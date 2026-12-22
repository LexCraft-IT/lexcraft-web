import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { registerUndoToastListener, type UndoToast } from '../../../../hooks/useUndoableAction';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
import { memberCarlo, proceedingCivil } from '../__fixtures__';
import { addebitiRoutes, quoteSent } from '../__fixtures__/addebiti';
import { WorkQuotesSection } from './index';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());
const routes = (extra: FakeWorkRoutes = {}): FakeWorkRoutes => ({ ...addebitiRoutes, ...extra });
const render_ = () => render(<MemoryRouter><WorkQuotesSection practice="P-001" /></MemoryRouter>);
const sentTo = (method: string, url: string) => api?.sent.find((c) => c.method === method && c.url === url);

describe('«Preventivi» of the practice (T199)', () => {
  it('lists the quotes of the practice with number, state, day, amount and who follows them', async () => {
    api = fakeWorkApi(routes());
    render_();
    const list = await screen.findByRole('list', { name: 'Preventivi della pratica' });
    expect(list).toHaveTextContent('Preventivo PP-001 · Primo grado');
    expect(list).toHaveTextContent('Inviato');
    expect(list).toHaveTextContent('4.500,00');
    expect(list).toHaveTextContent('del 10/02/2027');
    expect(list).toHaveTextContent('entro il 31/03/2027');
    expect(list).toHaveTextContent('Anna Rossi');
    expect(api.sent.find((c) => c.url === '/work/quotes')?.params.practice).toBe('P-001');
  });

  it('says so when there is none', async () => {
    api = fakeWorkApi(routes({ 'GET /work/quotes': { data: { quotes: [] } } }));
    render_();
    expect(await screen.findByText(/Nessun preventivo/)).toBeInTheDocument();
  });

  it('makes one: the practice, the amount in cents, the four states offered, the proceeding and the member chosen', async () => {
    api = fakeWorkApi(routes({ 'POST /work/quotes': { status: 201, data: quoteSent } }));
    render_();
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo preventivo' }));
    const form = await screen.findByRole('form', { name: 'Nuovo preventivo' });
    expect(within(within(form).getByLabelText('Stato')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Da fare', 'Inviato', 'Accettato', 'Rifiutato']);
    await userEvent.type(within(form).getByLabelText('Importo in euro'), '1.250,50');
    await userEvent.type(within(form).getByLabelText('Descrizione'), 'Primo grado');
    await userEvent.selectOptions(within(form).getByLabelText('Stato'), 'rejected');
    await userEvent.selectOptions(await within(form).findByLabelText('Procedimento'), proceedingCivil.code);
    await waitFor(() => expect(within(within(form).getByLabelText('Responsabile')).getAllByRole('option')).toHaveLength(4));
    await userEvent.selectOptions(within(form).getByLabelText('Responsabile'), memberCarlo.id);
    await userEvent.click(within(form).getByRole('button', { name: 'Registra il preventivo' }));
    await waitFor(() => expect(sentTo('post', '/work/quotes')).toBeTruthy());
    expect(JSON.parse(sentTo('post', '/work/quotes')!.data as string)).toMatchObject({
      practice: 'P-001', amountCents: 125050, description: 'Primo grado', status: 'rejected', proceeding: proceedingCivil.code, responsibleMemberId: memberCarlo.id, dueOn: null, notes: null,
    });
  });

  it('refuses an amount it would have to round, and writes nothing', async () => {
    api = fakeWorkApi(routes());
    render_();
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo preventivo' }));
    const form = await screen.findByRole('form', { name: 'Nuovo preventivo' });
    await userEvent.type(within(form).getByLabelText('Importo in euro'), '12,345');
    await userEvent.click(within(form).getByRole('button', { name: 'Registra il preventivo' }));
    expect(await within(form).findByText(/Scrivi l’importo in euro/)).toBeInTheDocument();
    expect(api.work().some((r) => r.startsWith('POST /work/quotes'))).toBe(false);
  });

  it('edits one, sending what changed and the version read', async () => {
    api = fakeWorkApi(routes({ [`PATCH /work/quotes/${quoteSent.id}`]: { data: { ...quoteSent, status: 'accepted', version: 2 } } }));
    render_();
    await userEvent.click(await screen.findByRole('button', { name: /^Modifica/ }));
    const form = await screen.findByRole('form', { name: 'Modifica il preventivo PP-001' });
    expect(within(form).getByLabelText('Importo in euro')).toHaveValue('4500,00');
    await userEvent.selectOptions(within(form).getByLabelText('Stato'), 'accepted');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(sentTo('patch', `/work/quotes/${quoteSent.id}`)).toBeTruthy());
    expect(JSON.parse(sentTo('patch', `/work/quotes/${quoteSent.id}`)!.data as string)).toEqual({ status: 'accepted', version: 1 });
  });

  it('can empty the amount, the proceeding and the day: they go as null', async () => {
    api = fakeWorkApi(routes({ [`PATCH /work/quotes/${quoteSent.id}`]: { data: quoteSent } }));
    render_();
    await userEvent.click(await screen.findByRole('button', { name: /^Modifica/ }));
    const form = await screen.findByRole('form', { name: 'Modifica il preventivo PP-001' });
    await userEvent.clear(within(form).getByLabelText('Importo in euro'));
    await userEvent.clear(within(form).getByLabelText('Entro il'));
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(sentTo('patch', `/work/quotes/${quoteSent.id}`)).toBeTruthy());
    expect(JSON.parse(sentTo('patch', `/work/quotes/${quoteSent.id}`)!.data as string)).toEqual({ amountCents: null, dueOn: null, version: 1 });
  });

  it('shows the server’s words when a write is refused', async () => {
    api = fakeWorkApi(routes({ [`PATCH /work/quotes/${quoteSent.id}`]: { status: 409, data: { detail: 'I dati sono cambiati: ricaricare la pagina.', error: 'version_conflict' } } }));
    render_();
    await userEvent.click(await screen.findByRole('button', { name: /^Modifica/ }));
    const form = await screen.findByRole('form', { name: 'Modifica il preventivo PP-001' });
    await userEvent.selectOptions(within(form).getByLabelText('Stato'), 'accepted');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    expect(await within(form).findByText('I dati sono cambiati: ricaricare la pagina.')).toBeInTheDocument();
  });

  it('puts one in the trash after asking, offers an undo, and restores from the trash’s list', async () => {
    api = fakeWorkApi(routes({
      [`DELETE /work/quotes/${quoteSent.id}`]: { data: { id: quoteSent.id, version: 2 } },
      [`POST /work/quotes/${quoteSent.id}/restore`]: { data: quoteSent },
      'GET /work/quotes': (c) => ({ data: c.params?.trashed === 'true' ? { quotes: [{ ...quoteSent, version: 2 }] } : { quotes: [quoteSent] } }),
    }));
    let toast: UndoToast | null = null;
    const stop = registerUndoToastListener((t) => { toast = t; });
    render_();
    await userEvent.click(await screen.findByRole('button', { name: /^Cestina/ }));
    const ask = await screen.findByRole('alertdialog');
    expect(ask).toHaveTextContent('Cestinare il preventivo PP-001?');
    expect(api.work().some((r) => r.startsWith('DELETE'))).toBe(false);
    await waitFor(() => expect(within(ask).getByRole('button', { name: 'Annulla' })).toHaveFocus());
    await userEvent.click(within(ask).getByRole('button', { name: 'Cestina' }));
    await waitFor(() => expect(api?.sent.some((c) => c.method === 'delete')).toBe(true));
    expect(api.sent.find((c) => c.method === 'delete')?.params).toEqual({ version: 1 });
    await waitFor(() => expect(toast).not.toBeNull());
    expect(toast!.message).toBe('Preventivo spostato nel cestino');
    await toast!.onUndo();
    expect(JSON.parse(sentTo('post', `/work/quotes/${quoteSent.id}/restore`)!.data as string)).toEqual({ version: 2 });
    stop();
    await userEvent.click(screen.getByRole('button', { name: 'Mostra il cestino dei preventivi' }));
    const trash = await screen.findByRole('list', { name: 'Preventivi nel cestino' });
    await userEvent.click(within(trash).getByRole('button', { name: /^Ripristina/ }));
    await waitFor(() => expect(api?.sent.filter((c) => c.url === `/work/quotes/${quoteSent.id}/restore`)).toHaveLength(2));
    expect(JSON.parse(api!.sent.filter((c) => c.url === `/work/quotes/${quoteSent.id}/restore`)[1].data as string)).toEqual({ version: 2 });
  });
});

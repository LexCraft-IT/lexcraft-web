import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { workService } from '../../../../services/workService';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
import { entriesPage, entryExpense, entryTime, entryUnrated, hours, tempoRoutes } from '../__fixtures__/tempo';
import { members } from '../__fixtures__';
import { centsToField, duration, euro, eurosToCents } from './tempoFormat';
import { WorkOreView, WorkTempoSection } from './index';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());
const routes = (extra: FakeWorkRoutes = {}): FakeWorkRoutes => ({
  ...tempoRoutes,
  'GET /work/members': { data: { members } },
  'GET /work/proceedings': { data: { proceedings: [] } },
  ...extra,
});

describe('tempoFormat', () => {
  it('reads euros as whole cents and writes them back', () => {
    expect(eurosToCents('45')).toBe(4500);
    expect(eurosToCents('45,5')).toBe(4550);
    expect(eurosToCents('1.234,50')).toBe(123450);
    expect(eurosToCents('1.234')).toBe(123400);
    expect(eurosToCents('abc')).toBeNull();
    expect(eurosToCents('1,234')).toBeNull();
    expect(centsToField(4550)).toBe('45,50');
    expect(duration(90)).toBe('1 h 30 min');
    expect(euro(22500).replace(/\s/g, ' ')).toContain('225,00');
  });
});

describe('Tempo e spese', () => {
  it('lists the entries with totals, where each stands, and the warning for time with no rate', async () => {
    api = fakeWorkApi(routes({ 'GET /work/entries': { data: { entries: [...entriesPage.entries, entryUnrated], nextCursor: null } } }));
    render(<WorkTempoSection practice="P-001" />);
    const list = await screen.findByRole('list', { name: 'Voci della pratica' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(within(list).getByText(/Fatturato · Proforma P-001\/1/)).toBeInTheDocument();
    expect(screen.getByText(/45 min senza tariffa/)).toBeInTheDocument();
    expect(screen.getByLabelText('Totali delle voci elencate')).toHaveTextContent('2 h 15 min');
  });

  it('explains a refusal on a billed entry in the server’s words', async () => {
    api = fakeWorkApi(routes());
    const user = userEvent.setup();
    render(<WorkTempoSection practice="P-001" />);
    await user.click(await screen.findByRole('button', { name: 'Modifica: Contributo unificato' }));
    await user.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText('La voce è su un documento emesso: si riapre prima il documento.')).toBeInTheDocument();
  });

  it('records a time as minutes and an expense as cents', async () => {
    api = fakeWorkApi(routes());
    const user = userEvent.setup();
    render(<WorkTempoSection practice="P-001" />);
    await screen.findByRole('list', { name: 'Voci della pratica' });
    await user.click(screen.getByRole('button', { name: 'Registra un tempo' }));
    await user.type(screen.getByLabelText('Ore'), '1');
    await user.type(screen.getByLabelText('Minuti'), '30');
    await user.type(screen.getByLabelText(/Descrizione/), 'Studio');
    await user.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api!.sent.find((c) => c.method === 'post' && c.url === '/work/entries')).toBeTruthy());
    expect(JSON.parse(api!.sent.find((c) => c.method === 'post')!.data)).toMatchObject({ kind: 'time', practice: 'P-001', minutes: 90 });

    await user.click(screen.getByRole('button', { name: 'Aggiungi una spesa' }));
    await user.type(screen.getByLabelText(/Importo/), '45,50');
    await user.type(screen.getByLabelText(/Descrizione/), 'Marca');
    await user.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api!.sent.filter((c) => c.method === 'post' && c.url === '/work/entries')).toHaveLength(2));
    expect(JSON.parse(api!.sent.filter((c) => c.method === 'post')[1].data)).toMatchObject({ kind: 'expense', amountCents: 4550 });
  });

  it('refuses a time with no duration before sending', async () => {
    api = fakeWorkApi(routes());
    const user = userEvent.setup();
    render(<WorkTempoSection practice="P-001" />);
    await screen.findByRole('list', { name: 'Voci della pratica' });
    await user.click(screen.getByRole('button', { name: 'Registra un tempo' }));
    await user.type(screen.getByLabelText(/Descrizione/), 'Studio');
    await user.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText('La durata è di almeno un minuto.')).toBeInTheDocument();
    expect(api.sent.some((c) => c.method === 'post')).toBe(false);
  });

  it('trashes an entry and restores from the trash', async () => {
    api = fakeWorkApi(routes({ 'GET /work/entries': (c) => ({ data: { entries: [entryTime], nextCursor: null }, status: c.params?.trashed === 'true' ? 200 : 200 }) }));
    const user = userEvent.setup();
    render(<WorkTempoSection practice="P-001" />);
    await user.click(await screen.findByRole('button', { name: /Cestina: Studio/ }));
    await waitFor(() => expect(api!.work()).toContain(`DELETE /work/entries/${entryTime.id}`));
    await user.click(screen.getByRole('button', { name: 'Mostra il cestino' }));
    await user.click(await screen.findByRole('button', { name: 'Ripristina' }));
    await waitFor(() => expect(api!.work()).toContain(`POST /work/entries/${entryTime.id}/restore`));
  });

  it('asks for the next page with the cursor', async () => {
    api = fakeWorkApi(routes({ 'GET /work/entries': (c) => (c.params?.cursor ? { data: { entries: [entryExpense], nextCursor: null } } : { data: { entries: [entryTime], nextCursor: 'c1' } }) }));
    const user = userEvent.setup();
    render(<WorkTempoSection practice="P-001" />);
    await user.click(await screen.findByRole('button', { name: 'Mostra altre voci' }));
    expect(await screen.findByText('Contributo unificato')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mostra altre voci' })).toBeNull();
  });
});

describe('Ore', () => {
  it('shows the days with their minutes and the total', async () => {
    api = fakeWorkApi(routes());
    render(<WorkOreView />);
    const list = await screen.findByRole('list', { name: 'Ore per giorno' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(hours.days.length);
    expect(within(list).getByText('1 h 30 min')).toBeInTheDocument();
    expect(screen.getByText('Totale del periodo:').parentElement).toHaveTextContent('1 h 30 min');
  });

  it('refuses more than 62 days without asking the server', async () => {
    api = fakeWorkApi(routes());
    render(<WorkOreView />);
    await screen.findByRole('list', { name: 'Ore per giorno' });
    const to = screen.getByLabelText('Al') as HTMLInputElement;
    const from = screen.getByLabelText('Dal') as HTMLInputElement;
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(from, { target: { value: '2027-01-01' } });
    fireEvent.change(to, { target: { value: '2027-06-01' } });
    expect(await screen.findByText(/al più di 62 giorni/)).toBeInTheDocument();
    expect(api.sent.filter((c) => c.url === '/work/views/hours').every((c) => c.params.from !== '2027-01-01' || c.params.to !== '2027-06-01')).toBe(true);
  });

  it('the client: an entry on an issued document is refused by name', async () => {
    api = fakeWorkApi(routes());
    await expect(workService.updateEntry(entryExpense.id, { description: 'x', version: 1 })).rejects.toMatchObject({ code: 'entry_billed', stale: false });
  });
});

describe('the duration of a time (W09)', () => {
  it('is written out before «Salva» and only whole numbers are taken', async () => {
    api = fakeWorkApi(routes());
    const user = userEvent.setup();
    render(<WorkTempoSection practice="P-001" />);
    await screen.findByRole('list', { name: 'Voci della pratica' });
    await user.click(screen.getByRole('button', { name: 'Registra un tempo' }));
    await user.type(screen.getByLabelText('Ore'), '1');
    await user.type(screen.getByLabelText('Minuti'), '50');
    expect(screen.getByText('Durata che verrà salvata: 1 h 50 min.')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Descrizione/), 'Studio');
    await user.clear(screen.getByLabelText('Ore'));
    await user.type(screen.getByLabelText('Ore'), '1.5'); // an ambiguous half hour: refused, not turned into 90 minutes
    fireEvent.submit(screen.getByRole('form', { name: 'Registra un tempo' })); // past the browser's own check
    expect(await screen.findByText(/numeri interi/)).toBeInTheDocument();
    expect(api.sent.some((c) => c.method === 'post')).toBe(false);
    await user.clear(screen.getByLabelText('Ore'));
    await user.clear(screen.getByLabelText('Minuti'));
    await user.type(screen.getByLabelText('Minuti'), '90');
    fireEvent.submit(screen.getByRole('form', { name: 'Registra un tempo' }));
    expect(await screen.findByText(/al massimo 59/)).toBeInTheDocument();
    expect(api.sent.some((c) => c.method === 'post')).toBe(false);
  });
});

describe('a failed «Mostra altre voci» (W37)', () => {
  it('turns the button into «Riprova a caricare altre voci»', async () => {
    api = fakeWorkApi(routes({ 'GET /work/entries': (c) => (c.params?.cursor ? { status: 500, data: {} } : { data: { entries: [entryTime], nextCursor: 'c1' } }) }));
    const user = userEvent.setup();
    render(<WorkTempoSection practice="P-001" />);
    await user.click(await screen.findByRole('button', { name: 'Mostra altre voci' }));
    expect(await screen.findByRole('button', { name: 'Riprova a caricare altre voci' })).toBeInTheDocument();
  });
});

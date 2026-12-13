import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
import { members, practiceActive, TODAY } from '../__fixtures__';
import { addebitiRoutes, feeDraft } from '../__fixtures__/addebiti';
import { hours, tempoRoutes } from '../__fixtures__/tempo';
import { workSectionOf } from '../workLabels';
import { WorkContabilitaSection, WorkContabilitaView } from './index';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());
const routes = (extra: FakeWorkRoutes = {}): FakeWorkRoutes => ({
  ...tempoRoutes,
  ...addebitiRoutes,
  'GET /work/members': { data: { members } },
  'GET /work/proceedings': { data: { proceedings: [] } },
  ...extra,
});
const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><WorkContabilitaView /></MemoryRouter>);

describe('the window «Contabilità» (T169)', () => {
  it('opens on «Riepilogo»: the figures once, then the months', async () => {
    api = fakeWorkApi(routes());
    at('/work/contabilita');
    expect(screen.getByRole('tab', { name: 'Riepilogo' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('group', { name: 'Totali della contabilità' })).toHaveTextContent('Da incassare');
    expect(screen.getByRole('table', { name: /mese per mese/ })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(5);
  });

  it('«Da fatturare» lists the practices and adds to the proforma in draft', async () => {
    api = fakeWorkApi(routes());
    at('/work/contabilita?scheda=da-fatturare');
    expect(await screen.findByText(/Totale da fatturare/)).toHaveTextContent('225,00');
    await userEvent.click(screen.getByRole('button', { name: `Aggiungi al proforma ${feeDraft.number} della pratica P-001` }));
    await waitFor(() => expect(api?.work()).toContain(`POST /work/fee-documents/${feeDraft.id}/take`));
    expect(api.work()).toContain(`GET /work/fee-documents/${feeDraft.id}`);
  });

  it('«Da fatturare» makes a proforma where the practice has none in draft', async () => {
    api = fakeWorkApi(routes({ 'GET /work/views/to-bill': { data: { practices: [{ practice: { code: 'P-001' }, minutes: 90, timeCents: 22500, expensesCents: 0, totalCents: 22500, unratedMinutes: 0, members: [], drafts: [] }], totalCents: 22500 } } }));
    at('/work/contabilita?scheda=da-fatturare');
    await userEvent.click(await screen.findByRole('button', { name: 'Prepara il proforma della pratica P-001' }));
    await waitFor(() => expect(api?.work()).toContain('POST /work/fee-documents'));
    expect(JSON.parse(api.sent.find((c) => c.method === 'post')!.data as string)).toEqual({ practice: 'P-001', kind: 'proforma', take: true });
  });

  it('«Voci»: a day of the chart narrows the entries to it, and pressed again gives the period back', async () => {
    api = fakeWorkApi(routes());
    at('/work/contabilita?scheda=voci');
    const days = await screen.findByRole('list', { name: 'Ore per giorno' });
    expect(within(days).getAllByRole('listitem')).toHaveLength(hours.days.length);
    expect(await screen.findByRole('list', { name: 'Voci' })).toHaveTextContent('Contributo unificato');
    const busy = within(days).getByRole('button', { name: /1 h 30 min/ });
    await userEvent.click(busy);
    expect(busy).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(api?.sent.some((c) => c.url === '/work/entries' && c.params.from === '2027-03-05' && c.params.to === '2027-03-05')).toBe(true));
    expect(screen.getByRole('heading', { name: /Voci del/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tutto il periodo' }));
    expect(screen.getByRole('heading', { name: 'Voci del periodo' })).toBeInTheDocument();
  });

  it('«Voci» refuses more than 62 days without asking the server', async () => {
    api = fakeWorkApi(routes());
    at('/work/contabilita?scheda=voci');
    await screen.findByRole('list', { name: 'Ore per giorno' });
    fireEvent.change(screen.getByLabelText('Dal'), { target: { value: '2027-01-01' } });
    fireEvent.change(screen.getByLabelText('Al'), { target: { value: '2027-06-01' } });
    expect(await screen.findByText(/al più di 62 giorni/)).toBeInTheDocument();
    expect(api.sent.filter((c) => c.url === '/work/views/hours').every((c) => c.params.from !== '2027-01-01' || c.params.to !== '2027-06-01')).toBe(true);
  });

  it('«Parcelle e incassi» lists the documents of the scope, filtered by state, and the collections', async () => {
    api = fakeWorkApi(routes());
    at('/work/contabilita?scheda=parcelle&di=mine');
    expect(await screen.findByRole('list', { name: 'Proforma e parcelle' })).toHaveTextContent(`Proforma ${feeDraft.number}`);
    expect(await screen.findByRole('list', { name: 'Incassi' })).toHaveTextContent('su Proforma');
    expect(api.sent.find((c) => c.url === '/work/fee-documents')?.params.scope).toBe('mine');
    await userEvent.selectOptions(screen.getByLabelText('Stato'), 'collected');
    await waitFor(() => expect(api?.sent.some((c) => c.url === '/work/fee-documents' && c.params.state === 'collected')).toBe(true));
  });
});

describe('the practice’s tab «Contabilità» (T169)', () => {
  const card = { today: TODAY, practice: practiceActive, proceedings: [], events: [], nextEvent: null, alarm: null, diary: [] };

  it('has the figures once, the hours and expenses, the documents and the collections', async () => {
    api = fakeWorkApi(routes());
    render(<MemoryRouter><WorkContabilitaSection card={card} /></MemoryRouter>);
    expect(await screen.findByRole('group', { name: 'Conti della pratica' })).toHaveTextContent('Da incassare');
    expect(screen.getAllByRole('group', { name: 'Conti della pratica' })).toHaveLength(1);
    expect(await screen.findByRole('heading', { name: 'Ore e spese' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Parcelle e incassi' })).toBeInTheDocument();
  });

  it('writes the practice’s rate where its accounts are (K5)', async () => {
    api = fakeWorkApi(routes({ 'PATCH /work/practices/P-001': { data: { ...practiceActive, hourlyRateCents: 20000, version: 4 } } }));
    render(<MemoryRouter><WorkContabilitaSection card={card} /></MemoryRouter>);
    expect(await screen.findByText(/Tariffa della pratica: 150,00/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cambia la tariffa' }));
    const field = screen.getByLabelText('Tariffa oraria della pratica, in euro');
    await userEvent.clear(field);
    await userEvent.type(field, '200');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api?.work()).toContain('PATCH /work/practices/P-001'));
    expect(JSON.parse(api.sent.find((c) => c.method === 'patch')!.data as string)).toEqual({ hourlyRateCents: 20000, version: practiceActive.version });
  });

  it('a rate that is not an amount is refused before the server', async () => {
    api = fakeWorkApi(routes());
    render(<MemoryRouter><WorkContabilitaSection card={card} /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Cambia la tariffa' }));
    const field = screen.getByLabelText('Tariffa oraria della pratica, in euro');
    await userEvent.clear(field);
    await userEvent.type(field, 'tanto');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText(/Scrivi un importo/)).toBeInTheDocument();
    expect(api.sent.some((c) => c.method === 'patch')).toBe(false);
  });

  it('the old tabs of a practice lead to it', () => {
    expect(workSectionOf('tempo')).toBe('contabilita');
    expect(workSectionOf('addebiti')).toBe('contabilita');
    expect(workSectionOf('contabilita')).toBe('contabilita');
    expect(workSectionOf('quadro')).toBe('quadro');
    expect(workSectionOf('nessuna')).toBeNull();
    expect(workSectionOf(null)).toBeNull();
  });
});

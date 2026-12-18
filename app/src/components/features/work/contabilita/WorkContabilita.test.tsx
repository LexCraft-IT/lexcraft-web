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
    expect(within(screen.getByRole('table', { name: /mese per mese/ })).getAllByRole('row')).toHaveLength(5);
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

describe('the window «Contabilità»: the cancelled documents (T199)', () => {
  it('the state filter offers «Annullati», and asks the server for them', async () => {
    api = fakeWorkApi(routes());
    at('/work/contabilita?scheda=parcelle');
    const filter = await screen.findByLabelText('Stato');
    expect(within(filter).getAllByRole('option').map((o) => o.textContent)).toEqual(['Tutti', 'Bozza', 'Emesso', 'Incassato in parte', 'Incassato', 'Fatturato', 'Annullati']);
    await userEvent.selectOptions(filter, 'cancelled');
    await waitFor(() => expect(api?.sent.some((c) => c.url === '/work/fee-documents' && c.params.state === 'cancelled')).toBe(true));
  });

  it('a document due by a day says it in its row', async () => {
    api = fakeWorkApi(routes({ 'GET /work/fee-documents': { data: { documents: [{ ...feeDraft, dueOn: '2027-04-15' }], nextCursor: null } } }));
    at('/work/contabilita?scheda=parcelle');
    expect(await screen.findByRole('list', { name: 'Proforma e parcelle' })).toHaveTextContent('entro il 15/04/2027');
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
    expect(await screen.findByRole('heading', { name: 'Preventivi' })).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Preventivi della pratica' })).toHaveTextContent('PP-001');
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

describe('a document\'s lines, advances and the firm\'s accounting (T169, core #927)', () => {
  it('the Riepilogo has each client\'s balance and the money in with no document', async () => {
    api = fakeWorkApi(routes());
    at('/work/contabilita');
    const table = await screen.findByRole('table', { name: 'Saldo dei clienti' });
    expect(table).toHaveTextContent('600,00');
    expect(screen.getByText(/Incassato senza documento/)).toHaveTextContent('50,00');
  });

  it('a draft shows its lines, the withholding is a switch on it, and the issue sends the figures shown', async () => {
    const { WorkFeeDocumentCard } = await import('../addebiti/WorkFeeDocumentCard');
    const { feeDraftDetail: detail } = await import('../__fixtures__/addebiti');
    const ready = { ...detail, recipient: { id: 's-1', name: 'Mario Rossi' }, reason: 'Compenso', missing: [] };
    api = fakeWorkApi(routes({ [`GET /work/fee-documents/${feeDraft.id}`]: { data: ready }, [`PATCH /work/fee-documents/${feeDraft.id}`]: { data: { ...ready, withholding: true, version: 2 } }, [`POST /work/fee-documents/${feeDraft.id}/issue`]: { data: { ...ready, status: 'issued' } } }));
    render(<MemoryRouter><ul><WorkFeeDocumentCard doc={ready} defaultOpen /></ul></MemoryRouter>);
    const lines = await screen.findByRole('table', { name: /Prospetto di/ });
    expect(lines).toHaveTextContent('Spese generali 15%');
    expect(lines).toHaveTextContent('CPA 4%');
    expect(lines).toHaveTextContent('Totale documento');
    expect(lines).toHaveTextContent('328,30');
    expect(screen.getByText(/la fattura elettronica la emette il tuo programma/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /trattiene la ritenuta/ }));
    await waitFor(() => expect(api?.work()).toContain(`PATCH /work/fee-documents/${feeDraft.id}`));
    expect(JSON.parse(api.sent.find((c) => c.method === 'patch')!.data as string)).toEqual({ withholding: true, version: ready.version });
    await userEvent.click(screen.getByRole('button', { name: 'Emetti' }));
    await userEvent.click(within(screen.getByRole('form', { name: /Emetti/ })).getByRole('button', { name: 'Emetti' }));
    await waitFor(() => expect(api?.work()).toContain(`POST /work/fee-documents/${feeDraft.id}/issue`));
    expect(JSON.parse(api.sent.find((c) => c.url?.endsWith('/issue'))!.data as string)).toMatchObject({ totalCents: 32830, netCents: 32830 });
  });

  it('«Registra un acconto» asks what the client pays and makes the advance\'s parcella', async () => {
    const { WorkAdvanceForm } = await import('../addebiti/WorkAdvanceForm');
    api = fakeWorkApi(routes());
    render(<MemoryRouter><WorkAdvanceForm practice="P-001" onClose={() => undefined} /></MemoryRouter>);
    await userEvent.type(screen.getByLabelText(/Quanto paga il cliente/), '500');
    await userEvent.click(screen.getByRole('checkbox', { name: /trattiene la ritenuta/ }));
    await userEvent.click(screen.getByRole('button', { name: /Prepara la parcella d’acconto/ }));
    await waitFor(() => expect(api?.work()).toContain('POST /work/fee-documents'));
    expect(JSON.parse(api.sent.find((c) => c.method === 'post')!.data as string)).toEqual({ practice: 'P-001', kind: 'invoice', advance: true, advanceNetCents: 50000, withholding: true, reason: 'Acconto' });
  });

  it('a fixed fee and an expense\'s kind are written from the practice\'s tab', async () => {
    const { WorkTempoSection } = await import('../tempo');
    api = fakeWorkApi(routes());
    render(<MemoryRouter><WorkTempoSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi un compenso' }));
    const form = screen.getByRole('form', { name: 'Aggiungi un compenso' });
    await userEvent.type(within(form).getByLabelText('Compenso (€)'), '800');
    await userEvent.type(within(form).getByLabelText(/Per che cosa/), 'Atto di citazione');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(api?.work()).toContain('POST /work/entries'));
    expect(JSON.parse(api.sent.find((c) => c.method === 'post')!.data as string)).toMatchObject({ kind: 'fee', amountCents: 80000, description: 'Atto di citazione' });
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi una spesa' }));
    const expense = screen.getByRole('form', { name: 'Aggiungi una spesa' });
    expect(within(expense).getByLabelText('Tipo di spesa')).toHaveValue('exempt');
  });

  it('the firm\'s accounting is set in «Studio»: the regime and the percentages', async () => {
    const { StudioAccounts } = await import('../studio/StudioAccounts');
    const { organisation } = await import('../__fixtures__');
    api = fakeWorkApi(routes({ 'PATCH /work/org': { data: { ...organisation, taxRegime: 'flat_rate', generalExpensesBp: 1000, version: 2 } } }));
    render(<MemoryRouter><StudioAccounts org={organisation} /></MemoryRouter>);
    await userEvent.selectOptions(screen.getByLabelText('Regime fiscale'), 'flat_rate');
    const general = screen.getByLabelText('Spese generali (%)');
    await userEvent.clear(general);
    await userEvent.type(general, '10');
    await userEvent.click(screen.getByRole('button', { name: 'Salva le impostazioni' }));
    await waitFor(() => expect(api?.work()).toContain('PATCH /work/org'));
    expect(JSON.parse(api.sent.find((c) => c.method === 'patch')!.data as string)).toEqual({ taxRegime: 'flat_rate', generalExpensesBp: 1000, version: organisation.version });
  });
});

describe('the breakdown in the flat-rate regime and with an advance deducted (review of #180)', () => {
  it('flat rate: no VAT line, no withholding switch, the l. 190/2014 note', async () => {
    const { WorkDocumentLines } = await import('../addebiti/WorkDocumentLines');
    const { feeDraft: base } = await import('../__fixtures__/addebiti');
    const flat = {
      ...base, regime: 'flat_rate' as const,
      lines: { ...base.lines, vatBaseCents: 0, vatCents: 0, cpaCents: 1035, stampCents: 200, totalCents: 27110, netCents: 27110 },
    };
    render(<WorkDocumentLines doc={flat} />);
    const table = screen.getByRole('table', { name: /Prospetto/ });
    expect(table).not.toHaveTextContent('IVA');
    expect(table).toHaveTextContent('Imposta di bollo');
    expect(screen.getByText(/art\. 1, co\. 58, l\. 190\/2014/)).toBeInTheDocument();
  });

  it('a deducted advance is a line of its own, named by its document, taken off the fee', async () => {
    const { WorkDocumentLines } = await import('../addebiti/WorkDocumentLines');
    const { feeDraft: base } = await import('../__fixtures__/addebiti');
    const deducting = {
      ...base,
      lines: { ...base.lines, grossFeeCents: 100000, advancesCents: 40000, feeCents: 60000 },
      deductions: [{ advance: { id: 'adv-1', number: 'P-001/03', kind: 'invoice' as const, state: 'collected' as const }, cents: 40000 }],
    };
    render(<WorkDocumentLines doc={deducting} />);
    const table = screen.getByRole('table', { name: /Prospetto/ });
    expect(table).toHaveTextContent('A dedurre: acconto Parcella P-001/03');
    expect(table).toHaveTextContent('− 400,00');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { registerUndoToastListener, type UndoToast } from '../../../../hooks/useUndoableAction';
import { WorkConflictError, workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { addebitiRoutes, collectionPart, collectionsPage, feeDocumentsPage, feeDraft, feeDraftDetail, feeIssued, feeIssuedDetail, practiceAccounts } from '../__fixtures__/addebiti';
import { WorkAddebitiSection, WorkCompensiView, WorkDaFatturareView } from './index';
import { eurosText, hoursText, money, parseEuros, todayIso } from './addebitiFormat';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('the amounts', () => {
  it('reads euros as cents, refusing what it would have to round', () => {
    expect(parseEuros('150')).toBe(15000);
    expect(parseEuros('1.250')).toBe(125000);
    expect(parseEuros('1.250.000')).toBe(125000000);
    expect(parseEuros('1.250,50')).toBe(125050);
    expect(parseEuros('12.50')).toBe(1250);
    expect(parseEuros('1.25.0')).toBeNull();
    expect(parseEuros('12,5')).toBe(1250);
    expect(parseEuros('0,005')).toBeNull();
    expect(parseEuros('')).toBeNull();
    expect(parseEuros('abc')).toBeNull();
    expect(eurosText(125000)).toBe('1250,00');
    expect(money(22500).replace(/\s/g, ' ')).toBe('225,00 €');
    expect(money(112500).replace(/\s/g, ' ')).toBe('1.125,00 €');
    expect(hoursText(90)).toBe('1 h 30');
  });
});

describe('today', () => {
  it('is Rome\'s day even where the gate has not answered (W22)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-03-10T23:30:00Z')); // 00:30 on the 11th in Rome
    try {
      expect(todayIso()).toBe('2027-03-11');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Addebiti e incassi, Da fatturare, Compensi', () => {
  it('the client: issuing a draft with something missing says what, and a reopen refused says why', async () => {
    api = fakeWorkApi(addebitiRoutes);
    const issue = workService.issueFeeDocument(feeDraft.id, { version: 1, issuedOn: '2027-03-10' });
    await expect(issue).rejects.toBeInstanceOf(WorkConflictError);
    await expect(issue).rejects.toMatchObject({ code: 'fee_document_incomplete', missing: ['recipient', 'reason'] });
    await expect(workService.reopenFeeDocument(feeIssued.id, 1)).rejects.toMatchObject({ code: 'fee_document_collected' });
  });

  it('the practice: accounts, the draft open with what it lacks, the issued one with its collection', async () => {
    api = fakeWorkApi(addebitiRoutes);
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    expect(await screen.findByRole('group', { name: 'Conti della pratica' })).toHaveTextContent('Da incassare');
    expect(await screen.findByText(/Per emetterlo manca: a chi si chiede/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Prendi le voci nel proforma in bozza' })).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Incassi della pratica' })).toHaveTextContent('su proforma P-001/1');
  });

  it('issuing a draft with something missing lists it by name and writes nothing', async () => {
    api = fakeWorkApi(addebitiRoutes);
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Emetti' }));
    const form = await screen.findByRole('form', { name: /Emetti/ });
    await userEvent.click(within(form).getByRole('button', { name: 'Emetti' }));
    const alert = await screen.findByText(/Per emettere manca ancora/);
    expect(alert.parentElement).toHaveTextContent('la causale');
    expect(alert.parentElement).toHaveTextContent('a chi si chiede');
    expect(api.work().filter((r) => r.startsWith('POST')).length).toBe(1);
  });

  it('«Registra un acconto» sends cents, on the practice', async () => {
    api = fakeWorkApi(addebitiRoutes);
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Registra un acconto' }));
    await userEvent.type(screen.getByLabelText('Importo in euro'), '250,50');
    await userEvent.click(screen.getByRole('button', { name: 'Registra' }));
    await waitFor(() => expect(api?.sent.some((c) => c.method === 'post' && c.url === '/work/collections')).toBe(true));
    const sent = api?.sent.find((c) => c.method === 'post' && c.url === '/work/collections');
    expect(JSON.parse(sent?.data as string)).toMatchObject({ practice: 'P-001', amountCents: 25050 });
  });

  it('an advance, which no document shows, is corrected and taken off in the practice’s list', async () => {
    const advance = { ...collectionPart, id: 'b01f2a3b-0000-4000-8000-000000000009', feeDocument: null, date: '2027-03-04', amountCents: 20000 };
    api = fakeWorkApi({
      ...addebitiRoutes,
      'GET /work/collections': { data: { collections: [advance, collectionPart], totalCents: 60000, nextCursor: null } },
      [`PATCH /work/collections/${advance.id}`]: { data: { ...advance, version: 2 } },
      [`DELETE /work/collections/${advance.id}`]: { data: { ...advance, version: 2 } },
    });
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    const list = await screen.findByRole('list', { name: 'Incassi della pratica' });
    // The one on a document is corrected on the document's card: the list only names it.
    expect(within(list).getAllByRole('button', { name: /^(Correggi|Togli)/ })).toHaveLength(2);
    await userEvent.click(within(list).getByRole('button', { name: /^Correggi/ }));
    const form = screen.getByRole('form', { name: 'Correggi l’incasso' });
    await userEvent.clear(within(form).getByLabelText('Importo in euro'));
    await userEvent.type(within(form).getByLabelText('Importo in euro'), '250');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(JSON.parse(api.sent.find((c) => c.method === 'patch')!.data as string)).toEqual({ amountCents: 25000, version: 1 });
    await userEvent.click(within(list).getByRole('button', { name: /^Togli/ }));
    const ask = await screen.findByRole('alertdialog');
    expect(ask).toHaveTextContent('sparisce dai conti della pratica');
    await userEvent.click(within(ask).getByRole('button', { name: 'Togli' }));
    await waitFor(() => expect(api?.work()).toContain(`DELETE /work/collections/${advance.id}`));
  });

  it('entries asked for a proforma never go into an invoice left in draft', async () => {
    const invoiceDraft = { id: 'a01f2a3b-0000-4000-8000-000000000007', number: 'P-001/3', kind: 'invoice', state: 'draft' } as const;
    api = fakeWorkApi({ ...addebitiRoutes, 'GET /work/practices/P-001/accounts': { data: { ...practiceAccounts, drafts: [invoiceDraft] } } });
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Prendi le voci nella parcella in bozza' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Prepara il proforma dalle voci' }));
    await waitFor(() => expect(api?.work()).toContain('POST /work/fee-documents'));
    expect(JSON.parse(api.sent.find((c) => c.method === 'post')!.data as string)).toEqual({ practice: 'P-001', kind: 'proforma', take: true });
    expect(api.work().some((r) => r.endsWith('/take'))).toBe(false);
  });

  it('Da fatturare lists the practices with the total', async () => {
    api = fakeWorkApi(addebitiRoutes);
    render(<MemoryRouter><WorkDaFatturareView /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Da fatturare' })).toBeInTheDocument();
    expect(await screen.findByText(/Totale da fatturare/)).toHaveTextContent('225,00');
    expect(screen.getByRole('list', { name: 'Pratiche con voci da fatturare' })).toHaveTextContent('1 h 30');
  });

  it('Compensi gives the totals and a row a month', async () => {
    api = fakeWorkApi(addebitiRoutes);
    render(<MemoryRouter><WorkCompensiView /></MemoryRouter>);
    expect(await screen.findByRole('table', { name: /mese per mese/ })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(5);
    expect(screen.getByRole('group', { name: 'Totali dei compensi' })).toHaveTextContent('Incassato');
  });

  it('«Togli» an incasso asks first, says amount and day, and offers an undo that works with the row gone', async () => {
    const col = collectionPart;
    api = fakeWorkApi({
      ...addebitiRoutes,
      [`DELETE /work/collections/${col.id}`]: { data: { ...col, version: 2 } },
      [`POST /work/collections/${col.id}/restore`]: { data: col },
    });
    let toast: UndoToast | null = null;
    const stop = registerUndoToastListener((t) => { toast = t; });
    const view = render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /P-001\/1/ }));
    await userEvent.click(await screen.findByRole('button', { name: /^Togli/ }));
    const ask = await screen.findByRole('alertdialog');
    expect(ask).toHaveTextContent(/400,00/);
    expect(ask).toHaveTextContent('01/03/2027');
    expect(api.work().some((r) => r.startsWith('DELETE'))).toBe(false);
    await waitFor(() => expect(within(ask).getByRole('button', { name: 'Annulla' })).toHaveFocus());
    await userEvent.click(within(ask).getByRole('button', { name: 'Togli' }));
    await waitFor(() => expect(api?.sent.some((c) => c.method === 'delete')).toBe(true));
    await waitFor(() => expect(toast).not.toBeNull());
    expect(toast!.message).toBe('Incasso tolto');
    view.unmount(); // the row is gone from the page: the undo must not depend on it
    await toast!.onUndo();
    const restore = api.sent.find((c) => c.method === 'post' && c.url === `/work/collections/${col.id}/restore`);
    expect(JSON.parse(restore!.data as string)).toEqual({ version: 2 });
    stop();
  });
});

describe('«Mostra altri» (W08)', () => {
  it('reads the next page of documents and of collections and adds it to the list', async () => {
    const olderDoc = { ...feeIssued, id: 'a01f2a3b-0000-4000-8000-000000000009', number: 'P-001/0' };
    const olderCollection = { ...collectionPart, id: 'b01f2a3b-0000-4000-8000-000000000009', date: '2027-01-05', note: 'Il più vecchio' };
    api = fakeWorkApi({
      ...addebitiRoutes,
      'GET /work/fee-documents': (c) => ({ data: c.params?.cursor ? { documents: [olderDoc], nextCursor: null } : { ...feeDocumentsPage, nextCursor: 'c2' } }),
      'GET /work/collections': (c) => ({ data: c.params?.cursor ? { collections: [olderCollection], totalCents: 50000, nextCursor: null } : { ...collectionsPage, nextCursor: 'c2' } }),
    });
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Mostra altri documenti' }));
    expect(await screen.findByRole('button', { name: /P-001\/0/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mostra altri documenti' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Mostra altri incassi' }));
    expect(await screen.findByText('Il più vecchio')).toBeInTheDocument();
    expect(api.sent.filter((c) => c.params?.cursor === 'c2')).toHaveLength(2);
  });
});

describe('the trash of documents (W31)', () => {
  it('says it is reading, says when it cannot, and reads again on «Riprova»', async () => {
    let attempts = 0;
    api = fakeWorkApi({
      ...addebitiRoutes,
      'GET /work/fee-documents': (c) => {
        if (c.params?.trashed !== 'true') return { data: feeDocumentsPage };
        attempts += 1;
        return attempts === 1 ? { status: 500, data: {} } : { data: { documents: [], nextCursor: null } };
      },
    });
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Mostra il cestino' }));
    expect(await screen.findByText('Non riesco a leggere il cestino.')).toBeInTheDocument();
    const retry = screen.getAllByRole('button', { name: 'Riprova' }).at(-1)!;
    await userEvent.click(retry);
    expect(await screen.findByText('Il cestino è vuoto.')).toBeInTheDocument();
  });
});

describe('a collection over the outstanding amount (W10)', () => {
  it('warns with the excess, asks to confirm, then writes it; the card shows the excess', async () => {
    const over = { ...feeIssuedDetail, collectedCents: 120000, outstandingCents: 0 };
    api = fakeWorkApi({ ...addebitiRoutes, [`GET /work/fee-documents/${feeIssued.id}`]: { data: over } });
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /P-001\/1/ }));
    expect(await screen.findByText('Incassato in più')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Registra l’incasso' }));
    const form = await screen.findByRole('form', { name: 'Registra l’incasso' });
    const amount = within(form).getByLabelText('Importo in euro');
    await userEvent.clear(amount);
    await userEvent.type(amount, '700,00'); // the outstanding is 0 on this fixture: 700 is all excess
    await userEvent.click(within(form).getByRole('button', { name: 'Registra' }));
    expect(await within(form).findByText(/supera il residuo di 700,00/)).toBeInTheDocument();
    expect(api.sent.some((c) => c.method === 'post' && c.url === '/work/collections')).toBe(false);
    await userEvent.click(within(form).getByRole('button', { name: 'Registra comunque' }));
    await waitFor(() => expect(api?.sent.some((c) => c.method === 'post' && c.url === '/work/collections')).toBe(true));
  });
});

describe('editing a document (W21)', () => {
  const patches = () => (api?.sent ?? []).filter((c) => c.method === 'patch');
  it('keeps the invoice number and its day together', async () => {
    api = fakeWorkApi({ ...addebitiRoutes, [`GET /work/fee-documents/${feeDraft.id}`]: { data: { ...feeDraftDetail, kind: 'invoice', invoiceNumber: 'F-12', invoicedOn: null } } });
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }));
    const form = await screen.findByRole('form', { name: /Modifica/ });
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    expect(await within(form).findByText(/vanno insieme/)).toBeInTheDocument();
    expect(patches()).toHaveLength(0);
  });

  it('says it will drop an amount written by the lawyer before «segue le voci» does', async () => {
    api = fakeWorkApi({ ...addebitiRoutes, [`GET /work/fee-documents/${feeDraft.id}`]: { data: { ...feeDraftDetail, amountSet: true, amountCents: 150000 } } });
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica' }));
    const form = await screen.findByRole('form', { name: /Modifica/ });
    await userEvent.click(within(form).getByRole('checkbox', { name: /segue le voci/ }));
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    expect(await within(form).findByText(/viene scartato/)).toBeInTheDocument();
    expect(patches()).toHaveLength(0);
    await userEvent.click(within(form).getByRole('button', { name: 'Scarta l’importo e salva' }));
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(JSON.parse(patches()[0].data as string)).toMatchObject({ amountCents: null });
  });
});

describe('voci and amount that differ (W38)', () => {
  it('is a warning to read, not a muted aside', async () => {
    api = fakeWorkApi(addebitiRoutes);
    render(<MemoryRouter><WorkAddebitiSection practice="P-001" /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /P-001\/1/ }));
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent(/Attenzione: le voci valgono 45,00/);
    expect(note).toHaveTextContent(/1\.000,00/);
    expect(note.className).not.toContain('text-xs');
  });
});

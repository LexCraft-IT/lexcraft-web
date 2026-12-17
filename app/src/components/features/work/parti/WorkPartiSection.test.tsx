import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { conflict, partiesWithConflict, rubricaRoutes, subjectPage2 } from '../__fixtures__/rubrica';
import * as fx from '../__fixtures__';
import { partyClient, partyCounterparty, subjectCard, subjectList } from '../__fixtures__';
import { resetWork } from '../workStore';
import { WorkPartiSection } from './WorkPartiSection';

let api: ReturnType<typeof fakeWorkApi> | null = null;
beforeEach(() => resetWork());
afterEach(() => api?.restore());
const renderSection = () => render(<MemoryRouter><WorkPartiSection practice="P-001" /></MemoryRouter>);
const body = (method: string, url: string) => JSON.parse(api!.sent.find((c) => c.method === method.toLowerCase() && c.url === url)?.data as string);
const PARTIES = '/work/practices/P-001/parties';
/** A row's «⋯», then one of its actions. */
const act = async (party: RegExp, action: string) => {
  await userEvent.click(await screen.findByRole('button', { name: party }));
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
};

describe('Parti', () => {
  it('lists the parties in order, with role and side in words', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderSection();
    const list = await screen.findByRole('list', { name: 'Parti della pratica' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Società Alfa Esempio S.r.l.');
    expect(rows[0]).toHaveTextContent('Cliente · Dalla nostra parte');
    expect(rows[1]).toHaveTextContent('Controparte · Dalla parte avversa');
  });

  it('warns about a conflict without blocking, and names the party it is about', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderSection();
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent("Da controllare: compare anche dall'altra parte");
    expect(note).toHaveTextContent('Società Alfa Esempio S.r.l.');
    expect(note).toHaveTextContent('come «controparte (dalla parte avversa)»');
    expect(screen.getByRole('button', { name: 'Aggiungi una parte' })).toBeEnabled();
  });

  it('names each of two parties with the same role and side', async () => {
    const second = { ...partyClient, id: '7a1b2c3d-0000-4000-8000-000000000009', position: 3, subject: subjectPage2.items[0] };
    const conflicts = [conflict, { ...conflict, subjectId: second.subject.id }];
    api = fakeWorkApi({ ...rubricaRoutes, [`GET ${PARTIES}`]: { data: { items: [partyClient, partyCounterparty, second], conflicts } } });
    renderSection();
    const [first, other] = within(await screen.findByRole('note')).getAllByRole('listitem');
    expect(first).toHaveTextContent(partyClient.subject.name);
    expect(other).toHaveTextContent(second.subject.name);
  });

  it('is empty without parties', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, 'GET /work/practices/P-001/parties': { data: { items: [], conflicts: [] } } });
    renderSection();
    expect(await screen.findByText(/Nessuna parte/)).toBeInTheDocument();
  });

  it('adds a party found in the address book, with its role', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, 'GET /work/practices/P-001/parties': { data: { items: [], conflicts: [] } } });
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi una parte' }));
    await userEvent.type(screen.getByLabelText('Nome del soggetto'), 'beta');
    await userEvent.click(await screen.findByRole('button', { name: /Beta Fittizia/ }));
    await userEvent.selectOptions(screen.getByLabelText('Ruolo'), 'counterparty');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    await waitFor(() => expect(body('POST', PARTIES)).toEqual({ subjectId: subjectList.items[1].id, role: 'counterparty' }));
  });

  it('makes a new subject when the name is in no row', async () => {
    api = fakeWorkApi({
      ...rubricaRoutes,
      'GET /work/subjects': { data: { items: [], nextCursor: null } },
      'GET /work/practices/P-001/parties': { data: { items: [], conflicts: [] } },
    });
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi una parte' }));
    await userEvent.type(screen.getByLabelText('Nome del soggetto'), 'Omega Nuova S.r.l.');
    await userEvent.selectOptions(screen.getByLabelText('Lato'), 'ours');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    await waitFor(() => expect(body('POST', '/work/subjects')).toEqual({ kind: 'organisation', name: 'Omega Nuova S.r.l.' }));
    expect(body('POST', PARTIES)).toEqual({ subjectId: subjectCard.id, role: 'client', side: 'ours' });
  });

  it('says in the server\'s words that the party exists', async () => {
    const detail = 'Questo soggetto ha già questo ruolo qui.';
    api = fakeWorkApi({ ...rubricaRoutes, [`POST ${PARTIES}`]: { status: 409, data: { detail, error: 'party_exists' } } });
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi una parte' }));
    await userEvent.type(screen.getByLabelText('Nome del soggetto'), 'alfa');
    await userEvent.click(within(await screen.findByRole('list', { name: 'Soggetti già in rubrica' })).getAllByRole('button')[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    expect(await screen.findByText(detail)).toBeInTheDocument();
  });

  it('writes the whole order when a party moves', async () => {
    api = fakeWorkApi(rubricaRoutes);
    renderSection();
    await act(/^Azioni su Società Alfa/, 'Sposta giù');
    await waitFor(() => expect(body('PUT', `${PARTIES}/order`)).toEqual({ ids: [partyCounterparty.id, partyClient.id] }));
  });

  it('changes the role with the version, and the side that was the old role’s own follows the new one', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, [`PATCH /work/parties/${partyCounterparty.id}`]: { data: partyCounterparty } });
    renderSection();
    await act(/^Azioni su Beta Fittizia/, 'Modifica');
    await userEvent.selectOptions(screen.getByLabelText('Ruolo'), 'third_party');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', `/work/parties/${partyCounterparty.id}`)).toEqual({ role: 'third_party', side: 'neutral', version: 1 }));
  });

  it('offers «Curatore» among the roles, neutral by default', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, [`PATCH /work/parties/${partyCounterparty.id}`]: { data: partyCounterparty } });
    renderSection();
    await act(/^Azioni su Beta Fittizia/, 'Modifica');
    const role = screen.getByLabelText('Ruolo');
    expect(within(role).getByRole('option', { name: 'Curatore' })).toBeInTheDocument();
    await userEvent.selectOptions(role, 'trustee');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', `/work/parties/${partyCounterparty.id}`)).toEqual({ role: 'trustee', side: 'neutral', version: 1 }));
  });

  it('takes a party off the practice after asking', async () => {
    api = fakeWorkApi({ ...rubricaRoutes, [`DELETE /work/parties/${partyClient.id}`]: { data: {} } });
    renderSection();
    await act(/^Azioni su Società Alfa/, 'Togli dalla pratica');
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Togli' }));
    await waitFor(() => expect(api!.sent.find((c) => c.method === 'delete')?.params).toEqual({ version: 1 }));
  });

  it('puts a party in a proceeding of the practice when one is chosen', async () => {
    const proceeding = { ...fx.proceedingCivil, code: 'P-001-A', type: 'Cognizione', court: 'Tribunale di Esempiopoli', docketNumber: null };
    api = fakeWorkApi({ ...rubricaRoutes, 'GET /work/proceedings': { data: { proceedings: [proceeding] } }, 'GET /work/practices/P-001/parties': { data: { items: [], conflicts: [] } } });
    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi una parte' }));
    await userEvent.type(screen.getByLabelText('Nome del soggetto'), 'alfa');
    await userEvent.click(within(await screen.findByRole('list', { name: 'Soggetti già in rubrica' })).getAllByRole('button')[0]);
    await userEvent.selectOptions(await screen.findByLabelText('Procedimento (facoltativo)'), 'P-001-A');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    await waitFor(() => expect(body('POST', PARTIES)).toMatchObject({ role: 'client', proceeding: 'P-001-A' }));
    expect(api.sent.find((c) => c.url === '/work/proceedings')?.params.practice).toBe('P-001');
  });

  it('keeps the fixture honest', () => {
    expect(partiesWithConflict.conflicts).toHaveLength(1);
  });
});

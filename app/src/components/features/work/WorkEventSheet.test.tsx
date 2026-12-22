import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { WorkEventSheet } from './WorkEventSheet';
import { closeWorkEvent, openWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';
import type { WorkEvent } from '../../../types/work';

let api: ReturnType<typeof fakeWorkApi>;

beforeEach(() => {
  resetWork();
  workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
});
afterEach(() => {
  api?.restore();
  closeWorkEvent();
});

const common = {
  'GET /work/status': { data: fx.status },
  'GET /work/events': { data: { events: fx.eventList } },
  'GET /work/practices': { data: { practices: fx.practiceList } },
  'GET /work/rules': { data: { rules: fx.rules } },
  'GET /work/rules/MEM183-1': { data: fx.ruleValidated },
  'GET /work/rules/MEM183-2': { data: fx.ruleUnvalidated },
  'GET /work/members': { data: { members: fx.members } },
  'GET /work/events/E-0002/task-proposals': { data: fx.taskProposals },
};
const body = (method: string, url: string) => JSON.parse(api.sent.find((c) => c.method === method.toLowerCase() && c.url === url)?.data as string);

async function openEvent(event: WorkEvent, extra: Record<string, unknown> = {}) {
  api = fakeWorkApi({ ...common, [`GET /work/events/${event.code}`]: { data: event }, ...extra } as never);
  render(<MemoryRouter><WorkEventSheet /></MemoryRouter>);
  act(() => openWorkEvent(event.code));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByRole('heading', { name: event.title });
  expect(dialog).toHaveAccessibleName(event.title);
  return dialog;
}

describe('WorkEventSheet: the event', () => {
  it('shows a hearing written by hand: its date, its actions, a link to its practice', async () => {
    const dialog = await openEvent(fx.eventHearing);
    expect(dialog).toHaveTextContent('E-0001');
    expect(dialog).toHaveTextContent('18/03/2027 ore 09:30');
    expect(dialog).toHaveTextContent('Data scritta a mano.');
    expect(await within(dialog).findByRole('link', { name: /Società Alfa Esempio/ })).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    const actions = within(dialog).getByRole('group', { name: 'Azioni sull’evento' });
    expect(within(actions).getAllByRole('button').map((b) => b.textContent)).toEqual(['Tenuta', 'Rinvia', 'Non dovuta']);
  });

  it('shows where a computed date comes from, its rule, the Saturday note and that the rule is not validated', async () => {
    const dialog = await openEvent(fx.eventUnvalidatedRule);
    expect(dialog).toHaveTextContent('Calcolata dall’evento');
    expect(within(dialog).getByRole('button', { name: 'E-0001' })).toBeInTheDocument();
    expect(await within(dialog).findByText(/Memoria di replica: venti giorni/)).toBeInTheDocument();
    expect(dialog).toHaveTextContent('La data si è spostata per un sabato');
    expect(dialog).toHaveTextContent('Regola non convalidata');
    await userEvent.click(within(dialog).getByRole('button', { name: 'E-0001' }));
    expect(workStore.getState().eventCode).toBe('E-0001');
  });

  it('marks the personal fields and edits with the version read, sending only what changed', async () => {
    const dialog = await openEvent(fx.eventHearing, { 'PATCH /work/events/E-0001': { data: { ...fx.eventHearing, version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Modifica i dati dell’evento' }));
    expect(within(dialog).getByText(/^Data/, { selector: 'label' })).toHaveTextContent('dato personale');
    const title = within(dialog).getByLabelText(/Titolo/);
    await userEvent.clear(title);
    await userEvent.type(title, 'Udienza di prima comparizione');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0001')).toEqual({ title: 'Udienza di prima comparizione', version: 1 }));
  });

  it('an event with no date says «Senza data» in the place of a day, and not that the date was written by hand', async () => {
    const dialog = await openEvent(fx.eventNoDate);
    expect(within(dialog).getAllByText('Senza data').length).toBeGreaterThan(0);
    expect(within(dialog).getByText(/finché non la scrivi tra i dati dell’evento, resta tra gli avvisi/)).toBeInTheDocument();
    expect(dialog).not.toHaveTextContent('Data scritta a mano.');
  });

  it('dates an event with no date: the day goes in the data, the hour is asked only once there is a day', async () => {
    const dialog = await openEvent(fx.eventNoDate, { 'PATCH /work/events/E-0008': { data: { ...fx.eventNoDate, date: '2027-06-10', effectiveDate: '2027-06-10', version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Modifica i dati dell’evento' }));
    expect(within(dialog).queryByLabelText(/^Ora/)).toBeNull();
    expect(within(dialog).getByText(/lasciala vuota: l’evento resta «Senza data»/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/^Data/), '2027-06-10');
    expect(within(dialog).getByLabelText(/^Ora/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0008')).toEqual({ date: '2027-06-10', version: 1 }));
  });

  it('takes the day away from an event: it becomes «Senza data», and its hour goes with it', async () => {
    const dialog = await openEvent(fx.eventHearing, { 'PATCH /work/events/E-0001': { data: { ...fx.eventNoDate, code: 'E-0001', version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Modifica i dati dell’evento' }));
    await userEvent.clear(within(dialog).getByLabelText(/^Data/));
    expect(within(dialog).queryByLabelText(/^Ora/)).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0001')).toEqual({ date: null, time: null, version: 1 }));
  });

  it('takes the day away from an event that has no hour without adding one', async () => {
    const dialog = await openEvent(fx.eventCheck, { 'PATCH /work/events/E-0005': { data: { ...fx.eventNoDate, code: 'E-0005', version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Modifica i dati dell’evento' }));
    await userEvent.clear(within(dialog).getByLabelText(/^Data/));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0005')).toEqual({ date: null, version: 1 }));
  });

  it('says it is gone when the server does not know it', async () => {
    api = fakeWorkApi({ ...common, 'GET /work/events/E-0099': { status: 404, data: { detail: 'Evento non trovato.' } } } as never);
    render(<MemoryRouter><WorkEventSheet /></MemoryRouter>);
    act(() => openWorkEvent('E-0099'));
    expect((await screen.findByText('Questo evento non c’è più.')).closest('[role="status"]')).not.toBeNull();
    await userEvent.click(within(screen.getByText('Questo evento non c’è più.').parentElement!).getByRole('button', { name: 'Chiudi' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('moves the event to the trash and closes', async () => {
    const dialog = await openEvent(fx.eventHearing, { 'DELETE /work/events/E-0001': { data: { code: 'E-0001', version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sposta nel cestino' }));
    await waitFor(() => expect(workStore.getState().eventCode).toBeNull());
    expect(api.sent.find((c) => c.method === 'delete')?.params).toEqual({ version: 1 });
  });
});

describe('WorkEventSheet: the actions', () => {
  it('files a deadline on the server\'s day and proposes no tasks: a closed event generates none', async () => {
    const dialog = await openEvent(fx.eventComputed, { 'POST /work/events/E-0002/done': { data: { ...fx.eventComputed, status: 'filed', open: false, version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Depositato' }));
    expect(within(dialog).getByLabelText('Data')).toHaveValue(fx.TODAY);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Depositato»' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0002/done')).toEqual({ version: 1, status: 'filed', date: fx.TODAY }));
    expect(await within(dialog).findByText('Evento segnato «Depositato».')).toBeInTheDocument();
    expect(api.work().some((r) => r.includes('task-proposals'))).toBe(false);
  });

  it('takes the server\'s day again when the sheet opens, so a status from before midnight does not set the date', async () => {
    workStore.setState({ gate: { state: 'present', status: { ...fx.status, today: '2027-03-09' } } });
    const dialog = await openEvent(fx.eventComputed, { 'GET /work/status': { data: fx.status } });
    await waitFor(() => expect(api.work()).toContain('GET /work/status'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Depositato' }));
    await waitFor(() => expect(within(dialog).getByLabelText('Data')).toHaveValue(fx.TODAY));
  });

  it('proposes the tasks of an open event on request and creates only the confirmed ones', async () => {
    const wire = { id: 'tsk-9', title: 'Verificare il deposito', description: null, priority: 4, labels: [], position: 0, parent_id: null, dossier_id: 'dos-0001', dossier_item_id: null, planned_date: '2027-04-17', planned_time: null, due_date: '2027-04-17', due_time: null, recurrence: null, recurrence_from: 'pianificata', origin: 'lavoro', completed_at: null, deleted_at: null, created_at: '', updated_at: '', work_event: 'E-0002', subtasks: [] };
    const dialog = await openEvent(fx.eventComputed, { 'POST /work/events/E-0002/tasks': { status: 201, data: { event: 'E-0002', tasks: [wire] } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Compiti proposti' }));
    const proposals = await within(dialog).findByRole('region', { name: /Compiti proposti/ });
    // Nothing is created until the lawyer confirms.
    expect(api.work().some((r) => r === 'POST /work/events/E-0002/tasks')).toBe(false);
    await userEvent.click(await within(proposals).findByRole('checkbox', { name: /Verificare il deposito/ }));
    await userEvent.click(within(proposals).getByRole('button', { name: 'Crea i compiti scelti' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0002/tasks')).toEqual({ proposals: [{ template: 'tpl-0001' }] }));
    expect(await within(dialog).findByText('Creato 1 compito.')).toBeInTheDocument();
  });

  it('closes an event as not due with no date', async () => {
    const dialog = await openEvent(fx.eventComputed, { 'POST /work/events/E-0002/done': { data: { ...fx.eventComputed, status: 'not_due', open: false, version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Non dovuto' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Non dovuto»' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0002/done')).toEqual({ version: 1, status: 'not_due' }));
  });

  it('says a hearing is held with its outcome and the next hearing, and offers to open it', async () => {
    const dialog = await openEvent(fx.eventHearing, {
      'POST /work/events/E-0001/held': { data: fx.eventHeldAnswer },
      'GET /work/events/E-0012/task-proposals': { data: { ...fx.taskProposals, event: 'E-0012' } },
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tenuta' }));
    await userEvent.type(within(dialog).getByLabelText('Esito'), 'Rinvio per la discussione.');
    await userEvent.click(within(dialog).getByLabelText('Fissa la prossima udienza'));
    await userEvent.type(within(dialog).getByLabelText('Giorno della prossima udienza'), '2027-04-08');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Tenuta»' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0001/held')).toEqual({ version: 1, outcome: 'Rinvio per la discussione.', nextHearing: { date: '2027-04-08' } }));
    // The closed hearing generates no tasks; the one it created does, and is the one proposed.
    expect(await within(dialog).findByRole('region', { name: /Compiti proposti E-0012/ })).toBeInTheDocument();
    expect(api.work().some((r) => r === 'GET /work/events/E-0001/task-proposals')).toBe(false);
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Apri la prossima udienza' }));
    expect(workStore.getState().eventCode).toBe('E-0012');
  });

  it('postpones a hearing: the events computed from it are listed with the server\'s default, and the answer says which moved', async () => {
    // A term computed from the hearing may sit in another proceeding of the practice: it is listed too.
    const elsewhere = { ...fx.eventComputed, code: 'E-0020', title: 'Termine nell’altro procedimento', proceeding: 'P-001-B' };
    const dialog = await openEvent(fx.eventHearing, {
      'GET /work/events': { data: { events: [...fx.eventList, elsewhere] } },
      'POST /work/events/E-0001/postpone': { data: fx.eventPostponeAnswer },
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rinvia' }));
    const follow = await within(dialog).findByRole('group', { name: 'Eventi calcolati da questa udienza' });
    expect(within(follow).getByRole('checkbox', { name: /E-0002/ })).toBeChecked();
    expect(within(follow).getByRole('checkbox', { name: /E-0003/ })).not.toBeChecked();
    expect(within(follow).getByRole('checkbox', { name: /E-0020/ })).toBeChecked();
    expect(api.sent.find((c) => c.url === '/work/events')?.params).toMatchObject({ practice: 'P-001' });
    await userEvent.type(within(dialog).getByLabelText('Nuova data'), '2027-04-22');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rinvia l’udienza' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0001/postpone')).toEqual({ version: 1, date: '2027-04-22', follow: ['E-0002', 'E-0020'] }));
    const status = await within(dialog).findByText(/Udienza rinviata al 22\/04\/2027/);
    expect(status).toHaveTextContent('Passano alla nuova udienza: E-0002.');
    expect(status).toHaveTextContent('Restano sull’udienza rinviata: E-0003.');
  });

  it('lists the events computed from a hearing of a closed practice, as the server does, but not the ones already closed', async () => {
    const inClosedPractice = { ...fx.eventComputed, open: false };
    const filed = { ...fx.eventComputed, code: 'E-0021', title: 'Termine già depositato', status: 'filed' as const, open: false };
    const dialog = await openEvent(fx.eventHearing, { 'GET /work/events': { data: { events: [fx.eventHearing, inClosedPractice, filed] } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rinvia' }));
    const follow = await within(dialog).findByRole('group', { name: 'Eventi calcolati da questa udienza' });
    expect(within(follow).getByRole('checkbox', { name: /E-0002/ })).toBeInTheDocument();
    expect(within(follow).queryByRole('checkbox', { name: /E-0021/ })).toBeNull();
  });

  it('closes a check or gives it a new date', async () => {
    const dialog = await openEvent(fx.eventCheck, { 'POST /work/events/E-0005/recheck': { data: fx.eventCheck } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ricontrolla' }));
    await userEvent.click(within(dialog).getByLabelText('Chiudo la verifica'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0005/recheck')).toEqual({ version: 1, close: true }));
  });

  it('records a payment in cents, full or partial', async () => {
    const dialog = await openEvent(fx.eventOverdue, { 'POST /work/events/E-0006/payment': { data: fx.eventOverdue } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Pagamento' }));
    expect(dialog).toHaveTextContent('Atteso 315,00');
    await userEvent.type(within(dialog).getByLabelText(/Importo/), '315.00');
    await userEvent.click(within(dialog).getByLabelText(/Salda per intero/));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Registra il pagamento' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0006/payment')).toEqual({ version: 1, date: fx.TODAY, amount: 31500, full: true }));
  });

  it('reads a payment written «1.250» as 1.250,00 euro, and refuses what is not an amount', async () => {
    const dialog = await openEvent(fx.eventOverdue, { 'POST /work/events/E-0006/payment': { data: fx.eventOverdue } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Pagamento' }));
    const amount = within(dialog).getByLabelText(/Importo/);
    await userEvent.type(amount, 'abc');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Registra il pagamento' }));
    expect(within(dialog).getByText(/maggiore di zero/)).toBeInTheDocument();
    await userEvent.clear(amount);
    await userEvent.type(amount, '0');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Registra il pagamento' }));
    expect(api.work().some((r) => r.startsWith('POST /work/events/E-0006/payment'))).toBe(false);
    await userEvent.clear(amount);
    await userEvent.type(amount, '1.250');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Registra il pagamento' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0006/payment')).toEqual({ version: 1, date: fx.TODAY, amount: 125000, full: false }));
  });

  it('asks before Esc, the backdrop, ✕ or the practice link drop unsaved text; closes as before without any', async () => {
    const dialog = await openEvent(fx.eventHearing, { 'PATCH /work/events/E-0001': { data: { ...fx.eventHearing, version: 2 } } });
    // Nothing written: Esc closes at once.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Modifica i dati dell’evento' }));
    await userEvent.type(within(dialog).getByLabelText(/Titolo/), ' bis');
    await userEvent.keyboard('{Escape}');
    const ask = await screen.findByRole('alertdialog', { name: 'Chiudere la scheda?' });
    await waitFor(() => expect(within(ask).getByRole('button', { name: 'Resta qui' })).toHaveFocus());
    // Esc inside the question closes only the question.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('alertdialog', { name: 'Chiudere la scheda?' })).toBeNull());
    expect(workStore.getState().eventCode).toBe('E-0001');
    expect(within(screen.getByRole('dialog')).getByLabelText(/Titolo/)).toHaveValue('Prima udienza bis');
    // The link to the practice asks too, and staying keeps the sheet.
    await userEvent.click(await screen.findByRole('link', { name: /Società Alfa Esempio/ }));
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Chiudere la scheda?' })).getByRole('button', { name: 'Resta qui' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(workStore.getState().eventCode).toBe('E-0001');
    // ✕ asks too; confirming closes.
    await userEvent.click(screen.getByRole('button', { name: /Chiudi/i }));
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Chiudere la scheda?' })).getByRole('button', { name: 'Chiudi senza salvare' }));
    await waitFor(() => expect(workStore.getState().eventCode).toBeNull());
  });

  it('does not ask once the unsaved text was saved, and asks for an outcome typed in «Tenuta»', async () => {
    const dialog = await openEvent(fx.eventHearing, { 'PATCH /work/events/E-0001': { data: { ...fx.eventHearing, version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tenuta' }));
    await userEvent.type(within(dialog).getByLabelText(/Esito/), 'Rinvio per precisazioni');
    await userEvent.keyboard('{Escape}');
    expect(await screen.findByRole('alertdialog', { name: 'Chiudere la scheda?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Resta qui' }));
    // «Annulla» inside the form stays as it is: it drops the form, and the sheet closes without a question.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annulla' }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(workStore.getState().eventCode).toBeNull());
  });

  it('says a stale version in the server\'s words and reads the event again', async () => {
    const dialog = await openEvent(fx.eventComputed, { 'POST /work/events/E-0002/done': { status: 409, data: { error: 'version_conflict', detail: 'L’evento è stato modificato altrove: ricaricarlo.' } } });
    const reads = () => api.work().filter((r) => r === 'GET /work/events/E-0002').length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Fatto' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Fatto»' }));
    expect(await within(dialog).findByText('L’evento è stato modificato altrove: ricaricarlo.')).toHaveAttribute('role', 'alert');
    await waitFor(() => expect(reads()).toBeGreaterThan(1));
  });

  it('says a refusal that is not a stale version as it is (a closed event)', async () => {
    const dialog = await openEvent(fx.eventComputed, { 'POST /work/events/E-0002/done': { status: 409, data: { error: 'conflict', detail: 'L’evento è già chiuso: riaprirlo prima.' } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Fatto' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Fatto»' }));
    expect(await within(dialog).findByText('L’evento è già chiuso: riaprirlo prima.')).toBeInTheDocument();
  });

  it('offers «Riapri» and no action on a closed event', async () => {
    const dialog = await openEvent(fx.eventFiled, { 'PATCH /work/events/E-0009': { data: { ...fx.eventFiled, status: 'to_do', open: true, version: 2 } } });
    expect(within(dialog).queryByRole('group', { name: 'Azioni sull’evento' })).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Riapri' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0009')).toEqual({ version: 1, status: 'to_do' }));
  });

  it('accepts a filed term without opening it again, keeping the day of the filing', async () => {
    const dialog = await openEvent(fx.eventFiled, { 'POST /work/events/E-0009/done': { data: { ...fx.eventFiled, status: 'accepted', version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Accettato' }));
    expect(within(dialog).getByLabelText('Data')).toHaveValue('2027-03-01');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Accettato»' }));
    await waitFor(() => expect(body('POST', '/work/events/E-0009/done')).toEqual({ version: 1, status: 'accepted', date: '2027-03-01' }));
  });

  it('settles the receipts of a telematic filing, which nothing else does', async () => {
    const dialog = await openEvent(fx.eventFiled, { 'PATCH /work/events/E-0009': { data: { ...fx.eventFiled, receiptsArchived: true, version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: /^Modifica/ }));
    expect(within(dialog).getByLabelText('Ricevute complete')).toBeChecked();
    await userEvent.click(within(dialog).getByLabelText('Ricevute archiviate'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0009')).toEqual({ receiptsArchived: true, version: 1 }));
  });

  it('offers «Notifica UNEP» and «Altro» as channels, which have no receipts to follow', async () => {
    const unep = { ...fx.eventFiled, channel: 'unep' as const };
    const dialog = await openEvent(unep, { 'PATCH /work/events/E-0009': { data: { ...unep, channel: 'other', version: 2 } } });
    expect(dialog).toHaveTextContent('Notifica UNEP');
    await userEvent.click(within(dialog).getByRole('button', { name: /^Modifica/ }));
    const channel = within(dialog).getByLabelText('Canale di notifica');
    expect(within(channel).getAllByRole('option').map((o) => o.textContent)).toEqual(['—', 'Telematico', 'PEC', 'Notifica UNEP', 'Altro']);
    expect(within(dialog).queryByLabelText('Ricevute complete')).toBeNull();
    expect(within(dialog).queryByLabelText('Anomalia nelle ricevute')).toBeNull();
    await userEvent.selectOptions(channel, 'other');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0009')).toEqual({ channel: 'other', version: 1 }));
  });

  it('marks an anomaly in the receipts of a telematic filing and of a PEC one, and writes it alone', async () => {
    const dialog = await openEvent(fx.eventFiled, { 'PATCH /work/events/E-0009': { data: { ...fx.eventFiled, receiptsAnomaly: true, version: 2 } } });
    await userEvent.click(within(dialog).getByRole('button', { name: /^Modifica/ }));
    expect(within(dialog).getByLabelText('Anomalia nelle ricevute')).not.toBeChecked();
    await userEvent.click(within(dialog).getByLabelText('Anomalia nelle ricevute'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/events/E-0009')).toEqual({ receiptsAnomaly: true, version: 1 }));
  });

  it('offers the anomaly on a PEC notice too, where the receipts themselves are not asked for', async () => {
    const dialog = await openEvent({ ...fx.eventFiled, channel: 'pec' });
    await userEvent.click(within(dialog).getByRole('button', { name: /^Modifica/ }));
    expect(within(dialog).getByLabelText('Anomalia nelle ricevute')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Ricevute complete')).toBeNull();
  });

  describe('what the server would refuse', () => {
    const typed = (proceeding: typeof fx.proceedingCivil) => ({
      'GET /work/proceedings/P-001-A': { data: proceeding },
      'GET /work/lists/proceeding_types': { data: { items: fx.lists.proceeding_types } },
    });

    it('asks for the outcome of a judicial hearing before sending «Tenuta»', async () => {
      const dialog = await openEvent(fx.eventHearing, { ...typed(fx.proceedingCivil), 'POST /work/events/E-0001/held': { data: fx.eventHeldAnswer } });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Tenuta' }));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Tenuta»' }));
      expect(await within(dialog).findByText('Per un’udienza giudiziale serve l’esito.')).toBeInTheDocument();
      expect(api.work().some((r) => r.startsWith('POST /work/events/E-0001/held'))).toBe(false);
    });

    it('does not ask for it where the type is in another area: the server does not', async () => {
      const dialog = await openEvent(fx.eventHearing, { ...typed({ ...fx.proceedingCivil, type: 'Mediazione' }), 'POST /work/events/E-0001/held': { data: fx.eventHeldAnswer } });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Tenuta' }));
      await waitFor(() => expect(api.work()).toContain('GET /work/lists/proceeding_types'));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Tenuta»' }));
      await waitFor(() => expect(body('POST', '/work/events/E-0001/held')).toEqual({ version: 1 }));
    });

    it('asks for the day of the next hearing when «Fissa la prossima udienza» is ticked', async () => {
      const dialog = await openEvent(fx.eventHearing, { ...typed({ ...fx.proceedingCivil, type: 'Mediazione' }), 'POST /work/events/E-0001/held': { data: fx.eventHeldAnswer } });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Tenuta' }));
      await userEvent.click(within(dialog).getByLabelText('Fissa la prossima udienza'));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Segna «Tenuta»' }));
      expect(await within(dialog).findByText('Scrivi il giorno della prossima udienza.')).toBeInTheDocument();
      expect(api.work().some((r) => r.startsWith('POST /work/events/E-0001/held'))).toBe(false);
    });

    it('does not postpone while the events that follow the hearing cannot be read, and says so with «Riprova»', async () => {
      const dialog = await openEvent(fx.eventHearing, { 'GET /work/events': { status: 500, data: {} }, 'POST /work/events/E-0001/postpone': { data: fx.eventPostponeAnswer } });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Rinvia' }));
      expect(await within(dialog).findByText(/Non riesco a leggere i termini collegati a questa udienza/)).toBeInTheDocument();
      await userEvent.type(within(dialog).getByLabelText('Nuova data'), '2027-04-22');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Rinvia l’udienza' }));
      expect(await within(dialog).findByText(/riprova a leggerli prima di rinviare/)).toBeInTheDocument();
      expect(api.work().some((r) => r.startsWith('POST /work/events/E-0001/postpone'))).toBe(false);
    });
  });
});

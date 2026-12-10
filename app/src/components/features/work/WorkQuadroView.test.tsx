import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WorkQuadroView } from './WorkQuadroView';
import { closeWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;

beforeEach(() => {
  resetWork();
  workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
});
afterEach(() => {
  api?.restore();
  closeWorkEvent();
});

const today = { ...fx.eventHearing, code: 'E-0020', title: 'Udienza di oggi', date: fx.TODAY, effectiveDate: fx.TODAY, daysLeft: 0, time: '11:30', responsible: 'Anna Rossi' };
const routes = {
  'GET /work/views/week': { data: { ...fx.weekView, events: [today, ...fx.weekView.events] } },
  'GET /work/events': { data: { events: [today, ...fx.eventList] } },
};

const withNames = { ...routes, 'GET /work/practices': { data: { practices: fx.practiceList } } };

describe('WorkQuadroView', () => {
  it('draws Oggi, what is late and the next seven days as lists, and the load per person, from today\'s backend only', async () => {
    api = fakeWorkApi(withNames);
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    const oggi = await screen.findByText('Udienza di oggi');
    const box = oggi.closest('[data-quadro="oggi"]') as HTMLElement;
    expect(box).toHaveTextContent('11:30');
    // The late deadline and the alarms are counted in Oggi, once; the list of what is late is its own box.
    expect(box).toHaveTextContent('1 in ritardo');
    expect(within(screen.getByRole('list', { name: 'In ritardo' })).getByText('Pagamento del contributo unificato')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Prossimi 7 giorni' })).toHaveTextContent('Controllo della riserva del giudice');
    expect(screen.getByRole('heading', { name: /Prossimi 7 giorni/ })).toBeInTheDocument();
    const load = await screen.findByRole('list', { name: 'Eventi aperti per persona' });
    expect(within(load).getByText('Anna Rossi')).toHaveAttribute('href', `/work/prossimi?persona=${fx.memberAnna.id}`);
    // Said once: no second box for the same deadlines or the alarms, and no figure cards.
    for (const name of [/Termini della settimana/, /Prossimi termini/, /Udienze della settimana/, /^Allarmi/]) expect(screen.queryByRole('heading', { name })).toBeNull();
    // The blocks that need backend that does not exist (hours, amounts, contacts, documents) are not drawn.
    for (const name of [/^Ore/, /Da fatturare/, /Soggetti/, /Documenti/]) expect(screen.queryByRole('heading', { name })).toBeNull();
  });

  it('writes «Giornata» once, over the events with no hour, and the hour on the ones that have it', async () => {
    const noHour = { ...today, code: 'E-0021', title: 'Termine di giornata', time: null, type: 'deadline' as const };
    api = fakeWorkApi({
      ...withNames,
      'GET /work/views/week': { data: { ...fx.weekView, events: [today, noHour, { ...noHour, code: 'E-0022', title: 'Altro termine di giornata' }] } },
    });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    await screen.findByText('Termine di giornata');
    expect(screen.getAllByText('Giornata')).toHaveLength(1);
    expect(screen.getByText('11:30')).toBeInTheDocument();
  });

  it('names the practice, never its code', async () => {
    api = fakeWorkApi(withNames);
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    await screen.findByText('Udienza di oggi');
    await waitFor(() => expect(screen.getAllByText(/Società Alfa Esempio S\.r\.l\./).length).toBeGreaterThan(0));
    expect(screen.queryByText(/P-001/)).toBeNull();
  });

  it('says in words what is empty: no late, no open events, an empty week', async () => {
    api = fakeWorkApi({
      ...withNames,
      'GET /work/views/week': { data: { ...fx.weekView, events: [] } },
      'GET /work/events': { data: { events: [] } },
    });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    expect(await screen.findByText('Niente in scadenza né in udienza oggi.')).toBeInTheDocument();
    expect(screen.getByText('Nessun termine né udienza nei prossimi 7 giorni.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'In ritardo' })).toBeNull();
    expect(screen.getByText('Nessun evento in ritardo.')).toBeInTheDocument();
    expect(await screen.findByText('Nessun evento aperto.')).toBeInTheDocument();
  });

  it('says so, with «Riprova», when the week cannot be read', async () => {
    api = fakeWorkApi({ ...withNames, 'GET /work/views/week': { status: 500, data: { detail: 'x' } } });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument();
  });
});

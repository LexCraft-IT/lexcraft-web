import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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

describe('WorkQuadroView', () => {
  it('draws Oggi, the week\'s figures, the next deadlines and the load per person from today\'s backend only', async () => {
    api = fakeWorkApi(routes);
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    const oggi = await screen.findByText('Udienza di oggi');
    expect(oggi.closest('[data-quadro="oggi"]')).toHaveTextContent('11:30');
    expect(screen.getByRole('heading', { name: /Termini della settimana/ })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Prossimi termini' })).toBeInTheDocument();
    const load = await screen.findByRole('list', { name: 'Eventi aperti per persona' });
    expect(within(load).getByText('Anna Rossi')).toHaveAttribute('href', '/work/prossimi?persona=Anna%20Rossi');
    // The blocks that need backend that does not exist (hours, amounts, contacts, documents) are not drawn.
    for (const name of [/^Ore/, /Da fatturare/, /Soggetti/, /Documenti/]) expect(screen.queryByRole('heading', { name })).toBeNull();
  });

  it('says so, with «Riprova», when the week cannot be read', async () => {
    api = fakeWorkApi({ ...routes, 'GET /work/views/week': { status: 500, data: { detail: 'x' } } });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument();
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { WorkActsView } from './WorkActsView';
import { closeWorkEvent, resetWork } from './workStore';
import { fakeWorkApi, type FakeWorkRoutes } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => {
  api?.restore();
  resetWork();
  closeWorkEvent();
});

function renderAt(path: string, routes: FakeWorkRoutes) {
  api = fakeWorkApi(routes);
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/work/depositi" element={<WorkActsView />} />
      </Routes>
    </MemoryRouter>,
  );
}

const actsRoutes: FakeWorkRoutes = {
  'GET /work/views/acts': { data: fx.actsView },
  'GET /work/practices': { data: { practices: fx.practiceList } },
};

describe('the acts', () => {
  it('lists the open deadlines under what is left to do', async () => {
    const draft = { ...fx.eventComputed, code: 'E-0020', title: 'Atto in bozza', status: 'draft' as const };
    renderAt('/work/depositi', { ...actsRoutes, 'GET /work/views/acts': { data: { ...fx.actsView, events: [...fx.actsView.events, draft] } } });
    expect(await screen.findByRole('region', { name: /Da depositare/ })).toHaveTextContent('Pagamento del contributo unificato');
    expect(screen.getByRole('region', { name: /In bozza/ })).toHaveTextContent('Atto in bozza');
  });

  it('names the practice of every act, by its real name, as a link to its page; never its code', async () => {
    renderAt('/work/depositi', actsRoutes);
    const todo = await screen.findByRole('region', { name: /Da depositare/ });
    const links = await within(todo).findAllByRole('link', { name: /Pratica: Società Alfa Esempio S\.r\.l\./ });
    expect(links).toHaveLength(fx.actsView.events.length);
    expect(links[0]).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    expect(todo).not.toHaveTextContent('P-001');
  });

  it('has an empty state', async () => {
    renderAt('/work/depositi', { ...actsRoutes, 'GET /work/views/acts': { data: { today: fx.TODAY, events: [] } } });
    expect(await screen.findByText('Nessun atto da preparare o depositare.')).toBeInTheDocument();
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OpusPage } from './OpusPage';
import { plannerStore } from './plannerStore';
import { CONTROL_HEIGHT } from '../../ui/controlStyles';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';

// The web's answer, known: Work's page asks for the gate and must not send a real request that fails after the test.
beforeEach(() => workStore.setState({ gate: { state: 'absent' } }));
afterEach(() => resetWork());

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/work" element={<OpusPage />}>
          <Route path="*" element={<p>vista</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

// LC8: the planner's three views are tabs of Work's page, since the bar lists only Work's five entries (D-315).
describe('Work\'s page', () => {
  it.each([
    ['/work/scadenziario', 'Scadenziario'],
    ['/work/prossimi', 'Prossimi giorni'],
    ['/work/ingresso', "Lista d'ingresso"],
  ])('on %s shows the three views as tabs, «%s» marked', (path, current) => {
    renderAt(path);
    const views = screen.getByRole('navigation', { name: 'Viste di Work' });
    const links = [...views.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/work/scadenziario', '/work/prossimi', '/work/ingresso']);
    expect(links.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.querySelector('.hidden.md\\:inline')?.textContent)).toEqual([current]);
    expect(screen.getByRole('link', { name: 'Cestino dei compiti' })).toBeInTheDocument();
  });

  it.each(['/work/scadenziario', '/work/prossimi', '/work/ingresso'])('on %s says «Agenda» once, the tabs under it in the one header (LC83, LC130)', (path) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Agenda$/);
    expect(screen.getAllByText('Agenda')).toHaveLength(1);
    const header = screen.getByRole('banner');
    expect(header).toContainElement(screen.getByRole('navigation', { name: 'Viste di Work' }));
    // From md the views are a row of their own, under the title and the trash (LC130).
    expect(header).toHaveClass('md:flex-wrap');
    expect(screen.getByRole('navigation', { name: 'Viste di Work' }).closest('.md\\:basis-full')).toHaveClass('md:order-last');
    expect(header).toContainElement(screen.getByRole('link', { name: 'Cestino dei compiti' }));
    // Nothing fixed over the list: on a phone the tabs are the bar at the foot, outside the view.
    const fixed = [...document.querySelectorAll('[class*="max-md:fixed"], [class~="fixed"]')];
    expect(fixed).toHaveLength(1);
    expect(fixed[0]).toHaveClass('max-md:bottom-0');
    expect(screen.getByText('vista').closest('[class*="fixed"]')).toBeNull();
  });

  it('gives each tab one name per width, the other not drawn, so a screen reader reads one (LC83)', () => {
    renderAt('/work/prossimi');
    for (const link of screen.getByRole('navigation', { name: 'Viste di Work' }).querySelectorAll('a')) {
      expect(link).not.toHaveAttribute('aria-label');
      const names = [...link.querySelectorAll('span')].filter((span) => !span.children.length && !span.classList.contains('sr-only') && !span.hasAttribute('data-segmented-mark'));
      expect(names.map((span) => span.className)).toEqual(['md:hidden', 'hidden md:inline']);
    }
  });

  it.each(['/work/scadenziario', '/work/prossimi', '/work/ingresso'])('on %s has no «Raggruppa» in the header: it is a toggle in «Scadenziario» (LC91)', (path) => {
    renderAt(path);
    expect(screen.queryByRole('button', { name: /Raggruppa/ })).toBeNull();
  });

  it("counts the inbox on its tab while it is open", () => {
    act(() => plannerStore.getState().setInboxCount(4));
    renderAt('/work/ingresso');
    const tab = screen.getByRole('link', { name: /Lista d'ingresso/ });
    expect(tab).toHaveTextContent("Lista d'ingresso, 4 compiti");
    act(() => plannerStore.getState().setInboxCount(null));
  });

  it('on the trash shows the tabs, a way back, none marked, and no link to the trash itself', () => {
    renderAt('/work/cestino');
    const views = screen.getByRole('navigation', { name: 'Viste di Work' });
    expect([...views.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/work/scadenziario', '/work/prossimi', '/work/ingresso']);
    expect(views.querySelector('[aria-current]')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cestino dei compiti' })).toBeNull();
  });

  it.each(['/work/pseudonimizzatore', '/work/grafo-pratiche'])('on %s shows neither the tabs nor the trash', (path) => {
    renderAt(path);
    expect(screen.queryByRole('navigation', { name: 'Viste di Work' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cestino dei compiti' })).toBeNull();
  });

  // LC110: the common sizes — the tabs as `SegmentedTabs size="sm"` (44 px on a phone, 36 from md, 4 px corners), the
  // trash `Button`'s height, and on a phone the bar at the foot with an icon over each word.
  it('draws the tabs and the trash at the common sizes, the tabs a bar at the foot on a phone', () => {
    renderAt('/work/prossimi');
    const views = screen.getByRole('navigation', { name: 'Viste di Work' });
    expect(views).toHaveClass('md:p-0.5', 'rounded-full', 'max-md:bg-transparent');
    for (const link of views.querySelectorAll('a')) {
      expect(link).toHaveClass('min-h-11', 'md:min-h-8', 'rounded-full', 'max-md:min-h-11', 'max-md:flex-1');
      expect(link.querySelector('svg')!.parentElement).toHaveClass('md:hidden');
    }
    expect(views.closest('.max-md\\:fixed')).toHaveClass('max-md:bottom-0');
    expect(screen.getByRole('link', { name: 'Cestino dei compiti' })).toHaveClass(...CONTROL_HEIGHT.md.split(' '), 'rounded-full');
  });

  // The views' words at 12 px, the dense bars' step of the scale of the buttons' text (it was 13 px from md, LC111): as the section tabs.
  it('writes the views at 12 px, on a computer and under the icons of the bar at the foot', () => {
    renderAt('/work/scadenziario');
    for (const link of screen.getByRole('navigation', { name: 'Viste di Work' }).querySelectorAll('a')) {
      expect(link).toHaveClass('text-xs');
      expect(link.className).not.toMatch(/text-\[13px\]/);
    }
  });
});

// Work's Agenda: where Work is (the desktop app) the week holds the events and the month comes; online it is the tasks alone.
describe('Work\'s Agenda with Work (the desktop app)', () => {
  it('shows Oggi, Settimana and Mese (no Lista d\'ingresso), «Nuovo impegno» and the «Avvisi» band over them', async () => {
    const api = fakeWorkApi({
      'GET /work/alerts': { data: fx.alerts },
      'GET /work/alerts/missed': { data: { today: fx.TODAY, alerts: [] } },
      'GET /work/views/alarms': { data: fx.alarmsView },
      'GET /work/practices': { data: { practices: fx.practiceList } },
    });
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    renderAt('/work/prossimi');
    const views = screen.getByRole('navigation', { name: 'Viste di Work' });
    expect([...views.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/work/scadenziario', '/work/prossimi', '/work/mese']);
    expect(views).toHaveTextContent('Oggi');
    expect(views).not.toHaveTextContent(/ingresso/i);
    expect(screen.getByRole('button', { name: 'Nuovo impegno' })).toBeInTheDocument();
    expect(views).toHaveTextContent('Settimana');
    expect(views).toHaveTextContent('Mese');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Agenda$/);
    expect(await screen.findByRole('region', { name: /Avvisi/ })).toBeInTheDocument();
    api.restore();
  });

  it('online has no Mese, no band and no request to Work', () => {
    const api = fakeWorkApi({});
    renderAt('/work/scadenziario');
    const views = screen.getByRole('navigation', { name: 'Viste di Work' });
    expect([...views.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/work/scadenziario', '/work/prossimi', '/work/ingresso']);
    expect(views).toHaveTextContent('Prossimi giorni');
    expect(screen.queryByRole('region', { name: /Avvisi/ })).toBeNull();
    expect(api.work()).toEqual([]);
    api.restore();
  });
});

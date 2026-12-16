import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import { appStore } from '../../../store/useAppStore';

vi.mock('../work/modelli', () => ({ DocumentTemplatesPanel: () => <p>Pannello dei modelli</p> }));

import { DocumentsPage } from './DocumentsPage';

let api: ReturnType<typeof fakeWorkApi>;
function Where() {
  const location = useLocation();
  return <output data-where>{`${location.pathname}${location.search}`}</output>;
}
const where = () => document.querySelector('[data-where]')?.textContent;
const mount = (path = '/documents') =>
  render(<MemoryRouter initialEntries={[path]}><DocumentsPage /><Where /></MemoryRouter>);

beforeEach(() => {
  workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
  appStore.setState({ dossiers: [] });
});
afterEach(() => {
  api?.restore();
  resetWork();
});

describe('DocumentsPage — the app\'s «Documenti» (G-792: not the acts\')', () => {
  it('has four tabs and opens on the practices, each leading to its own documents', async () => {
    api = fakeWorkApi({ 'GET /work/practices': { data: { practices: fx.practiceList } } });
    mount();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Documenti');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Per pratica', 'Da smistare', 'Modelli', 'Analizza un testo']);
    expect(screen.getByRole('tab', { name: 'Per pratica' })).toHaveAttribute('aria-selected', 'true');
    const list = await screen.findByRole('list', { name: 'Pratiche' });
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(fx.practiceList.filter((p) => p.dossierId).length);
    expect(links[0].getAttribute('href')).toMatch(/^\/pratiche\?dossier=.+&vista=documenti$/);
  });

  it('keeps the tab in the address, and the analysis leads to its own page', async () => {
    api = fakeWorkApi({ 'GET /work/practices': { data: { practices: fx.practiceList } } });
    mount();
    await userEvent.click(screen.getByRole('tab', { name: 'Modelli' }));
    expect(where()).toBe('/documents?vista=modelli');
    expect(screen.getByText('Pannello dei modelli')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Analizza un testo' }));
    expect(screen.getByRole('link', { name: 'Analizza un testo' })).toHaveAttribute('href', '/documents/analizza');
    await userEvent.click(screen.getByRole('tab', { name: 'Per pratica' }));
    expect(where()).toBe('/documents');
  });

  it('says it cannot read the practices, never «Nessuna pratica»', async () => {
    api = fakeWorkApi({ 'GET /work/practices': { status: 500, data: {} } });
    mount('/documents?vista=smistare');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere le pratiche');
    expect(screen.queryByText('Nessuna pratica')).toBeNull();
  });
});

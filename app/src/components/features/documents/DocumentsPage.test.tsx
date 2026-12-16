import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import type { FakeWorkRoutes } from '../work/__fixtures__/fakeWorkApi';
import type { WorkDocument } from '../../../types/workDocuments';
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

const doc = (id: string, practice: string, name: string, folder: string, date: string): WorkDocument => ({
  id, version: 1, practice: { code: practice }, proceeding: null, event: null, name, folder, type: 'pdf', date, currentVersion: 1,
  size: 12_000, hasFile: true, preview: 'pdf', createdAt: `${date}T10:00:00.000Z`, updatedAt: `${date}T10:00:00.000Z`,
});
const perizia = doc('d-1', 'P-001', '[PROVA] perizia.pdf', 'Prove', '2026-12-10');
const ricevuta = doc('d-2', 'P-002', '[PROVA] ricevuta.pdf', '', '2026-12-09');
const lettera = doc('d-3', 'P-001', '[PROVA] lettera.pdf', '', '2025-11-02');

/** Every practice's documents; `folder=` the unsorted ones; `cursor` the second page. */
const routes = (pages = false): FakeWorkRoutes => ({
  'GET /work/practices': { data: { practices: fx.practiceList } },
  'GET /work/documents': (config) => {
    const params = config.params as { folder?: string; cursor?: string; practice?: string };
    if (params.practice !== undefined) return { status: 400, data: {} };
    const all = params.folder === '' ? [ricevuta, lettera] : [perizia, ricevuta, lettera];
    if (!pages) return { data: { documents: all, nextCursor: null } };
    return params.cursor ? { data: { documents: all.slice(2), nextCursor: null } } : { data: { documents: all.slice(0, 2), nextCursor: all[1].id } };
  },
});

describe('DocumentsPage — the app\'s «Documenti» (G-792: not the acts\')', () => {
  it('has four tabs and opens on every practice\'s documents, grouped by practice, each leading to it', async () => {
    api = fakeWorkApi(routes());
    mount();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Documenti');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Per pratica', 'Da smistare', 'Modelli', 'Analizza un testo']);
    const first = await screen.findByRole('region', { name: /P-001/ });
    expect(within(first).getAllByRole('listitem').map((li) => li.querySelector('a')?.textContent)).toEqual(['[PROVA] perizia.pdf', '[PROVA] lettera.pdf']);
    expect(within(first).getByRole('link', { name: '[PROVA] perizia.pdf' })).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=documenti');
    expect(first).toHaveTextContent('Prove · PDF');
    expect(first).toHaveTextContent('10 dic 2026');
    expect(screen.getByRole('region', { name: /P-002/ })).toHaveTextContent('Da smistare · PDF');
    // Asked with no practice: every practice's.
    expect(api.sent.some((config) => config.url === '/work/documents' && (config.params as { practice?: string }).practice === undefined)).toBe(true);
  });

  it('«Da smistare» asks the empty folder across the practices', async () => {
    api = fakeWorkApi(routes());
    mount('/documents?vista=smistare');
    expect(await screen.findByText('[PROVA] ricevuta.pdf')).toBeInTheDocument();
    expect(screen.queryByText('[PROVA] perizia.pdf')).toBeNull();
    expect(api.sent.some((config) => (config.params as { folder?: string } | undefined)?.folder === '')).toBe(true);
  });

  it('shows the next page on «Mostra altri documenti»', async () => {
    api = fakeWorkApi(routes(true));
    mount();
    await screen.findByText('[PROVA] ricevuta.pdf');
    expect(screen.queryByText('[PROVA] lettera.pdf')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Mostra altri documenti' }));
    // The next page joins its practice's group: the group does not split.
    expect(await within(screen.getByRole('region', { name: /P-001/ })).findByText('[PROVA] lettera.pdf')).toBeInTheDocument();
    expect(screen.getAllByRole('region', { name: /P-001/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Mostra altri documenti' })).toBeNull();
  });

  it('says when the next page cannot be read, and keeps what it shows', async () => {
    const paged = routes(true);
    const firstPage = paged['GET /work/documents'] as (config: Parameters<Extract<FakeWorkRoutes[string], (...args: never[]) => unknown>>[0]) => unknown;
    api = fakeWorkApi({ ...paged, 'GET /work/documents': (config) => ((config.params as { cursor?: string }).cursor ? { status: 500, data: {} } : firstPage(config) as { data: unknown }) });
    mount();
    await screen.findByText('[PROVA] ricevuta.pdf');
    await userEvent.click(screen.getByRole('button', { name: 'Mostra altri documenti' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere gli altri documenti');
    expect(screen.getByText('[PROVA] perizia.pdf')).toBeInTheDocument();
  });

  it('says when there is nothing to file, and when it cannot read', async () => {
    api = fakeWorkApi({ ...routes(), 'GET /work/documents': { data: { documents: [], nextCursor: null } } });
    const { unmount } = mount('/documents?vista=smistare');
    expect(await screen.findByText('Niente da smistare')).toBeInTheDocument();
    unmount();
    api.restore();
    resetWork();
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    api = fakeWorkApi({ ...routes(), 'GET /work/documents': { status: 500, data: {} } });
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere i documenti');
    expect(screen.queryByText('Nessun documento')).toBeNull();
  });

  it('keeps the tab in the address, and the analysis leads to its own page', async () => {
    api = fakeWorkApi(routes());
    mount();
    await userEvent.click(screen.getByRole('tab', { name: 'Modelli' }));
    expect(where()).toBe('/documents?vista=modelli');
    expect(screen.getByText('Pannello dei modelli')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Analizza un testo' }));
    expect(screen.getByRole('link', { name: 'Analizza un testo' })).toHaveAttribute('href', '/documents/analizza');
    await userEvent.click(screen.getByRole('tab', { name: 'Per pratica' }));
    expect(where()).toBe('/documents');
  });
});

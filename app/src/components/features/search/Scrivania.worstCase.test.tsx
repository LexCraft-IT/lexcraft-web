// The Scrivania against the worst realistic data (break-ui): titles at the server's limits (a dossier's
// name 200 characters, a quick norm's label 300), a one-letter title, a dossier with one entry, a
// thousand dossiers, and the empty account. Kept as the regression test for the page.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { appStore } from '../../../store/useAppStore';
import { sectionStore } from '../../../features/sections/useSection';
// The desk's blocks read the server: none here, but where a test gives rows.
const getHistory = vi.fn();
vi.mock('../../../services/historyService', () => ({ getHistory: (...a: unknown[]) => getHistory(...a) }));
vi.mock('../../../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));
vi.mock('../../../services/notificationService', () => ({ notificationService: { getNormaChanges: () => Promise.resolve([]), markNormaChangesRead: vi.fn() } }));
import { Scrivania } from './Scrivania';
import type { Dossier, DossierItem, QuickNorm } from '../../../types';

const LONG_TITLE = ('Ricorso ex art. 700 c.p.c. avverso il diniego di accesso civico generalizzato ai sensi del d.lgs. 33/2013, '
  + 'con istanza cautelare e richiesta di esibizione documentale nei confronti di Roma Capitale e della ASL Roma 1').slice(0, 200).trimEnd();
const LONG_LABEL = ('Art. 2-quinquiesdecies d.lgs. 196/2003 — Trattamento che presenta rischi elevati per l\'esecuzione di un compito di interesse pubblico, '
  + 'come modificato dal d.lgs. 101/2018 e dal d.l. 139/2021, conv. con modif. dalla l. 205/2021 — nota di lavoro sul regime transitorio e '
  + 'sui provvedimenti generali del Garante').slice(0, 300).trimEnd();

const note = (id: string): DossierItem => ({ id, type: 'note', data: { text: 'x' }, addedAt: '2026-10-01T00:00:00Z' } as unknown as DossierItem);
const dossier = (id: string, title: string, createdAt: string, items: DossierItem[] = [], kind?: Dossier['kind']): Dossier =>
  ({ id, title, createdAt, items, kind });

function renderPage() {
  return render(<MemoryRouter><Scrivania /></MemoryRouter>);
}

describe('the Scrivania with the worst realistic data', () => {
  beforeEach(() => {
    getHistory.mockReset().mockResolvedValue([]);
    sectionStore.setState({ section: 'opus' });
    const many = Array.from({ length: 1000 }, (_, i) => dossier(`d${i}`, `Pratica ${i}`, `2025-01-01T00:00:00Z`));
    appStore.setState({
      dossiers: [
        ...many,
        dossier('long', LONG_TITLE, '2026-10-18T00:00:00Z'),
        dossier('x', 'X', '2026-10-17T00:00:00Z', [note('n1')], 'studio'),
        dossier('two', 'Privacy e lavoro', '2026-10-16T00:00:00Z', [note('n2'), note('n3')]),
      ],
      quickNorms: [
        { id: 'q1', label: LONG_LABEL, searchParams: { act_type: 'decreto legislativo', act_number: '196', date: '2003-06-30', article: '2-quinquiesdecies' }, createdAt: '2026-10-01T00:00:00Z', usageCount: 3 } as QuickNorm,
      ],
    });
  });

  it('lists eight dossiers, the most recent first, out of a thousand (one line each, Luca 28-11)', () => {
    renderPage();
    const list = screen.getByRole('region', { name: 'Riprendi' });
    const rows = within(list).getAllByRole('button');
    expect(rows).toHaveLength(8);
    expect(rows[0]).toHaveTextContent(LONG_TITLE);
  });

  it('lists every dossier without Learn (VITE_FEATURE_STUDIA off), from the Forum too: no section would hold them', () => {
    vi.stubEnv('VITE_FEATURE_STUDIA', 'false');
    sectionStore.setState({ section: 'forum' });
    renderPage();
    const rows = within(screen.getByRole('region', { name: 'Riprendi' })).getAllByRole('button');
    expect(rows[0]).toHaveTextContent(LONG_TITLE);
    expect(rows[1]).toHaveTextContent('X');
    vi.unstubAllEnvs();
  });

  it('says «1 voce» and «2 voci»', () => {
    renderPage();
    // The kind and the count in two fixed columns (Luca 28-11). «1 voce» is the study practice: Learn's.
    expect(screen.queryByText('1 voce')).toBeNull();
    cleanup();
    sectionStore.setState({ section: 'gymnasium' });
    renderPage();
    expect(screen.getByText('1 voce')).toBeInTheDocument();
    cleanup();
    sectionStore.setState({ section: 'opus' });
    renderPage();
    expect(screen.getByText('2 voci')).toBeInTheDocument();
  });

  it('truncates a title at the limit on one line and keeps it readable whole on hover', () => {
    renderPage();
    const title = screen.getByText(LONG_TITLE);
    expect(title).toHaveClass('truncate');
    expect(title).toHaveAttribute('title', LONG_TITLE);
    const label = screen.getByText(LONG_LABEL);
    expect(label).toHaveClass('truncate');
    expect(label).toHaveAttribute('title', LONG_LABEL);
  });

  it('names the kind of each dossier, each section its own (Luca 28-11): Work the work ones, Learn the study ones, the Forum none', () => {
    renderPage();
    let list = screen.getByRole('region', { name: 'Riprendi' });
    expect(within(list).getAllByText('Pratica di lavoro').length).toBeGreaterThan(0);
    expect(within(list).queryByText('Pratica di studio')).toBeNull();
    cleanup();
    sectionStore.setState({ section: 'gymnasium' });
    renderPage();
    list = screen.getByRole('region', { name: 'Riprendi' });
    expect(within(list).getByText('Pratica di studio')).toBeInTheDocument();
    expect(within(list).queryByText('Pratica di lavoro')).toBeNull();
    cleanup();
    sectionStore.setState({ section: 'forum' });
    renderPage();
    // rifinitura 2 (R7): on the web, with Learn's and the Forum's rooms first, an empty «Riprendi» is not drawn
    expect(screen.queryByRole('region', { name: 'Riprendi' })).toBeNull();
    sectionStore.setState({ section: 'opus' });
  });

  it('counts in the top line only the practices of the section (Luca 28-11)', () => {
    const line = () => document.querySelector('[data-desk-line]')?.textContent ?? '';
    renderPage();
    expect(line()).toContain('1002 pratiche');
    cleanup();
    sectionStore.setState({ section: 'gymnasium' });
    renderPage();
    expect(line()).toContain('1 pratica');
    expect(line()).not.toContain('1002');
    cleanup();
    sectionStore.setState({ section: 'opus' });
  });

  it('with an empty account leaves out an empty «Riprendi» on the web and says how to add a frequent search', () => {
    appStore.setState({ dossiers: [], quickNorms: [] });
    renderPage();
    expect(screen.queryByRole('region', { name: 'Riprendi' })).toBeNull();
    // the house of the web: the review of today and the discussions first (R7)
    expect(screen.getByRole('region', { name: 'Learn: il ripasso di oggi' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Forum: le discussioni' })).toBeInTheDocument();
    expect(screen.getByText(/aggiungile da «Gestisci»/)).toBeInTheDocument();
  });

});

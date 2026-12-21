import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../../../../services/tracceService', () => ({ tracceService: { list: vi.fn(), get: vi.fn() } }));
vi.mock('../../../../features/connections/connectionsService', () => ({ connectionsService: { listConnectedApps: vi.fn() } }));
vi.mock('../../../../store/assistantProposals', () => ({ loadAssistantFeatures: vi.fn(async () => {}) }));

import { connectionsService, type ConnectedApp } from '../../../../features/connections/connectionsService';
import { tracceService } from '../../../../services/tracceService';
import { listedTrace, trace } from './__fixtures__/tracce';
import { attoLabel, correctionSentence, filterTraces, provaLine, sessionsOf, TRACES_SCOPE } from './tracceLabels';
import { TracePage } from './TracePage';
import { tracesSwitchStore } from './tracesSwitch';
import { TracesView } from './TracesView';

const opinion = listedTrace({
  id: 't2', titolo: 'Sessione 2009 — civile — parere 1', materia: 'DIRITTO_CIVILE', tipoProva: 'PARERE_MOTIVATO', sottoTipoAtto: 'parere_motivato',
  origine: { etichetta: 'Ministero della giustizia, sessione 2009', sessione: 2009, daAttualizzare: true },
});
const NO_WRITTEN = [2022, 2021, 2020].map((sessione) => ({ sessione, nota: 'Nessuna prova scritta (orale rafforzato)' }));
const AVVISO = 'Testo da una raccolta di terzi, non verificato sul testo ufficiale';
const fromThirdParty = {
  etichetta: 'Esame di avvocato, sessione 2015',
  sessione: 2015,
  daAttualizzare: true,
  raccolta: { nome: '[PROVA] Raccolta', url: 'https://example.test/raccolta' },
  avviso: AVVISO,
};
const app = (over: Partial<ConnectedApp> = {}): ConnectedApp => ({
  id: 'g1', clientName: 'Claude', kind: 'mcp', redirectHost: 'localhost', scopes: [TRACES_SCOPE], canDelete: false, createdAt: '', lastUsedAt: null, ...over,
});

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}
const renderAt = (address: string) =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <Where />
      <Routes>
        <Route path="/learn/tracce" element={<TracesView />} />
        <Route path="/learn/tracce/:id" element={<TracePage />} />
        <Route path="*" element={null} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  tracesSwitchStore.setState({ state: 'on' });
  vi.mocked(tracceService.list).mockResolvedValue({ tracce: [opinion, listedTrace()], sessioniSenzaScritto: NO_WRITTEN });
  vi.mocked(tracceService.get).mockResolvedValue(trace());
  vi.mocked(connectionsService.listConnectedApps).mockResolvedValue([app()]);
});
afterEach(() => {
  vi.clearAllMocks();
  tracesSwitchStore.setState({ state: 'unknown' });
});

describe('the words and the filters of the traces', () => {
  it('names an act, known or not, and an opinion', () => {
    expect(provaLine(listedTrace())).toBe('Atto giudiziario: appello penale');
    expect(provaLine(opinion)).toBe('Parere motivato');
    expect(attoLabel('ricorso_tar')).toBe('Ricorso al TAR');
  });
  it('finds every word typed, in any order, without accents', () => {
    const none = { q: '', materia: '', prova: '', anno: '' };
    const eviction = listedTrace({ id: 't3', sottoTipoAtto: 'intimazione_sfratto_morosita' });
    expect(filterTraces([opinion, eviction], { ...none, q: 'morosita 2008' })).toEqual([eviction]);
    expect(filterTraces([opinion, eviction], { ...none, anno: '2009', prova: 'PARERE_MOTIVATO' })).toEqual([opinion]);
  });
});

describe('the sessions of the filter', () => {
  it('lists the sessions with traces, and those with no written test with their note, newest first', () => {
    expect(sessionsOf([opinion, listedTrace()], NO_WRITTEN)).toEqual([
      { sessione: 2022, nota: 'Nessuna prova scritta (orale rafforzato)' },
      { sessione: 2021, nota: 'Nessuna prova scritta (orale rafforzato)' },
      { sessione: 2020, nota: 'Nessuna prova scritta (orale rafforzato)' },
      { sessione: 2009, nota: null },
      { sessione: 2008, nota: null },
    ]);
  });
});

describe('«Tracce d’esame»', () => {
  it('says which sessions had no written test, and offers them in the filter only as a note', async () => {
    renderAt('/learn/tracce');
    expect(await screen.findByText('Sessioni 2022, 2021 e 2020: nessuna prova scritta (orale rafforzato), quindi nessuna traccia.')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Sessione 2021: nessuna prova scritta (orale rafforzato)' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Sessione 2009' })).toBeEnabled();
  });
  it('marks a text from a third-party collection on its row, with the collection', async () => {
    vi.mocked(tracceService.list).mockResolvedValueOnce({ tracce: [listedTrace({ origine: fromThirdParty })], sessioniSenzaScritto: [] });
    renderAt('/learn/tracce');
    expect(await screen.findByText(`${AVVISO} ([PROVA] Raccolta)`)).toBeInTheDocument();
  });
  it('lists the traces and keeps the filters in the address', async () => {
    renderAt('/learn/tracce');
    expect(await screen.findByText('2 tracce')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Materia' }), 'DIRITTO_CIVILE');
    expect(screen.getByText('1 traccia')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /civile — parere 1/ })).toHaveAttribute('href', '/learn/tracce/t2');
    expect(screen.getByTestId('where')).toHaveTextContent('/learn/tracce?materia=DIRITTO_CIVILE');
  });
  it('says what the search reads when nothing answers, and takes the filters away', async () => {
    renderAt('/learn/tracce?q=usucapione');
    expect(await screen.findByText(/non il testo delle tracce/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Togli i filtri' }));
    expect(screen.getByText('2 tracce')).toBeInTheDocument();
  });
  it('says a failed read, with «Riprova»', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(tracceService.list).mockRejectedValueOnce({ status: 500 });
    renderAt('/learn/tracce');
    await userEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('2 tracce')).toBeInTheDocument();
  });
  it('goes back to Oggi when the server answers 404: the switch is off', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(tracceService.list).mockRejectedValueOnce({ status: 404 });
    renderAt('/learn/tracce');
    await vi.waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/learn/ripasso'));
  });
});

describe('a trace', () => {
  it('draws the text character for character, the origin and the conditions', async () => {
    renderAt('/learn/tracce/t1');
    expect((await screen.findByTestId('traccia-testo')).textContent).toBe(trace().testoTraccia);
    expect(screen.getByText('Fonte: Ministero della giustizia, sessione 2008')).toBeInTheDocument();
    expect(screen.getByText('7 ore')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('diritto vigente');
  });
  it('warns that a third party’s text is not checked against the official one, and links the collection', async () => {
    vi.mocked(tracceService.get).mockResolvedValueOnce(trace({ origine: fromThirdParty }));
    renderAt('/learn/tracce/t1');
    expect(await screen.findByText('Fonte: Esame di avvocato, sessione 2015')).toBeInTheDocument();
    const warning = screen.getAllByRole('note').find((note) => note.textContent?.includes(AVVISO));
    expect(warning).toHaveTextContent(`${AVVISO}. Preso da [PROVA] Raccolta.`);
    const link = screen.getByRole('link', { name: '[PROVA] Raccolta' });
    expect(link).toHaveAttribute('href', 'https://example.test/raccolta');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
  it('never draws a collection’s address that is not a web page as a link', async () => {
    vi.mocked(tracceService.get).mockResolvedValueOnce(trace({ origine: { ...fromThirdParty, raccolta: { nome: '[PROVA] Raccolta', url: 'javascript:alert(1)' } } }));
    renderAt('/learn/tracce/t1');
    expect(await screen.findByText(/Preso da \[PROVA\] Raccolta\./)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '[PROVA] Raccolta' })).toBeNull();
  });
  it('links the Ministry’s collection from the source of an official text', async () => {
    vi.mocked(tracceService.get).mockResolvedValueOnce(
      trace({ origine: { ...trace().origine, raccolta: { nome: null, url: 'https://example.test/ministero' }, avviso: null } }),
    );
    renderAt('/learn/tracce/t1');
    expect(await screen.findByRole('link', { name: 'Ministero della giustizia, sessione 2008' })).toHaveAttribute('href', 'https://example.test/ministero');
  });
  it('gives the sentence for the connected application', async () => {
    renderAt('/learn/tracce/t1');
    expect(await screen.findByText(correctionSentence(trace()))).toBeInTheDocument();
    expect(await screen.findByText(/è collegata e può leggere le tracce/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Collega la tua IA' })).toBeNull();
  });
  it('a desktop app is no AI application, and one without the scope is told so', async () => {
    vi.mocked(connectionsService.listConnectedApps).mockResolvedValueOnce([app({ kind: 'desktop' })]);
    const { unmount } = renderAt('/learn/tracce/t1');
    expect(await screen.findByText('Non hai ancora collegato un’app AI a LexCraft.')).toBeInTheDocument();
    unmount();
    vi.mocked(connectionsService.listConnectedApps).mockResolvedValueOnce([app({ scopes: ['dossier:read'] })]);
    renderAt('/learn/tracce/t1');
    expect(await screen.findByText(/non ha ancora il permesso/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Collega la tua IA' })).toHaveAttribute('href', '/collega-app');
  });
  it('says a trace that is not there', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(tracceService.get).mockRejectedValueOnce({ status: 404 });
    renderAt('/learn/tracce/nope');
    expect(await screen.findByRole('link', { name: 'Torna alle tracce' })).toBeInTheDocument();
  });
});

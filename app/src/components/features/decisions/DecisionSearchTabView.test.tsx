import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { SearchDecisionsAnswer } from '../../../types/decisions';

vi.mock('../../../services/decisionSearchService');
import { searchDecisions } from '../../../services/decisionSearchService';
import { DecisionSearchTabView } from './DecisionSearchTabView';
import { clearDecisionSearchCache } from '../../../utils/decisionSearchCache';

const NORMA = { tipo_atto: 'codice civile', numero_articolo: '2043' };
const EMPTY: SearchDecisionsAnswer = { esito: 'risultati', totale: 0, pagina: 1, modo: 'testo', archivio: 'civile', archivio_dal: '2021-01-04', decisioni: [] };
const searchMock = vi.mocked(searchDecisions);
const Wrapper = ({ children }: { children: React.ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

beforeEach(() => {
  searchMock.mockReset();
  searchMock.mockResolvedValue(EMPTY);
});

describe('DecisionSearchTabView', () => {
  it('in a titled host leaves the topic to the host\'s title', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" hostTitle="Tema: danno ingiusto" query={{ tema: 'danno ingiusto' }} /></Wrapper>);
    expect(screen.queryByRole('heading', { name: 'Tema: danno ingiusto' })).toBeNull();
    await screen.findAllByText(/Nessuna decisione/);
  });

  it('keeps its heading under a host titled otherwise (a window restored with an older label)', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" hostTitle="Ricerca per tema" query={{ tema: 'danno ingiusto' }} /></Wrapper>);
    expect(screen.getByRole('heading', { name: 'Tema: danno ingiusto' })).toBeInTheDocument();
    await screen.findAllByText(/Nessuna decisione/);
  });

  it('names the topic, the article and the limits', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno ingiusto', norma: NORMA, normaLabel: 'art. 2043 c.c.' }} /></Wrapper>);
    expect(screen.getByRole('heading', { name: 'Tema: danno ingiusto' })).toBeInTheDocument();
    expect(screen.getByText('e art. 2043 c.c.')).toBeInTheDocument();
    expect(screen.getByText('Le parole come sono scritte.')).toBeInTheDocument();
    // one group per court (G-736), each with its limits
    expect(screen.getByRole('heading', { name: /Cassazione · archivio pubblico, ultimi cinque anni/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Corte costituzionale · dati aperti, dal 1956/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Giustizia amministrativa · Consiglio di Stato e TAR, dal portale/ })).toBeInTheDocument();
    // the administrative courts by words only, never with the article (core #899)
    expect(searchMock.mock.calls.find(([q]) => q.corte === 'giustizia_amministrativa')?.[0]).toEqual(
      expect.objectContaining({ tema: 'danno ingiusto', corte: 'giustizia_amministrativa', norma: undefined }));
    await screen.findAllByText(/Nessuna decisione/);
  });

  it('«Solo il tema» asks again without the article', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno ingiusto', norma: NORMA, normaLabel: 'art. 2043 c.c.' }} /></Wrapper>);
    await screen.findAllByText(/Nessuna decisione/);
    const cass = () => searchMock.mock.calls.filter(([q]) => !q.corte);
    expect(cass()[0][0]).toMatchObject({ norma: NORMA, tema: 'danno ingiusto' });
    // the Corte costituzionale by words only, never with the article
    expect(searchMock.mock.calls.find(([q]) => q.corte === 'corte_costituzionale')?.[0]).toEqual(
      expect.objectContaining({ tema: 'danno ingiusto', corte: 'corte_costituzionale', norma: undefined }));
    const toggle = screen.getByRole('button', { name: 'Solo il tema' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await vi.waitFor(() => expect(cass()).toHaveLength(2));
    expect(cass()[1][0]).toMatchObject({ norma: undefined, tema: 'danno ingiusto' });
    expect(screen.queryByText('e art. 2043 c.c.')).toBeNull();
  });

  it('a court switched off is not asked; the mask (form or expert syntax) replaces the topic in every court', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno' }} /></Wrapper>);
    await screen.findAllByText(/Nessuna decisione/);
    await userEvent.click(screen.getByRole('button', { name: 'Corte costituzionale' }));
    expect(screen.queryByRole('heading', { name: /Corte costituzionale · / })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Corte costituzionale' }));
    await userEvent.click(screen.getByRole('button', { name: 'Maschera di ricerca' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Oppure scrivila/ }), 'danno -penale "perdita di chance"');
    await userEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    const maschera = { tutte: 'danno', frase: 'perdita di chance', nessuna: 'penale' };
    await vi.waitFor(() => expect(searchMock.mock.calls.some(([q]) => q.maschera && q.corte === 'corte_costituzionale')).toBe(true));
    expect(searchMock.mock.calls.find(([q]) => q.maschera && !q.corte)?.[0]).toMatchObject({ maschera, tema: undefined });
    expect(screen.getByText('Maschera: danno "perdita di chance" -penale')).toBeInTheDocument();
  });

  it('reads typographic quotes as a phrase, and links its error to the fields', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno' }} /></Wrapper>);
    await userEvent.click(screen.getByRole('button', { name: 'Maschera di ricerca' }));
    const field = screen.getByRole('textbox', { name: /Oppure scrivila/ });
    await userEvent.type(field, '“perdita di chance”');
    await userEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    expect(screen.getByText('Maschera: "perdita di chance"')).toBeInTheDocument();
    await userEvent.clear(field);
    await userEvent.type(field, '-"concorso esterno" usura');
    await userEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    const alert = screen.getByRole('alert');
    expect(field.getAttribute('aria-describedby')).toContain(alert.id);
  });

  it('says in words an expert syntax it cannot send', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno' }} /></Wrapper>);
    await userEvent.click(screen.getByRole('button', { name: 'Maschera di ricerca' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Oppure scrivila/ }), '-penale');
    await userEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Serve almeno una parola da trovare');
  });

  it('has no switch for a topic alone', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'perdita di chance' }} /></Wrapper>);
    await screen.findAllByText(/Nessuna decisione/);
    expect(screen.queryByRole('button', { name: 'Solo il tema' })).toBeNull();
  });
});

beforeEach(() => clearDecisionSearchCache());

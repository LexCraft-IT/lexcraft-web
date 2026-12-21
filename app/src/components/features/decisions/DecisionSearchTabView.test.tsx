import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { SearchDecisionsAnswer } from '../../../types/decisions';

vi.mock('../../../services/decisionSearchService');
vi.mock('../../../services/measureService');
vi.mock('../../../services/rassegneService');
import { searchDecisions } from '../../../services/decisionSearchService';
import { searchMeasures } from '../../../services/measureService';
import { searchRassegne } from '../../../services/rassegneService';
import { DecisionSearchTabView } from './DecisionSearchTabView';
import { clearDecisionSearchCache } from '../../../utils/decisionSearchCache';

const NORMA = { tipo_atto: 'codice civile', numero_articolo: '2043' };
const EMPTY: SearchDecisionsAnswer = { esito: 'risultati', totale: 0, pagina: 1, modo: 'testo', archivio: 'civile', archivio_dal: '2021-01-04', decisioni: [] };
const searchMock = vi.mocked(searchDecisions);
const measuresMock = vi.mocked(searchMeasures);
const rassegneMock = vi.mocked(searchRassegne);
const Wrapper = ({ children }: { children: React.ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

beforeEach(() => {
  searchMock.mockReset();
  searchMock.mockResolvedValue(EMPTY);
  measuresMock.mockReset();
  measuresMock.mockImplementation(async (q) => ({ esito: 'risultati', autorita: q.autorita, pagina: 1, per_pagina: 20, totale: 0, risultati: [], tipi: [] }));
  rassegneMock.mockReset();
  rassegneMock.mockResolvedValue({ total: 0, volumi: 12, archivi: [], anni: [], items: [], next_cursor: null });
});

describe('DecisionSearchTabView', () => {
  it('in a titled host does not say «Tema: …» again: the page is titled by the words', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" hostTitle="Tema: danno ingiusto" query={{ tema: 'danno ingiusto' }} /></Wrapper>);
    expect(screen.queryByRole('heading', { name: 'Tema: danno ingiusto' })).toBeNull();
    await screen.findAllByText(/Nessuna decisione/);
  });

  it('keeps its heading under a host titled otherwise (a window restored with an older label)', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" hostTitle="Ricerca per tema" query={{ tema: 'danno ingiusto' }} /></Wrapper>);
    expect(screen.getByRole('heading', { name: 'danno ingiusto' })).toBeInTheDocument();
    await screen.findAllByText(/Nessuna decisione/);
  });

  it('names the topic, the article and the limits', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno ingiusto', norma: NORMA, normaLabel: 'art. 2043 c.c.' }} /></Wrapper>);
    // Rifinitura 2: a frontispiece, «Tema» over the words, what they are searched as under them
    expect(screen.getByRole('heading', { name: 'danno ingiusto' })).toBeInTheDocument();
    expect(screen.getByText(/Le parole come sono scritte · e art\. 2043 c\.c\./)).toBeInTheDocument();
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
    const toggle = () => screen.getByRole('button', { name: /^Corte cost\./ });
    await userEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('heading', { name: /Corte costituzionale · / })).toBeNull();
    await userEvent.click(toggle());
    await userEvent.click(screen.getByRole('button', { name: 'Maschera di ricerca' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Oppure scrivila/ }), 'danno -penale "perdita di chance"');
    await userEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    const maschera = { tutte: 'danno', frase: 'perdita di chance', nessuna: 'penale' };
    await vi.waitFor(() => expect(searchMock.mock.calls.some(([q]) => q.maschera && q.corte === 'corte_costituzionale')).toBe(true));
    expect(searchMock.mock.calls.find(([q]) => q.maschera && !q.corte)?.[0]).toMatchObject({ maschera, tema: undefined });
    expect(screen.getByText(/maschera: danno "perdita di chance" -penale/)).toBeInTheDocument();
  });

  it('reads typographic quotes as a phrase, and links its error to the fields', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno' }} /></Wrapper>);
    await userEvent.click(screen.getByRole('button', { name: 'Maschera di ricerca' }));
    const field = screen.getByRole('textbox', { name: /Oppure scrivila/ });
    await userEvent.type(field, '“perdita di chance”');
    await userEvent.click(screen.getByRole('button', { name: 'Cerca' }));
    expect(screen.getByText(/maschera: "perdita di chance"/)).toBeInTheDocument();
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

  it('searches every source by words: the courts, the ECtHR, the authorities and the reviews (C5)', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'perdita di chance' }} /></Wrapper>);
    await screen.findAllByText(/Nessuna decisione/);
    expect(searchMock.mock.calls.map(([q]) => q.corte ?? 'cassazione').sort()).toEqual(
      ['cassazione', 'corte_costituzionale', 'corte_edu', 'giustizia_amministrativa']);
    await vi.waitFor(() => expect(measuresMock.mock.calls.map(([q]) => q.autorita).sort()).toEqual(['consob', 'garante_privacy']));
    expect(measuresMock.mock.calls[0][0]).toMatchObject({ q: 'perdita di chance', pagina: 1 });
    await vi.waitFor(() => expect(rassegneMock).toHaveBeenCalledWith(expect.objectContaining({ q: 'perdita di chance', ordine: 'desc' })));
    expect(screen.getByRole('heading', { name: /Corte europea dei diritti dell’uomo · .*HUDOC/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Rassegne del Massimario/ })).toBeInTheDocument();
    // the Court of Justice has no search by words: said, not left out silently
    expect(screen.getByText(/Corte di giustizia UE: non si cerca per parole/)).toBeInTheDocument();
  });

  it('shows each source\'s count on its toggle, and says what to try when every one finds nothing', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'perdita di chance' }} /></Wrapper>);
    expect(await screen.findByText('Nessun risultato in nessuna fonte.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Cassazione/ })).toHaveTextContent(/^Cassazione.*0$/);
  });

  it('sends the years chosen to every source that takes them', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'danno' }} /></Wrapper>);
    await screen.findAllByText(/Nessuna decisione/);
    await userEvent.type(screen.getByRole('textbox', { name: 'Dall’anno' }), '2022');
    await vi.waitFor(() => expect(rassegneMock).toHaveBeenCalledWith(expect.objectContaining({ anno_dal: 2022 })));
    await vi.waitFor(() => expect(measuresMock).toHaveBeenCalledWith(expect.objectContaining({ dal: '2022-01-01' })));
    await vi.waitFor(() => expect(searchMock.mock.calls.some(([q, , , anni]) => q.corte === 'corte_edu' && anni?.dal === 2022)).toBe(true));
  });

  it('has no switch for a topic alone', async () => {
    render(<Wrapper><DecisionSearchTabView tabId="t" query={{ tema: 'perdita di chance' }} /></Wrapper>);
    await screen.findAllByText(/Nessuna decisione/);
    expect(screen.queryByRole('button', { name: 'Solo il tema' })).toBeNull();
  });
});

beforeEach(() => clearDecisionSearchCache());

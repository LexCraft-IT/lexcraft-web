import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../../../services/comunitaService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/comunitaService')>()),
  comunitaService: { list: vi.fn(), get: vi.fn(), vote: vi.fn(), report: vi.fn(), add: vi.fn(), remove: vi.fn() },
}));

import { comunitaService } from '../../../services/comunitaService';
import type { SchedaPubblica } from '../../../types/comunita';
import { CommunityView } from './CommunityView';

const list = vi.mocked(comunitaService.list);
const get = vi.mocked(comunitaService.get);
const vote = vi.mocked(comunitaService.vote);
const report = vi.mocked(comunitaService.report);
const add = vi.mocked(comunitaService.add);
const remove = vi.mocked(comunitaService.remove);

const CIVILE_URN = 'urn:nir:stato:regio.decreto:1942-03-16;262:2~art1453';

const card = (id: string, extra: Partial<SchedaPubblica> = {}): SchedaPubblica => ({
  id, materia: 'DIRITTO_CIVILE', istituto: 'Risoluzione per inadempimento', tipo: 'ISTITUTO_DEFINIZIONE',
  domanda: `Domanda ${id}?`, risposta: `Risposta ${id}.`, spiegazione: null, stato: 'PROPOSTA_COMMUNITY',
  createdAt: '2026-12-05T10:00:00Z', updatedAt: '2026-12-05T10:00:00Z', origine: null,
  ancore: [{ normaKey: 'codice_civile', articleId: 'art_1453', urn: CIVILE_URN, isPrimary: true }],
  autore: { id: 'u2', name: 'Maria Rossi', identity: 'real_name', qualification: 'Avvocata', score: null },
  licenza: 'CC BY 4.0', punteggio: 3, mioVoto: 0, aggiunta: false, mia: false,
  ...extra,
});

const page = (cards: SchedaPubblica[], nextOffset: number | null = null) => ({ cards, nextOffset });

/** jsdom has no viewport: the phone's layout is the default, the desktop's is chosen here. */
function setDesktop(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches, media: query, onchange: null, addListener: () => {}, removeListener: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function renderView(path = '/learn/comunita') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/learn/comunita" element={<CommunityView />} />
        <Route path="/learn/comunita/:id" element={<CommunityView />} />
        <Route path="/learn/schede" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  setDesktop(true);
  for (const mock of [list, get, vote, report, add, remove]) mock.mockReset();
  list.mockResolvedValue(page([]));
});

afterEach(() => setDesktop(false));

describe('«Schede della comunità», the list', () => {
  it('draws each card as a tile: its question, state, subject, author with qualification and score', async () => {
    list.mockResolvedValue(page([
      card('c1', { punteggio: 5 }),
      card('c2', { stato: 'VALIDATA', autore: { id: 'u3', name: 'luigi', identity: 'username', qualification: null, score: null }, punteggio: -1 }),
    ]));
    renderView();
    const first = (await screen.findByText('Domanda c1?')).closest('a')!;
    expect(first).toHaveAttribute('href', '/learn/comunita/c1');
    expect(within(first).getByText('Proposta')).toBeInTheDocument();
    expect(within(first).getByText('Diritto civile')).toBeInTheDocument();
    expect(within(first).getByText('Maria Rossi · Avvocata')).toBeInTheDocument();
    expect(first).toHaveTextContent('5');
    const second = screen.getByText('Domanda c2?').closest('a')!;
    expect(within(second).getByText('Validata')).toBeInTheDocument();
    expect(within(second).getByText('luigi')).toBeInTheDocument();
    expect(second).toHaveTextContent('-1');
  });

  it('never shows the words a fill-in-the-blank card asks for, and says «autore non indicato» when the server hides the name', async () => {
    list.mockResolvedValue(page([card('c1', {
      formato: 'COMPLETAMENTO', domanda: 'Il contratto si risolve per [[inadempimento]] grave.', risposta: 'Il contratto si risolve per inadempimento grave.',
      autore: { id: null, name: 'qualcuno', identity: 'hidden', qualification: null, score: null },
    })]));
    renderView();
    const tile = (await screen.findByText('Il contratto si risolve per … grave.')).closest('a')!;
    expect(tile).not.toHaveTextContent('inadempimento');
    expect(within(tile).getByText('autore non indicato')).toBeInTheDocument();
    expect(tile).not.toHaveTextContent('qualcuno');
  });

  it('asks for the recent ones, with no other filter, to begin with', async () => {
    renderView();
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(list).toHaveBeenLastCalledWith({ ordine: 'recenti' });
  });

  it('builds the query from the filters: subject, format, state, order, and the search once it settles', async () => {
    const user = userEvent.setup();
    renderView();
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Materia' }), 'DIRITTO_PENALE');
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ materia: 'DIRITTO_PENALE', ordine: 'recenti' })));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Formato' }), 'VERO_FALSO');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stato' }), 'validata');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordine' }), 'votate');
    await user.type(screen.getByRole('searchbox', { name: 'Cerca nelle schede della comunità' }), 'diffida');
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ materia: 'DIRITTO_PENALE', formato: 'VERO_FALSO', stato: 'validata', ordine: 'votate', q: 'diffida' }));
  });

  it('offers «Recenti» and «Più utili» as the order', async () => {
    renderView();
    const order = await screen.findByRole('combobox', { name: 'Ordine' });
    expect(within(order).getAllByRole('option').map((o) => o.textContent)).toEqual(['Recenti', 'Più utili']);
  });

  it('pages with «Carica altre» by the server\'s next offset, and stops when there is none', async () => {
    const user = userEvent.setup();
    list.mockResolvedValueOnce(page([card('c1')], 20));
    renderView();
    await screen.findByText('Domanda c1?');
    list.mockResolvedValueOnce(page([card('c2')], null));
    await user.click(screen.getByRole('button', { name: 'Carica altre' }));
    await screen.findByText('Domanda c2?');
    expect(list).toHaveBeenLastCalledWith({ ordine: 'recenti', offset: 20 });
    expect(screen.getByText('Domanda c1?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Carica altre' })).not.toBeInTheDocument();
  });

  it('invites to write a card when there is none, leading to the form of «Le mie schede»', async () => {
    renderView();
    expect(await screen.findByText('Nessuna scheda della comunità, per ora.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Scrivi una scheda' })).toHaveAttribute('href', '/learn/schede?nuova=1');
  });

  it('says no card matches a filter, with a way to clear it, instead of the invitation', async () => {
    const user = userEvent.setup();
    renderView();
    await screen.findByText('Nessuna scheda della comunità, per ora.');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stato' }), 'validata');
    expect(await screen.findByText('Nessuna scheda con questi filtri.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Scrivi una scheda' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Azzera i filtri' }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ ordine: 'recenti' }));
  });

  it('says so, with «Riprova», when the list cannot be read', async () => {
    const user = userEvent.setup();
    list.mockRejectedValueOnce({ status: 500 });
    renderView();
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere le schede della comunità.');
    list.mockResolvedValueOnce(page([card('c1')]));
    await user.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Domanda c1?')).toBeInTheDocument();
  });
});

describe('«Schede della comunità», a card open', () => {
  const open = async (c: SchedaPubblica) => {
    list.mockResolvedValue(page([c]));
    renderView(`/learn/comunita/${c.id}`);
    return within(await screen.findByRole('article', { name: 'Scheda della comunità' }));
  };

  it('reads a card the list does not hold by its id, and says when it is not there any more', async () => {
    list.mockResolvedValue(page([card('c1')]));
    get.mockResolvedValueOnce(card('zz', { domanda: 'Quella nascosta?' }));
    renderView('/learn/comunita/zz');
    expect(await screen.findByRole('heading', { level: 3, name: 'Quella nascosta?' })).toBeInTheDocument();
  });

  it('says the card is gone when its id answers nothing', async () => {
    get.mockRejectedValueOnce({ status: 404 });
    renderView('/learn/comunita/zz');
    expect(await screen.findByText('Questa scheda non c’è più.')).toBeInTheDocument();
  });

  it('shows the whole card: answer, true/false, decisions, and the licence in small print with its link', async () => {
    const detail = await open(card('c1', {
      formato: 'VERO_FALSO', vero: false, domanda: 'La diffida è sempre necessaria.', risposta: 'No: basta la domanda giudiziale.',
      sentenze: [{ decisionKey: 'k', etichetta: 'Cass. civ., n. 31310/2024' }],
    }));
    expect(detail.getByRole('heading', { level: 3, name: 'La diffida è sempre necessaria.' })).toBeInTheDocument();
    expect(detail.getByText('Falso')).toBeInTheDocument();
    expect(detail.getByText('No: basta la domanda giudiziale.')).toBeInTheDocument();
    expect(detail.getByText('Cass. civ., n. 31310/2024')).toBeInTheDocument();
    expect(detail.getByText('Scheda di Maria Rossi · Avvocata')).toBeInTheDocument();
    expect(detail.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/deed.it');
  });

  it('links a card proposed under the first notice to its own licence', async () => {
    const detail = await open(card('c1', { licenza: 'CC BY-SA 4.0' }));
    expect(detail.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0/deed.it');
  });

  it('writes no licence when the server knows none, and «Autore non indicato» when the name is hidden', async () => {
    const detail = await open(card('c1', { licenza: null, autore: { id: null, name: 'x', identity: 'hidden', qualification: null, score: null } }));
    expect(detail.queryByText(/Licenza/)).not.toBeInTheDocument();
    expect(detail.getByText('Autore non indicato')).toBeInTheDocument();
  });

  it('votes «Utile» at once, sends 1, keeps the server\'s score, and takes the vote back with 0', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1', { punteggio: 3 }));
    const useful = detail.getByRole('button', { name: 'Utile' });
    expect(useful).toHaveAttribute('aria-pressed', 'false');
    vote.mockResolvedValueOnce({ punteggio: 4, mioVoto: 1 });
    await user.click(useful);
    await waitFor(() => expect(useful).toHaveAttribute('aria-pressed', 'true'));
    expect(vote).toHaveBeenLastCalledWith('c1', 1);
    expect(detail.getByText('Punteggio:')).toHaveTextContent('Punteggio: 4');
    // Pressed again, it is taken back.
    vote.mockResolvedValueOnce({ punteggio: 3, mioVoto: 0 });
    await user.click(useful);
    await waitFor(() => expect(useful).toHaveAttribute('aria-pressed', 'false'));
    expect(vote).toHaveBeenLastCalledWith('c1', 0);
    expect(detail.getByText('Punteggio:')).toHaveTextContent('Punteggio: 3');
  });

  it('turns an «Utile» into a «Non utile» in one vote: the score moves by two', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1', { punteggio: 4, mioVoto: 1 }));
    let answer: (value: { punteggio: number; mioVoto: -1 | 0 | 1 }) => void = () => {};
    vote.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
    await user.click(detail.getByRole('button', { name: 'Non utile' }));
    // Optimistic: before the answer the page already shows the change.
    expect(detail.getByRole('button', { name: 'Non utile' })).toHaveAttribute('aria-pressed', 'true');
    expect(detail.getByRole('button', { name: 'Utile' })).toHaveAttribute('aria-pressed', 'false');
    expect(detail.getByText('Punteggio:')).toHaveTextContent('Punteggio: 2');
    answer({ punteggio: 2, mioVoto: -1 });
    expect(vote).toHaveBeenCalledWith('c1', -1);
  });

  it('puts the vote back and says the server\'s words when the vote is refused (the day\'s limit)', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1', { punteggio: 3 }));
    vote.mockRejectedValueOnce({ status: 429, message: 'Troppe richieste in poco tempo. Riprova più tardi.', data: { detail: 'Hai votato 300 volte nelle ultime 24 ore: riprova più tardi.' } });
    await user.click(detail.getByRole('button', { name: 'Utile' }));
    expect(await detail.findByRole('alert')).toHaveTextContent('Hai votato 300 volte nelle ultime 24 ore: riprova più tardi.');
    expect(detail.getByRole('button', { name: 'Utile' })).toHaveAttribute('aria-pressed', 'false');
    expect(detail.getByText('Punteggio:')).toHaveTextContent('Punteggio: 3');
  });

  it('sends one vote however many times it is clicked before the answer', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1'));
    let answer: (value: { punteggio: number; mioVoto: -1 | 0 | 1 }) => void = () => {};
    vote.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
    const useful = detail.getByRole('button', { name: 'Utile' });
    await user.click(useful);
    await user.click(useful);
    answer({ punteggio: 4, mioVoto: 1 });
    await waitFor(() => expect(useful).toHaveAttribute('aria-pressed', 'true'));
    expect(vote).toHaveBeenCalledTimes(1);
  });

  it('keeps the list\'s tile in step with a vote, beside the open card', async () => {
    const user = userEvent.setup();
    list.mockResolvedValue(page([card('c1', { punteggio: 3 })]));
    renderView('/learn/comunita/c1');
    const detail = within(await screen.findByRole('article', { name: 'Scheda della comunità' }));
    vote.mockResolvedValueOnce({ punteggio: 4, mioVoto: 1 });
    await user.click(detail.getByRole('button', { name: 'Utile' }));
    await waitFor(() => expect(screen.getByRole('link', { name: /Domanda c1\?/ })).toHaveTextContent('4'));
  });

  it('adds the card to the reader\'s review and takes it out again', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1'));
    add.mockResolvedValueOnce(undefined);
    await user.click(detail.getByRole('button', { name: 'Aggiungi al mio ripasso' }));
    expect(await detail.findByRole('button', { name: 'Nel mio ripasso' })).toBeInTheDocument();
    expect(add).toHaveBeenCalledWith('c1');
    remove.mockResolvedValueOnce(undefined);
    await user.click(detail.getByRole('button', { name: 'Nel mio ripasso' }));
    expect(await detail.findByRole('button', { name: 'Aggiungi al mio ripasso' })).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith('c1');
  });

  it('puts the addition back, and says why, when the server refuses it', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1'));
    add.mockRejectedValueOnce({ status: 409, message: 'm', data: { detail: 'Non puoi aggiungere una tua scheda.' } });
    await user.click(detail.getByRole('button', { name: 'Aggiungi al mio ripasso' }));
    expect(await detail.findByRole('alert')).toHaveTextContent('Non puoi aggiungere una tua scheda.');
    expect(detail.getByRole('button', { name: 'Aggiungi al mio ripasso' })).toBeInTheDocument();
  });

  it('reports with the reason chosen from the Forum\'s list, and says it went to the moderators', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1'));
    report.mockResolvedValueOnce(undefined);
    await user.click(detail.getByRole('button', { name: 'Segnala la scheda' }));
    // Nothing is sent by opening the question.
    expect(report).not.toHaveBeenCalled();
    await user.selectOptions(detail.getByRole('combobox', { name: 'Motivo' }), 'dati_personali');
    await user.type(detail.getByRole('textbox', { name: /Dettagli/ }), 'Contiene il nome di un cliente');
    await user.click(detail.getByRole('button', { name: 'Segnala' }));
    await waitFor(() => expect(report).toHaveBeenCalledWith('c1', 'dati_personali', 'Contiene il nome di un cliente'));
    expect(await detail.findByText('Segnalazione inviata ai moderatori.')).toBeInTheDocument();
  });

  it('keeps the question open and says the server\'s words when the report is refused (already reported)', async () => {
    const user = userEvent.setup();
    const detail = await open(card('c1'));
    report.mockRejectedValueOnce({ status: 409, message: 'm', data: { detail: 'Hai già segnalato questa scheda.' } });
    await user.click(detail.getByRole('button', { name: 'Segnala la scheda' }));
    await user.selectOptions(detail.getByRole('combobox', { name: 'Motivo' }), 'spam');
    await user.click(detail.getByRole('button', { name: 'Segnala' }));
    expect(await detail.findByRole('alert')).toHaveTextContent('Hai già segnalato questa scheda.');
    expect(detail.getByRole('combobox', { name: 'Motivo' })).toBeInTheDocument();
  });

  it('offers one\'s own card no vote, no addition and no report: only its score', async () => {
    const detail = await open(card('c1', { mia: true, punteggio: 6 }));
    for (const name of ['Utile', 'Non utile', 'Aggiungi al mio ripasso', 'Nel mio ripasso', 'Segnala la scheda']) {
      expect(detail.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(detail.getByText(/È una tua scheda/)).toHaveTextContent('Punteggio: 6');
  });

  it('shows the detail alone on a phone, with «Indietro» to the list', async () => {
    setDesktop(false);
    const user = userEvent.setup();
    list.mockResolvedValue(page([card('c1')]));
    renderView('/learn/comunita/c1');
    const detail = within(await screen.findByRole('article', { name: 'Scheda della comunità' }));
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    await user.click(detail.getByRole('button', { name: 'Indietro' }));
    expect(await screen.findByRole('searchbox', { name: 'Cerca nelle schede della comunità' })).toBeInTheDocument();
  });
});

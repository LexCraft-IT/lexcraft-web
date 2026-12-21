import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
const del = vi.fn();
vi.mock('./api', () => ({
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
    put: (...a: unknown[]) => put(...a),
    delete: (...a: unknown[]) => del(...a),
  },
}));

import { comunitaService, explain } from './comunitaService';

beforeEach(() => { vi.clearAllMocks(); });

describe('comunitaService', () => {
  it('lists with the filters set, leaving the undefined and empty ones out of the query', async () => {
    get.mockResolvedValue({ data: { cards: [{ id: 'k1' }], nextOffset: 20 } });
    const page = await comunitaService.list({ materia: 'DIRITTO_PENALE', formato: undefined, q: '', stato: 'validata', ordine: 'votate', offset: 20 });
    expect(page).toEqual({ cards: [{ id: 'k1' }], nextOffset: 20 });
    expect(get).toHaveBeenCalledWith('/lingo/comunita', { params: { materia: 'DIRITTO_PENALE', stato: 'validata', ordine: 'votate', offset: 20 } });
  });

  it('reads one card by its id', async () => {
    get.mockResolvedValue({ data: { id: 'k 1' } });
    expect(await comunitaService.get('k 1')).toEqual({ id: 'k 1' });
    expect(get).toHaveBeenCalledWith('/lingo/comunita/k%201');
  });

  it('votes with the value (0 takes the vote back) and returns the score', async () => {
    put.mockResolvedValue({ data: { punteggio: 4, mioVoto: -1 } });
    expect(await comunitaService.vote('k1', -1)).toEqual({ punteggio: 4, mioVoto: -1 });
    expect(put).toHaveBeenCalledWith('/lingo/comunita/k1/voto', { valore: -1 });
  });

  it('reports with the reason, and the details only when there are some', async () => {
    post.mockResolvedValue({ data: {} });
    await comunitaService.report('k1', 'spam');
    expect(post).toHaveBeenLastCalledWith('/lingo/comunita/k1/segnala', { motivo: 'spam' });
    await comunitaService.report('k1', 'altro', 'Perché sì');
    expect(post).toHaveBeenLastCalledWith('/lingo/comunita/k1/segnala', { motivo: 'altro', dettagli: 'Perché sì' });
  });

  it('adds to and removes from the reader\'s review on the same path', async () => {
    post.mockResolvedValue({ data: { aggiunta: true } });
    del.mockResolvedValue({ data: { aggiunta: false } });
    await comunitaService.add('k1');
    expect(post).toHaveBeenCalledWith('/lingo/comunita/k1/aggiungi');
    await comunitaService.remove('k1');
    expect(del).toHaveBeenCalledWith('/lingo/comunita/k1/aggiungi');
  });
});

describe('explain', () => {
  it('says a 429 or a 409 as the server worded it, not the interceptor\'s generic limit', () => {
    const limit = { status: 429, message: 'Troppe richieste in poco tempo. Riprova più tardi.', data: { detail: 'Hai votato 300 volte nelle ultime 24 ore: riprova più tardi.' } };
    expect(explain(limit, 'x')).toBe('Hai votato 300 volte nelle ultime 24 ore: riprova più tardi.');
    expect(explain({ status: 409, message: 'm', data: { detail: 'Hai già segnalato questa scheda.' } }, 'x')).toBe('Hai già segnalato questa scheda.');
  });

  it('keeps the client\'s words for the generic limiter\'s English answer and for any other failure', () => {
    expect(explain({ status: 429, message: 'Troppe richieste in poco tempo. Riprova più tardi.', data: { detail: 'Too many requests, please try again later' } }, 'x'))
      .toBe('Troppe richieste in poco tempo. Riprova più tardi.');
    expect(explain({ status: 500, message: 'Errore del server. Riprova tra poco.', data: {} }, 'x')).toBe('Errore del server. Riprova tra poco.');
    expect(explain(undefined, 'Non riuscito.')).toBe('Non riuscito.');
  });
});

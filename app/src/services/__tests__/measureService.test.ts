import { beforeEach, describe, expect, it, vi } from 'vitest';

const legalFetch = vi.fn();
vi.mock('../legalFetch', () => ({ legalFetch: (...args: unknown[]) => legalFetch(...args) }));

import { fetchMeasure, searchMeasures } from '../measureService';
import type { FetchMeasureAnswer, MeasureReference, SearchMeasuresAnswer } from '../../types/measures';

const json = (status: number, body: unknown) =>
  ({ status, ok: status < 400, json: async () => body }) as unknown as Response;
const REF: MeasureReference = { autorita: 'garante_privacy', numero: '112', data: '2023-03-30' };

beforeEach(() => legalFetch.mockReset());

describe('fetchMeasure', () => {
  it('posts the reference and hands back the route\'s answer, 404 included', async () => {
    legalFetch.mockResolvedValue(json(404, { esito: 'non_trovata', motivo: 'inesistente' }));
    expect(await fetchMeasure(REF)).toEqual({ esito: 'non_trovata', motivo: 'inesistente' });
    expect(legalFetch).toHaveBeenCalledWith('/fetch_measure', expect.objectContaining({
      method: 'POST', body: JSON.stringify(REF) }));
  });

  it('says that a copy is shown as a copy: the server gives none to who does not', async () => {
    legalFetch.mockResolvedValue(json(404, { esito: 'non_trovata', motivo: 'inesistente' }));
    await fetchMeasure(REF);
    expect(legalFetch.mock.calls[0][1].headers).toMatchObject({ 'Content-Type': 'application/json', 'X-Reserve-Copy': '1' });
  });

  it('a quota refusal is not a missing measure', async () => {
    legalFetch.mockResolvedValue(json(429, { error: 'too many' }));
    expect(await fetchMeasure(REF)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'quota' });
  });

  it('an answer without the route\'s JSON is a source problem, never "not found"', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      legalFetch.mockResolvedValue({ status: 502, ok: false, json: async () => { throw new SyntaxError('html'); } } as unknown as Response);
      expect(await fetchMeasure(REF)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'risposta 502' });
      expect(logged).toHaveBeenCalledWith('fetch_measure: the answer is not JSON', expect.objectContaining({ status: 502 }));
    } finally {
      logged.mockRestore();
    }
  });

  // what comes before the handler (the rate limit, the login gate) or is not its answer
  it.each<[number, unknown]>([
    [401, { error: 'Unauthorized' }],
    [404, { esito: 'sconosciuto' }],
    [200, { esito: 42 }],
    [200, null],
    // an answer of the other route is not this one's
    [200, { esito: 'risultati' }],
    // a name every object has is not one of the answers
    [200, { esito: 'constructor' }],
    [404, { esito: 'toString' }],
  ])('a %i whose body is not one of the route\'s answers is a source problem too', async (status, body) => {
    legalFetch.mockResolvedValue(json(status, body));
    expect(await fetchMeasure(REF)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: `risposta ${status}` });
  });

  it.each<[number, FetchMeasureAnswer]>([
    [200, {
      esito: 'trovata',
      autorita: 'garante_privacy',
      identita: { autorita: 'garante_privacy', numero: '112', data: '2023-03-30' },
      attributi: { docweb: 9870832, tipologia: 'Prescrizioni del Garante' },
      testo: { testo: 'Registro dei provvedimenti n. 112 del 30 marzo 2023' },
      fonte: { nome: 'Garante per la protezione dei dati personali', url: 'https://www.garanteprivacy.it/x' },
    }],
    [200, {
      esito: 'ambigua',
      candidati: [
        { identita: { autorita: 'garante_privacy', numero: '112', data: '2023-03-30' }, attributi: { docweb: 1 } },
        { identita: { autorita: 'garante_privacy', numero: '112', data: '2023-03-31' }, attributi: { docweb: 2 } },
      ],
    }],
    [404, { esito: 'non_trovata', motivo: 'non_verificabile' }],
    [400, { esito: 'richiesta_non_valida', errori: { numero: 'numero non valido' } }],
    [503, { esito: 'fonte_non_raggiungibile', fonte: 'garante_privacy' }],
    [500, { esito: 'errore_interno' }],
  ])('a %i with one of the route\'s own answers is handed back as it is', async (status, body) => {
    legalFetch.mockResolvedValue(json(status, body));
    expect(await fetchMeasure(REF)).toEqual(body);
  });

  it('a 503 online_sign_in is its own «fonte», told apart from a source that is down', async () => {
    const answer = (code: string) => new Response(JSON.stringify({ detail: 'x', code }), { status: 503, headers: { 'content-type': 'application/json' } });
    legalFetch.mockResolvedValueOnce(answer('online_sign_in'));
    expect(await fetchMeasure(REF)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'accesso' });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    legalFetch.mockResolvedValueOnce(answer('network_needed'));
    expect(await fetchMeasure(REF)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'risposta 503' });
    logged.mockRestore();
  });
});

describe('searchMeasures', () => {
  const page: SearchMeasuresAnswer = {
    esito: 'risultati', autorita: 'consob', pagina: 1, per_pagina: 50, totale: 1,
    risultati: [{ titolo: 'Delibera n. 23623', pagina: 'delibera-n-23623', data: '2025-07-02' }],
    tipi: [{ id: 'tutti', nome: 'Tutto il Bollettino' }],
  };

  it('posts what was filled in, never an empty field, and hands back the page', async () => {
    legalFetch.mockResolvedValue(json(200, page));
    expect(await searchMeasures({ autorita: 'consob', q: 'opa', tipo: '', dal: undefined, pagina: 1 })).toEqual(page);
    expect(legalFetch).toHaveBeenCalledWith('/search_measures', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(legalFetch.mock.calls[0][1].body)).toEqual({ autorita: 'consob', q: 'opa', pagina: 1 });
  });

  it('hands back the route\'s refusal and failures as they come, whatever the status', async () => {
    legalFetch.mockResolvedValueOnce(json(400, { esito: 'richiesta_non_valida', errori: { pagina: 'x' } }));
    expect(await searchMeasures({ autorita: 'consob', pagina: 11 })).toEqual({ esito: 'richiesta_non_valida', errori: { pagina: 'x' } });
    legalFetch.mockResolvedValueOnce(json(503, { esito: 'fonte_non_raggiungibile', fonte: 'consob' }));
    expect(await searchMeasures({ autorita: 'consob' })).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'consob' });
  });

  it('a quota refusal, and a body that is not the route\'s, are a source that does not answer', async () => {
    legalFetch.mockResolvedValueOnce(json(429, { error: 'too many' }));
    expect(await searchMeasures({ autorita: 'consob' })).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'quota' });
    legalFetch.mockResolvedValueOnce(json(502, { esito: 'trovata' }));
    expect(await searchMeasures({ autorita: 'consob' })).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'risposta 502' });
  });
});

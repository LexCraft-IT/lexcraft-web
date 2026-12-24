import { describe, expect, it } from 'vitest';
import { problemFromAnswer, problemFromError, problemFromResponse, SourceProblemError } from './sourceProblem';

const CC_20433 = { act_type: 'codice civile', article: '20433' };

describe('problemFromAnswer', () => {
  it('names the article that is not in its act (C1)', () => {
    const problem = problemFromAnswer(404, { error: 'Articolo 20433 non presente in codice civile 1942-03-16, n. 262', code: 'article_not_in_act' }, CC_20433);
    expect(problem.kind).toBe('article_not_in_act');
    expect(problem.title).toBe('Il codice civile non ha un art. 20433');
    expect(problem.reason).not.toMatch(/1942-03-16/);
    expect(problem.retry).toBe(false);
  });

  it('reads an older core, with no code, by its message', () => {
    expect(problemFromAnswer(404, { error: 'Articolo 2043 non presente in codice di procedura civile' }, { act_type: 'codice di procedura civile', article: '2043' }).title)
      .toBe('Il codice di procedura civile non ha un art. 2043');
  });

  it('says the last article and the nearest one when the core gives them (C1, contract 2.1.0)', () => {
    const problem = problemFromAnswer(404, { code: 'article_not_in_act', error: 'x', last_article: '2969', nearest_article: '2043' }, CC_20433);
    expect(problem.reason).toBe('L’ultimo articolo è il 2969. Controlla il numero.');
    expect(problem.nearestArticle).toBe('2043');
    expect(problemFromAnswer(404, { code: 'article_not_in_act' }, CC_20433)).not.toHaveProperty('nearestArticle');
  });

  it('names a numbered act by its citation, never with an article it cannot know', () => {
    expect(problemFromAnswer(404, { code: 'article_not_in_act' }, { act_type: 'legge', act_number: '40', date: '2004-02-19', article: '99' }).title)
      .toMatch(/non esiste$/);
  });

  it('says «Articolo non trovato» when it does not know what was asked', () => {
    expect(problemFromAnswer(404, { code: 'article_not_in_act', error: 'x' }).title).toBe('Articolo non trovato');
  });

  it('gives the sign-in its own kind, with the app’s words (C2)', () => {
    const problem = problemFromAnswer(503, { code: 'online_sign_in', detail: 'Per cercare, accedi a LexCraft online.' });
    expect(problem).toMatchObject({ kind: 'sign_in', reason: 'Per cercare, accedi a LexCraft online.' });
  });

  it('shows the desktop app’s own reason, never «Errore nella richiesta» (C2, W15)', () => {
    const detail = 'LexCraft online non è ancora raggiungibile da questa app: per leggere le fonti scegli «sul computer» (menu Impostazioni → Fonti).';
    expect(problemFromAnswer(503, { code: 'online_unavailable', detail })).toEqual({ kind: 'app', title: 'Fonti non collegate', reason: detail, retry: false });
    expect(problemFromAnswer(503, { code: 'sources_starting', detail: 'Le fonti si stanno avviando.' }).retry).toBe(true);
  });

  it('says the source does not answer for an empty 403, a 502, a 504 or a 500', () => {
    for (const status of [403, 500, 502, 504]) {
      expect(problemFromAnswer(status, null)).toMatchObject({ kind: 'source_down', title: 'La fonte non risponde', retry: true });
    }
  });

  it('never shows a 500’s own text', () => {
    expect(problemFromAnswer(500, { error: 'Normattiva is down', code: 'internal_error' }).reason).not.toMatch(/Normattiva is down/);
  });

  it('keeps the API’s Italian words for a malformed request and an unreadable index', () => {
    expect(problemFromAnswer(400, { error: 'act_type mancante', code: 'bad_request' })).toMatchObject({ kind: 'bad_request', reason: 'act_type mancante' });
    expect(problemFromAnswer(503, { error: 'Non riesco a leggere ora l’indice', code: 'index_unavailable' }).reason).toBe('Non riesco a leggere ora l’indice');
  });

  it('never shows the text of an error carried by a 200', () => {
    expect(problemFromAnswer(200, { error: 'KeyError: url' })).toMatchObject({ kind: 'source_down', retry: true });
    expect(problemFromAnswer(200, { error: 'KeyError: url' }).reason).not.toMatch(/KeyError/);
  });

  it('says the anonymous reader’s own limit (G-774)', () => {
    expect(problemFromAnswer(429, { code: 'anonymous_limit' })).toMatchObject({ title: 'Limite di lettura senza accesso', retry: false });
  });

  it('asks to wait on a 429', () => {
    expect(problemFromAnswer(429, { error: 'Too Many Requests' })).toMatchObject({ kind: 'rate_limited', retry: true });
  });
});

describe('problemFromResponse', () => {
  it('reads the body from a copy, leaving the original readable', async () => {
    const response = new Response(JSON.stringify({ code: 'article_not_in_act', error: 'x' }), { status: 404 });
    expect((await problemFromResponse(response, CC_20433)).title).toBe('Il codice civile non ha un art. 20433');
    expect(await response.json()).toEqual({ code: 'article_not_in_act', error: 'x' });
  });

  it('reads a body that is not JSON by its status', async () => {
    expect((await problemFromResponse(new Response('', { status: 403 }))).kind).toBe('source_down');
  });
});

describe('problemFromError', () => {
  it('keeps a SourceProblemError’s problem', () => {
    const problem = problemFromAnswer(404, { code: 'article_not_in_act' }, CC_20433);
    expect(problemFromError(new SourceProblemError(problem))).toBe(problem);
  });

  it('reads an axios-shaped failure', () => {
    expect(problemFromError({ status: 503, data: { code: 'network_needed', detail: 'Per questo testo serve la rete.' } }).title).toBe('Serve la rete');
  });

  it('calls a fetch that got no answer «Nessuna risposta»', () => {
    expect(problemFromError(new TypeError('Failed to fetch')).kind).toBe('offline');
  });
});

describe('a source that refuses the API', () => {
  const at = '2026-12-24T11:40:00Z';
  const here = new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

  it('says when to try again and where to read meanwhile', () => {
    const problem = problemFromAnswer(503, { error: 'x', code: 'source_refused', retry_at: at }, { act_type: 'codice civile', article: '1' });
    expect(problem).toMatchObject({ kind: 'source_down', retry: true, official: { url: 'https://www.normattiva.it/' } });
    expect(problem.reason).toContain(`dopo le ${here}`);
    // one article of an answer that came through
    expect(problemFromAnswer(200, { error: 'x', code: 'source_refused' }, { act_type: 'Regolamento UE' }))
      .toMatchObject({ retry: true, official: { label: 'Apri EUR-Lex' } });
  });
});

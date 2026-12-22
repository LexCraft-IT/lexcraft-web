import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../legalFetch');
import { legalFetch as legalFetchReal } from '../legalFetch';
import { searchCorteCostMassime } from '../corteCostMassimeService';

const legalFetch = vi.mocked(legalFetchReal);
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const URN = 'urn:nir:stato:costituzione~art3';
const sent = () => JSON.parse(legalFetch.mock.calls.at(-1)?.[1]?.body as string);

beforeEach(() => legalFetch.mockReset());

describe('searchCorteCostMassime', () => {
  it('posts the article, the page and the role only when one is asked, and hands back the answer', async () => {
    const answer = { esito: 'risultati', urn: URN, totale: 0, massime: [] };
    legalFetch.mockImplementation(async () => json(200, answer));
    expect(await searchCorteCostMassime(URN)).toEqual(answer);
    expect(legalFetch).toHaveBeenCalledWith('/search_corte_cost_massime', expect.objectContaining({ method: 'POST' }));
    expect(sent()).toEqual({ urn: URN, pagina: 1 });
    await searchCorteCostMassime(URN, 2, 'norma');
    expect(sent()).toEqual({ urn: URN, pagina: 2, ruolo: 'norma' });
  });

  it('hands back the route\'s own refusals, and tells the quota and the missing sign-in apart', async () => {
    const preparing = { esito: 'fonte_non_raggiungibile', fonte: 'corte_costituzionale', in_preparazione: true };
    legalFetch.mockResolvedValueOnce(json(503, preparing));
    expect(await searchCorteCostMassime(URN)).toEqual(preparing);
    legalFetch.mockResolvedValueOnce(json(429, { error: 'too many' }));
    expect(await searchCorteCostMassime(URN)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'quota' });
    legalFetch.mockResolvedValueOnce(json(503, { detail: 'x', code: 'online_sign_in' }));
    expect(await searchCorteCostMassime(URN)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'accesso' });
  });

  it('reads an answer that is not the route\'s as a source problem, and rejects when none arrives', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    legalFetch.mockResolvedValueOnce(new Response('<html>', { status: 404 }));
    expect(await searchCorteCostMassime(URN)).toEqual({ esito: 'fonte_non_raggiungibile', fonte: 'risposta 404' });
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
    legalFetch.mockRejectedValueOnce(new TypeError('network'));
    await expect(searchCorteCostMassime(URN)).rejects.toThrow('network');
  });
});

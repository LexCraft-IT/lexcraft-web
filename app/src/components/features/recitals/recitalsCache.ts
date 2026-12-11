import { legalFetch } from '../../../services/legalFetch';
import { isOnlineSignInResponse } from '../../../services/localOnline';
import { responseErrorMessage } from '../../../utils/responseError';
import type { RecitalAct } from '../../../utils/sources/recital';

export interface Recital { number: string; text: string }
export interface Recitals { recitals: Recital[]; url: string | null }

/** The desktop app is not signed in to LexCraft online: not a failure, a panel that signs in. */
export class OnlineSignInNeeded extends Error {}

// One call per act per session, as the act's structure (`actStructureCache`): an empty or a failed answer is never kept.
const cache = new Map<string, Promise<Recitals>>();

async function load(act: RecitalAct): Promise<Recitals> {
  const response = await legalFetch('/fetch_recitals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ act_type: act.tipo_atto, act_number: act.numero_atto, date: act.data }),
  });
  if (!response.ok && await isOnlineSignInResponse(response)) throw new OnlineSignInNeeded();
  if (!response.ok) {
    throw new Error(response.status === 429
      ? 'Hai fatto molte ricerche in poco tempo: riprova tra qualche minuto.'
      : await responseErrorMessage(response, 'I considerando non si sono caricati.'));
  }
  const body = (await response.json()) as { recitals?: unknown; url?: unknown };
  const recitals = Array.isArray(body.recitals)
    ? body.recitals.filter((r): r is Recital => typeof r?.number === 'string' && typeof r?.text === 'string')
    : [];
  return { recitals, url: typeof body.url === 'string' ? body.url : null };
}

export function fetchRecitals(act: RecitalAct): Promise<Recitals> {
  const key = `${act.tipo_atto}|${act.data}|${act.numero_atto}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const asked = load(act);
  cache.set(key, asked);
  const drop = () => { if (cache.get(key) === asked) cache.delete(key); };
  asked.then((answer) => { if (answer.recitals.length === 0) drop(); }, drop);
  return asked;
}

export function clearRecitalsCache(): void {
  cache.clear();
}

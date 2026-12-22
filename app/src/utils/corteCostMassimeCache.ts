/** An article's first page of the Corte costituzionale's massime for the session, by article and role: the margin's
 *  voice counts them and the index lists them from one request (G-847). Only a `risultati` answer is kept; anything
 *  else, or a failure, is asked again by «Riprova». The later pages are not kept: the index on the server is rebuilt
 *  daily. Tests: `src/test/setup.ts` clears it after each test. */
import { searchCorteCostMassime } from '../services/corteCostMassimeService';
import type { CorteCostMassimeAnswer, CorteCostRuolo } from '../types/decisions';

/** Articles kept, least recently used out. */
const MAX_KEPT = 30;
const answers = new Map<string, Promise<CorteCostMassimeAnswer>>();

export function firstCorteCostMassime(urn: string, ruolo?: CorteCostRuolo): Promise<CorteCostMassimeAnswer> {
  const key = `${urn}|${ruolo ?? ''}`;
  const held = answers.get(key);
  if (held) {
    answers.delete(key); // a hit is the most recent use
    answers.set(key, held);
    return held;
  }
  const pending = searchCorteCostMassime(urn, 1, ruolo).then(
    (answer) => {
      if (answer.esito !== 'risultati' && answers.get(key) === pending) answers.delete(key);
      return answer;
    },
    (error: unknown) => {
      if (answers.get(key) === pending) answers.delete(key);
      throw error;
    },
  );
  answers.set(key, pending);
  while (answers.size > MAX_KEPT) answers.delete(answers.keys().next().value as string);
  return pending;
}

/** Everything kept, at logout: the next reader of this browser starts with nothing of the last one's. */
export function clearCorteCostMassimeCache(): void {
  answers.clear();
}

/** An article of the Costituzione is almost only the measure of other provisions: its massime are those (G-376). */
export function massimeRole(tipoAtto: string | null | undefined): CorteCostRuolo | undefined {
  return tipoAtto?.trim().toLowerCase() === 'costituzione' ? 'parametro' : undefined;
}

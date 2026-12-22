import { useEffect, useMemo, useState } from 'react';
import { fetchDecisionCitationSpans } from '../services/citationSpansService';
import type { SpansAnswer } from '../utils/citationSpans';
import type { DecisionBlockKey } from '../utils/decisionCitationSpans';

/** As `useCitationSpans`: how many times a text still being read is asked for again, and between what waits. */
const MAX_TRIES = 5;
const WAIT_MS: [number, number] = [500, 5000];

// A block's answer is its text's, whatever decision it is in: kept by fingerprint.
const ready = new Map<string, SpansAnswer>();
const READY_MAX = 150;

/**
 * citex's spans for a decision's blocks, as the answers that are ready, by block: all the blocks asked in one request,
 * and again while some are `pending`. A block with no answer yet (or none to be had) is absent, and the reader then keeps
 * its own parser (it takes the citex marks only when every block has its own). `fingerprints` is there only when the core
 * served the text with something to read.
 */
export function useDecisionCitationSpans(
  fingerprints: Partial<Record<DecisionBlockKey, string>> | undefined,
): Partial<Record<DecisionBlockKey, SpansAnswer>> {
  const key = fingerprints ? JSON.stringify(Object.entries(fingerprints).filter(([, sha]) => sha).sort()) : '';
  const [, setVersion] = useState(0);

  useEffect(() => {
    const shas = [...new Set(Object.values(fingerprints ?? {}).filter((sha): sha is string => Boolean(sha)))];
    if (shas.every((sha) => ready.has(sha))) return undefined;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (tries: number, wanted: string[]) => {
      try {
        const answers = await fetchDecisionCitationSpans(wanted, abort.signal);
        if (abort.signal.aborted || !answers) return;
        const pending: string[] = [];
        for (const sha of wanted) {
          const answer = answers.get(sha);
          if (answer?.status === 'ready') {
            if (ready.size >= READY_MAX) ready.delete(ready.keys().next().value!);
            ready.set(sha, answer);
          } else if (answer?.status === 'pending') {
            pending.push(sha);
          }
        }
        setVersion((v) => v + 1);
        if (pending.length > 0 && tries < MAX_TRIES) {
          const hint = Math.max(...pending.map((sha) => answers.get(sha)?.retry_after_ms ?? 0));
          timer = setTimeout(() => void ask(tries + 1, pending), Math.min(Math.max(hint, WAIT_MS[0]), WAIT_MS[1]));
        }
      } catch {
        // The parser's links are already there.
      }
    };
    void ask(1, shas.filter((sha) => !ready.has(sha)));
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
    // `key` stands for `fingerprints`: a new object with the same fingerprints asks nothing again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const answered = Object.entries(fingerprints ?? {}).map(([block, sha]) => [block, sha && ready.get(sha)] as const);
  // The same object while nothing changed, so the text that depends on it is not drawn again.
  const signature = key + answered.map(([, answer]) => (answer ? '1' : '0')).join('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => Object.fromEntries(answered.filter(([, answer]) => answer)) as Partial<Record<DecisionBlockKey, SpansAnswer>>, [signature]);
}

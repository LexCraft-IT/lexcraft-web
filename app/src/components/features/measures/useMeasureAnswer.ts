import { useEffect, useState } from 'react';
import { fetchMeasure } from '../../../services/measureService';
import type { FetchMeasureAnswer, MeasureReference } from '../../../types/measures';

export interface MeasureAnswerState {
  /** The answer for the reference; null while it is asked for. */
  answer: FetchMeasureAnswer | null;
  /** «Riprova»: asks the route again. */
  retry: () => void;
}

/**
 * A measure as its reading page asks for it. `reference` must be stable while it is the same (the page memoises it on
 * the address): a new one is a new question, and an answer for an earlier one never reaches the caller. Nothing is kept
 * here between visits: the Python API keeps a text read for a day, and a user's reading is not recorded.
 */
export function useMeasureAnswer(reference: MeasureReference): MeasureAnswerState {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ reference: MeasureReference; attempt: number; answer: FetchMeasureAnswer } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMeasure(reference).then(
      (answer) => { if (!cancelled) setResult({ reference, attempt, answer }); },
      (error: unknown) => {
        console.error('fetch_measure failed', { error });
        if (!cancelled) setResult({ reference, attempt, answer: { esito: 'fonte_non_raggiungibile', fonte: 'rete' } });
      },
    );
    return () => { cancelled = true; };
  }, [reference, attempt]);

  const answer = result && result.reference === reference && result.attempt === attempt ? result.answer : null;
  return { answer, retry: () => setAttempt((a) => a + 1) };
}

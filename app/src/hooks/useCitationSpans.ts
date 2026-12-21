import { useEffect, useState } from 'react';
import { fetchCitationSpans, type CitationSurface } from '../services/citationSpansService';
import type { ReadNorm, SpansAnswer } from '../utils/citationSpans';

/** How many times a text still being read is asked for again, and between what waits. */
const MAX_TRIES = 5;
const WAIT_MS: [number, number] = [500, 5000];

const ready = new Map<string, SpansAnswer>();
const READY_MAX = 50;

/**
 * citex's spans for an article's text, or null: not there yet, or not to be had. The reader then keeps
 * its own parser's links, and nothing on screen says why (a switch that is off, a service that is down).
 * `sha256` is there only when the core served the text with something to read; `surface` is what it is the
 * fingerprint of (`article_text_surface`; the notes when the core says nothing), and part of the answer's key.
 */
export function useCitationSpans(sha256: string | undefined, read: ReadNorm, surface: CitationSurface = 'note'): SpansAnswer | null {
  const { tipo_atto, numero_atto, data, numero_articolo, allegato } = read;
  const key = sha256 ? JSON.stringify([sha256, surface, tipo_atto, numero_atto, data, numero_articolo, allegato]) : '';
  const [answered, setAnswered] = useState<{ key: string; answer: SpansAnswer } | null>(null);

  useEffect(() => {
    if (!sha256 || ready.has(key)) return undefined;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (tries: number) => {
      try {
        const answer = await fetchCitationSpans(sha256, { tipo_atto, numero_atto, data, numero_articolo, allegato }, surface, abort.signal);
        if (abort.signal.aborted || !answer) return;
        if (answer.status === 'ready') {
          if (ready.size >= READY_MAX) ready.delete(ready.keys().next().value!);
          ready.set(key, answer);
          setAnswered({ key, answer });
        } else if (answer.status === 'pending' && tries < MAX_TRIES) {
          const wait = Math.min(Math.max(answer.retry_after_ms ?? 0, WAIT_MS[0]), WAIT_MS[1]);
          timer = setTimeout(() => void ask(tries + 1), wait);
        }
      } catch {
        // The parser's links are already there.
      }
    };
    void ask(1);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [key, sha256, surface, tipo_atto, numero_atto, data, numero_articolo, allegato]);

  if (!key) return null;
  return ready.get(key) ?? (answered?.key === key ? answered.answer : null);
}

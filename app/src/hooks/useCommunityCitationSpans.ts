import { useEffect, useMemo, useState } from 'react';
import { fetchCommunityCitationSpans } from '../services/citationSpansService';
import type { SpansAnswer } from '../utils/citationSpans';

/** As `useCitationSpans`: how many times a text still being read is asked for again, and between what waits. */
const MAX_TRIES = 5;
const WAIT_MS: [number, number] = [500, 5000];
/**
 * A text the user has just saved or edited is registered by the server in the background: the first answer may be `unknown`.
 * Asked once more after this wait, once; a text the core never read answers `unknown` again, and is shown as it is.
 */
const UNKNOWN_WAIT_MS = 3000;

// A text's answer is the text's, wherever it is shown: kept by fingerprint, and the fingerprints by text.
const ready = new Map<string, SpansAnswer>();
const prints = new Map<string, string>();
const CACHE_MAX = 300;

const remember = <V>(cache: Map<string, V>, key: string, value: V): void => {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, value);
};

/** The SHA-256 (lower-case hex) of the text's UTF-8 bytes, as the core reads it for the surface `community`. */
async function fingerprint(text: string): Promise<string> {
  const known = prints.get(text);
  if (known) return known;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  remember(prints, text, hex);
  return hex;
}

/** Tests only. */
export function resetCommunityCitationSpansForTests(): void {
  ready.clear();
  prints.clear();
}

const NONE: ReadonlyMap<string, SpansAnswer> = new Map();

/**
 * citex's spans for the glosses' and discussion messages' texts on screen, as the answers that are ready, by text.
 * The server registered each text with citex when it was written (G-623, changed 17 December 2026), so the web asks by
 * the fingerprint it computes itself (surface `community`, no act: nobody names one for these texts), all the texts in
 * one request (up to the contract's 50), and again, for the ones still `pending`. A text with no answer yet, or none to
 * be had (a switch off, a service down, a text written before the registration), is absent, and is shown as it is.
 * No text, no request.
 */
export function useCommunityCitationSpans(texts: readonly string[]): ReadonlyMap<string, SpansAnswer> {
  const wanted = [...new Set(texts.filter((text) => text.trim() !== ''))];
  // The same texts in another array ask nothing again.
  const key = JSON.stringify(wanted);
  const [, setVersion] = useState(0);

  useEffect(() => {
    if (wanted.length === 0) return undefined;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unknownTimer: ReturnType<typeof setTimeout> | undefined;
    const retriedUnknown = new Set<string>();
    const ask = async (tries: number, shas: string[]) => {
      try {
        const answers = await fetchCommunityCitationSpans(shas, abort.signal);
        if (abort.signal.aborted || !answers) return;
        const pending: string[] = [];
        const unknown: string[] = [];
        for (const sha of shas) {
          const answer = answers.get(sha);
          if (answer?.status === 'ready') remember(ready, sha, answer);
          else if (answer?.status === 'pending') pending.push(sha);
          else if (answer?.status === 'unknown' && !retriedUnknown.has(sha)) {
            retriedUnknown.add(sha);
            unknown.push(sha);
          }
        }
        setVersion((v) => v + 1);
        if (pending.length > 0 && tries < MAX_TRIES) {
          const hint = Math.max(...pending.map((sha) => answers.get(sha)?.retry_after_ms ?? 0));
          timer = setTimeout(() => void ask(tries + 1, pending), Math.min(Math.max(hint, WAIT_MS[0]), WAIT_MS[1]));
        }
        if (unknown.length > 0) unknownTimer = setTimeout(() => void ask(1, unknown), UNKNOWN_WAIT_MS);
      } catch {
        // The text is shown as it is.
      }
    };
    void (async () => {
      try {
        const shas = [...new Set(await Promise.all(wanted.map(fingerprint)))];
        if (abort.signal.aborted) return;
        // The fingerprints are known now: the texts that are answered already show at once.
        setVersion((v) => v + 1);
        const missing = shas.filter((sha) => !ready.has(sha));
        if (missing.length > 0) await ask(1, missing);
      } catch {
        // No Web Crypto here (a page not served securely): the texts are shown as they are.
      }
    })();
    return () => {
      abort.abort();
      clearTimeout(timer);
      clearTimeout(unknownTimer);
    };
    // `key` stands for `wanted`: a new array with the same texts asks nothing again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const answered = wanted.flatMap((text) => {
    const sha = prints.get(text);
    const answer = sha ? ready.get(sha) : undefined;
    return answer ? [[text, answer] as const] : [];
  });
  // The same map while nothing changed, so the texts that depend on it are not drawn again.
  const signature = key + answered.map(([text]) => prints.get(text)).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (answered.length === 0 ? NONE : new Map(answered)), [signature]);
}

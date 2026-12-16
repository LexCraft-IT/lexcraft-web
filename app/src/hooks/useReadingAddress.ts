import { useEffect, useRef } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { SEARCH_PARAM, VOICE_PARAM } from '../utils/deepLinks';

/**
 * The reading's address (F5, collaudo T166): while an article is read on the search page, the address says which one
 * (`/?norma=…`, the value of its «Condividi link»), so a reload opens it again, the address can be shared, and «indietro»
 * goes back to the article read before.
 *
 * The first article read takes the address in place (`replace`): the page the reader came from stays one step back.
 * Each article read after it is a step of its own (`push`). The address is written when the article read changes, never
 * when the address does: «indietro» changes the address first, and `SearchPanel` then brings the article back.
 */

/** The `?norma=` value this page last wrote: `SearchPanel` ignores it (it is the article already on screen). */
let shown: string | null = null;

export function readingAddressShown(): string | null {
  return shown;
}

/** Forgotten when the reading ends (the practice closed): the next article read takes the address in place again. */
export function forgetReadingAddress(): void {
  shown = null;
}

/** Tests only. */
export function resetReadingAddressForTests(): void {
  shown = null;
}

/**
 * Writes `value` (an article's `?norma=` value) into the address while `on`, on the search page alone.
 * `value` null writes nothing.
 */
export function useReadingAddress(value: string | null, on: boolean): void {
  // A surface drawn outside a router (a preview, a test) has no address to write. Being in one never changes for a
  // mounted component, so the hooks are called in the same order every render.
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  // Mounted on an address that names another article («indietro» several steps, a reload while the article lands), the
  // address is the reader's choice: `SearchPanel` brings that article, and this writes nothing until it is shown —
  // a push here would add a step and drop the way forward.
  const settled = useRef(false);
  useEffect(() => {
    if (!navigate || !on || !value || window.location.pathname !== '/') return;
    const current = new URLSearchParams(window.location.search).get(SEARCH_PARAM);
    const wasSettled = settled.current;
    settled.current = true;
    if (!wasSettled && current && current !== value) return;
    const first = shown === null;
    shown = value;
    if (current === value) return;
    const search = new URLSearchParams(window.location.search);
    search.set(SEARCH_PARAM, value);
    // A voice asked (`?voce=glosse`) was the article the address named: never carried to the next one.
    search.delete(VOICE_PARAM);
    navigate({ pathname: '/', search: `?${search.toString()}`, hash: window.location.hash }, { replace: first || !current });
    // Only the article read moves the address (see above); `navigate` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, on]);
}

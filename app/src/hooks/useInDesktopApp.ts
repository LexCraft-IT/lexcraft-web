import { useEffect, useState } from 'react';
import { getOnlineState } from '../services/localOnline';

// Whether the page is served by the desktop app's local server: asked once per page load, whoever asks (the app does
// not turn into the web, nor the web into the app, while the page is open).
let answer: Promise<boolean> | null = null;
let known: boolean | undefined;

function ask(): Promise<boolean> {
  if (!answer) {
    answer = getOnlineState().then(
      (state) => {
        known = state !== null;
        return known;
      },
      () => {
        // The question itself failed: not remembered, so the next page asks again; the web's way until then.
        answer = null;
        return false;
      },
    );
  }
  return answer;
}

/**
 * Whether this page runs inside the desktop app (`/local/online` answers there and 404s on the web online). `false`
 * until the answer is known — the web's way — so a page on the web never waits and never changes; in the app the
 * controls that write online (reply, vote, report…) go once the answer comes.
 */
export function useInDesktopApp(): boolean {
  const [inApp, setInApp] = useState(known ?? false);
  useEffect(() => {
    let live = true;
    void ask().then((value) => {
      if (live) setInApp(value);
    });
    return () => {
      live = false;
    };
  }, []);
  return inApp;
}

/**
 * The same question, with «not known yet» said: `undefined` until the answer comes, then whether the page runs in the
 * desktop app. For what must not happen in the app before the answer is known (a request that tells the online server
 * which article is open, G-679 D4).
 */
export function useDesktopAppAnswer(): boolean | undefined {
  const [inApp, setInApp] = useState<boolean | undefined>(known);
  useEffect(() => {
    let live = true;
    // `ask` answers `false` when the question itself failed (the web's way for the other hook): here that stays «not
    // known», so a page in the app whose local server did not answer asks nothing that tells which article is open.
    void ask().then((value) => {
      if (live && known !== undefined) setInApp(value);
    });
    return () => {
      live = false;
    };
  }, []);
  return inApp;
}

/**
 * The same question outside React (the store's reads): whether the page runs in the desktop app, `undefined` when the
 * question itself failed.
 */
export function desktopAppAnswer(): Promise<boolean | undefined> {
  return ask().then((value) => (known === undefined ? undefined : value));
}

/** Tests only: forget what the page was asked. */
export function _resetInDesktopAppForTests(): void {
  answer = null;
  known = undefined;
}

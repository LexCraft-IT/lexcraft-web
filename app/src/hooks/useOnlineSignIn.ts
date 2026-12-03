/**
 * Asks the desktop app to sign in to LexCraft online and waits for it (G-659, contract §7.5): the request goes to the
 * local server, which has the system browser open for the sign-in; this polls its state every 2 s, for at most 10
 * minutes, until `done` is true of it. It stops when the sign-in is seen, on the timeout and when the page is left.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getOnlineState, isOnlineUnavailable, requestOnlineSignIn, type OnlineState } from '../services/localOnline';

export const ONLINE_POLL_MS = 2000;
export const ONLINE_POLL_LIMIT_MS = 10 * 60 * 1000;

/**
 * `idle` nothing asked yet · `starting` the request is on its way · `waiting` the browser has the sign-in ·
 * `connected` `done` is true · `failed` the request could not be made · `unavailable` this build has no online origin ·
 * `timeout` ten minutes with no sign-in.
 */
export type OnlineSignInPhase = 'idle' | 'starting' | 'waiting' | 'connected' | 'failed' | 'unavailable' | 'timeout';

interface Options {
  /** Read the state once as the hook mounts, and be `connected` at once when `done` already holds. */
  checkFirst?: boolean;
}

export function useOnlineSignIn(done: (state: OnlineState) => boolean, { checkFirst = false }: Options = {}) {
  const [phase, setPhase] = useState<OnlineSignInPhase>('idle');
  const doneRef = useRef(done);
  useEffect(() => {
    doneRef.current = done;
  });
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const alive = useRef(true);

  const stop = useCallback(() => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop();
    };
  }, [stop]);

  useEffect(() => {
    if (!checkFirst) return;
    getOnlineState()
      .then((state) => {
        if (alive.current && state && doneRef.current(state)) setPhase((current) => (current === 'idle' ? 'connected' : current));
      })
      .catch(() => { /* the state cannot be read now: the button is there */ });
  }, [checkFirst]);

  const start = useCallback(async () => {
    stop();
    setPhase('starting');
    try {
      await requestOnlineSignIn();
    } catch (error) {
      if (alive.current) setPhase(isOnlineUnavailable(error) ? 'unavailable' : 'failed');
      return;
    }
    if (!alive.current) return;
    setPhase('waiting');
    const deadline = Date.now() + ONLINE_POLL_LIMIT_MS;
    let reading = false;
    timer.current = setInterval(() => {
      if (Date.now() >= deadline) {
        stop();
        setPhase('timeout');
        return;
      }
      if (reading) return;
      reading = true;
      getOnlineState()
        .then((state) => {
          if (!alive.current || timer.current === null) return;
          if (state && doneRef.current(state)) {
            stop();
            setPhase('connected');
          }
        })
        .catch(() => { /* one read failed: the next one asks again */ })
        .finally(() => { reading = false; });
    }, ONLINE_POLL_MS);
  }, [stop]);

  return { phase, start };
}

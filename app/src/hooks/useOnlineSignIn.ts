/**
 * Asks the desktop app to sign in to LexCraft online and waits for it (G-659, contract §7.5): the request goes to the
 * local server, which has the system browser open for the sign-in; this polls its state every 2 s, for at most 10
 * minutes, until `done` turns from false to true of it. It stops when that is seen, on the timeout and when the page is
 * left.
 *
 * `done` must be seen to CHANGE after the request: a state that was already `done` when the request was made proves
 * nothing (the app may hold a token that looks usable and that the online server refuses, as after a revocation from
 * the web), and acting on it would repeat the failed request in a loop. So `connected` is reached only by a change, and
 * the caller retries once per `connected`.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getOnlineState, isOnlineUnavailable, requestOnlineSignIn, type OnlineState } from '../services/localOnline';

export const ONLINE_POLL_MS = 2000;
/**
 * A little over the 5 minutes the app's shell waits for the browser's sign-in: the shell starts its count after the
 * discovery and the registration, so this one, which starts at the click, must not end before it.
 */
export const ONLINE_POLL_LIMIT_MS = 5 * 60 * 1000 + 30 * 1000;

/**
 * `idle` nothing asked yet · `already` (with `checkFirst`) `done` held as the hook mounted, so nothing can be told by
 * waiting · `starting` the request is on its way · `waiting` the browser has the sign-in · `connected` `done` turned
 * true · `failed` the request could not be made · `unavailable` this build has no online origin · `timeout` the wait is over
 * (a little more than five minutes) with no sign-in seen.
 */
export type OnlineSignInPhase = 'idle' | 'already' | 'starting' | 'waiting' | 'connected' | 'failed' | 'unavailable' | 'timeout';

interface Options {
  /** Read the state once as the hook mounts, and be `already` when `done` holds then (never `connected`: no automatic retry). */
  checkFirst?: boolean;
}

export function useOnlineSignIn(done: (state: OnlineState) => boolean, { checkFirst = false }: Options = {}) {
  const [phase, setPhase] = useState<OnlineSignInPhase>('idle');
  // `done` already held when the request was made: the change cannot be counted on (the token may be refused as it is).
  const [heldBefore, setHeldBefore] = useState(false);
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
        if (alive.current && state && doneRef.current(state)) setPhase((current) => (current === 'idle' ? 'already' : current));
      })
      .catch(() => { /* the state cannot be read now: the button is there */ });
  }, [checkFirst]);

  const start = useCallback(async () => {
    stop();
    setPhase('starting');
    setHeldBefore(false);
    // What the state was before asking: `done` must turn true after it.
    let wasDone = false;
    try {
      const before = await getOnlineState();
      wasDone = Boolean(before && doneRef.current(before));
    } catch { /* unreadable: no change to wait out */ }
    if (alive.current) setHeldBefore(wasDone);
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
    let sawNotDone = !wasDone;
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
          if (!alive.current || timer.current === null || !state) return;
          if (!doneRef.current(state)) {
            sawNotDone = true;
          } else if (sawNotDone) {
            stop();
            setPhase('connected');
          }
        })
        .catch(() => { /* one read failed: the next one asks again */ })
        .finally(() => { reading = false; });
    }, ONLINE_POLL_MS);
  }, [stop]);

  /** The browser's tab for the sign-in, asked again: the same request, the waiting goes on as it was. */
  const reopen = useCallback(() => {
    requestOnlineSignIn().catch(() => { /* the shell's own limits answer; the waiting is not changed */ });
  }, []);

  return { phase, start, reopen, heldBefore };
}

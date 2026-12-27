import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { studiaService } from '../../services/studiaService';

/**
 * The reads behind the web bar's contents (T200): the discussions followed, the review of today, the courses. The bar is
 * mounted twice (the desktop's and the phone's drawer, `Layout`), and both copies ask: one request answers both, and an
 * answer younger than a minute is reused when the reader moves to another page. A failed read is not kept.
 */
const FRESH_MS = 60_000;

interface Entry {
  at: number;
  promise: Promise<unknown>;
}

const reads = new Map<string, Entry>();

function readShared<T>(key: string, read: () => Promise<T>): Promise<T> {
  const hit = reads.get(key);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.promise as Promise<T>;
  const promise = read();
  reads.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (reads.get(key)?.promise === promise) reads.delete(key);
  });
  return promise;
}

/** For the tests: every read asked again. */
export function _resetSidebarReadsForTests(): void {
  reads.clear();
}

export type SidebarRead<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed' };

/**
 * One read of the bar's contents, asked again (or taken from the last minute's answer) when `again` changes, the page's
 * address. While it travels again the last answer stays, so the bar does not jump. With `enabled` false nothing is read.
 */
export function useSidebarRead<T>(key: string, read: () => Promise<T>, enabled: boolean, again: string): SidebarRead<T> {
  const [answer, setAnswer] = useState<{ key: string; read: SidebarRead<T> }>({ key: '', read: { state: 'loading' } });
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    readShared(key, read).then(
      (value) => live && setAnswer({ key, read: { state: 'ready', value } }),
      () => live && setAnswer((previous) => (previous.key === key && previous.read.state === 'ready' ? previous : { key, read: { state: 'failed' } })),
    );
    return () => {
      live = false;
    };
    // `read` is the caller's closure over `key`: the key says when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, again]);
  return answer.key === key ? answer.read : { state: 'loading' };
}

/** «12 schede da ripassare»: the line under Learn's «Oggi». */
export function useReviewLine(live: boolean, userId: string | undefined): string | undefined {
  const { pathname } = useLocation();
  const read = useSidebarRead(`learn-due:${userId ?? ''}`, () => studiaService.progress(), live && !!userId, pathname);
  if (read.state !== 'ready') return undefined;
  const { dovute: due, nuove } = read.value.oggi;
  // New cards are not «da ripassare», but the day is not empty: its page opens with them.
  if (due === 0 && nuove > 0) return nuove === 1 ? '1 scheda nuova' : `${nuove} schede nuove`;
  return due === 0 ? 'Niente da ripassare oggi' : due === 1 ? '1 scheda da ripassare' : `${due} schede da ripassare`;
}

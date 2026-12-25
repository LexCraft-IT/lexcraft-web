/**
 * The Ricerca's open readings across a reload (25 Dec 2026): the bench is the session's (LC60), and a reload is the same
 * session. What is open is written when the page goes, in this tab's `sessionStorage` alone, and taken back once, by
 * the same person, within a day's work: never in `localStorage`, never on the server, and gone with the tab. Emptied at
 * every session end (`BROWSER_STORAGE`, `user`).
 */
import { browserOwner } from '../services/sessionEnd';
import { corpusPractices, type Practice } from '../utils/practice';

const BENCH_KEY = 'lexcraft.ricerca.aperta';
/** Past this the texts are read again rather than shown as they were (a browser may bring a tab back days later). */
export const BENCH_LIFETIME_MS = 12 * 60 * 60 * 1000;

interface Bench {
  owner: string;
  at: number;
  practices: unknown;
  activePracticeId: string | null;
}

/** Writes what is open as the page goes; nothing open, or nobody signed in, leaves nothing. */
export function keepBench(practices: Practice[], activePracticeId: string | null): void {
  const owner = browserOwner();
  const open = corpusPractices(practices);
  try {
    if (!owner || open.length === 0) {
      sessionStorage.removeItem(BENCH_KEY);
      return;
    }
    sessionStorage.setItem(BENCH_KEY, JSON.stringify({ owner, at: Date.now(), practices: open, activePracticeId } satisfies Bench));
  } catch (error) {
    // Too much open for the storage, or a storage refused: the address still opens the last article.
    console.warn('the open readings were not kept for a reload', error);
  }
}

/** What the page left open, once: the key goes as it is read. Null for another person's, or an old one. */
export function takeBench(): Pick<Bench, 'practices' | 'activePracticeId'> | null {
  try {
    const raw = sessionStorage.getItem(BENCH_KEY);
    if (raw === null) return null;
    sessionStorage.removeItem(BENCH_KEY);
    const bench = JSON.parse(raw) as Partial<Bench> | null;
    if (!bench || typeof bench.at !== 'number' || Date.now() - bench.at > BENCH_LIFETIME_MS) return null;
    if (!bench.owner || bench.owner !== browserOwner()) return null;
    return { practices: bench.practices, activePracticeId: bench.activePracticeId ?? null };
  } catch (error) {
    console.warn('the open readings of before the reload could not be read', error);
    return null;
  }
}

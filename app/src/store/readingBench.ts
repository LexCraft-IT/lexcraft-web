/**
 * The Ricerca's open readings across a reload (25 Dec 2026): the bench is the session's (LC60), and a reload is the same
 * session. What is open is written when the page goes, in this tab's `sessionStorage` alone, and taken back once by the
 * same person: never in `localStorage`, never on the server, gone with the tab and at every session end
 * (`BROWSER_STORAGE`, `user`). References only, no text: after a reload each article is read again when it is on screen
 * (`useRowText`), so a law changed meanwhile is never shown as it was.
 */
import { browserOwner, onSessionEnd, pageOwner } from '../services/sessionEnd';
import { corpusPractices, type Practice } from '../utils/practice';

const BENCH_KEY = 'lexcraft.ricerca.aperta';

interface Bench {
  owner: string;
  practices: unknown;
  activePracticeId: string | null;
}

let dropped = false;
// Whose readings this load took back: a second reload, before the page knows its person, keeps them for the same one.
let takenFor: string | null = null;
onSessionEnd(() => { takenFor = null; });

/** The next load starts with nothing open: what is open made the page fail, and would again. */
export function dropBench(): void {
  dropped = true;
}

/** Writes what is open as the page goes; nothing open, or a page that is nobody's any more, leaves nothing. */
export function keepBench(practices: Practice[], activePracticeId: string | null): void {
  // The page's own person, never whoever another tab has signed in meanwhile.
  const person = pageOwner();
  if (person) takenFor = null; // known: the page answers for its person alone from here on
  const owner = person ?? (takenFor !== null && takenFor === browserOwner() ? takenFor : null);
  const open = corpusPractices(practices);
  try {
    if (dropped || !owner || open.length === 0) {
      sessionStorage.removeItem(BENCH_KEY);
      return;
    }
    const references = open.map((practice) => ({
      ...practice,
      acts: practice.acts.map((act) => ({ ...act, articles: act.articles.map(({ norma_data, versionInfo }) => ({ norma_data, versionInfo })) })),
    }));
    sessionStorage.setItem(BENCH_KEY, JSON.stringify({ owner, practices: references, activePracticeId } satisfies Bench));
  } catch (error) {
    // A storage full or refused: the address still opens the last article.
    console.warn('the open readings were not kept for a reload', error);
  }
}

/** What the page left open, once: the key goes as it is read. Null for another person's. */
export function takeBench(): Pick<Bench, 'practices' | 'activePracticeId'> | null {
  try {
    const raw = sessionStorage.getItem(BENCH_KEY);
    if (raw === null) return null;
    sessionStorage.removeItem(BENCH_KEY);
    const bench = JSON.parse(raw) as Partial<Bench> | null;
    if (!bench?.owner || bench.owner !== browserOwner()) return null;
    takenFor = bench.owner;
    return { practices: bench.practices, activePracticeId: bench.activePracticeId ?? null };
  } catch (error) {
    console.warn('the open readings of before the reload could not be read', error);
    return null;
  }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../test/memoryStorage';
import { BROWSER_STORAGE, OWNER_KEY, PARKED_LIFETIME_MS, UNKNOWN_OWNER, claimBrowserFor, forgetUserData, onSessionEnd, parkedKey } from '../sessionEnd';

function fill(): void {
  for (const e of BROWSER_STORAGE) {
    const key = e.key.replaceAll('*', 'tab-1');
    (e.area === 'local' ? localStorage : sessionStorage).setItem(key, 'x');
  }
}

function present(kind: string): string[] {
  return BROWSER_STORAGE.filter((e) => e.kind === kind)
    .filter((e) => (e.area === 'local' ? localStorage : sessionStorage).getItem(e.key.replaceAll('*', 'tab-1')) !== null)
    .map((e) => e.key);
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const practices = (ids: string[]) =>
  JSON.stringify({ state: { settings: { theme: 'dark' }, practices: ids.map((id) => ({ id })), activePracticeId: ids[0] ?? null }, version: 1 });
const savedPractices = () => (JSON.parse(localStorage.getItem('visualex-storage') ?? '{}').state?.practices ?? []).map((p: { id: string }) => p.id);

describe('forgetUserData', () => {
  it('removes the copies of server data, keeps the device, and parks the only copy of the work under its owner', () => {
    fill();
    localStorage.setItem(OWNER_KEY, 'alice');
    forgetUserData();
    expect(present('user')).toEqual([]);
    expect(present('only-copy')).toEqual([]);
    expect(present('device')).toEqual(BROWSER_STORAGE.filter((e) => e.kind === 'device').map((e) => e.key));
    expect(localStorage.getItem(OWNER_KEY)).toBeNull();
    const parked = JSON.parse(localStorage.getItem(parkedKey('alice'))!);
    expect(Object.keys(parked.keys)).toEqual(
      expect.arrayContaining(['local:merlt-qa-thread-v1', 'local:visualex-storage.v0-backup']),
    );
  });

  it('never deletes the practices: they are parked, then given back to the same person at sign-in', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('visualex-storage', practices(['p1', 'p2']));
    localStorage.setItem('merlt-qa-thread-v1', '[{"q":"alice"}]');
    // what the store's own reset does on a session end
    const off = onSessionEnd(() => localStorage.setItem('visualex-storage', practices([])));
    forgetUserData();
    off();
    expect(savedPractices()).toEqual([]);
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBeNull();

    claimBrowserFor('alice', { signIn: true });
    expect(savedPractices()).toEqual(['p1', 'p2']);
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBe('[{"q":"alice"}]');
    expect(localStorage.getItem(parkedKey('alice'))).toBeNull();
  });

  it('a second session end with nothing new keeps what was parked before', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('visualex-storage', practices(['p1']));
    forgetUserData();
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('visualex-storage', practices([]));
    forgetUserData();
    expect(JSON.parse(localStorage.getItem(parkedKey('alice'))!).store.practices).toEqual([{ id: 'p1' }]);
  });

  it('parks under «unknown» when the browser has no owner mark, and never gives that back automatically', () => {
    localStorage.setItem('visualex-storage', practices(['p1']));
    forgetUserData();
    expect(localStorage.getItem(parkedKey(UNKNOWN_OWNER))).not.toBeNull();
  });

  it('removes the Q&A thread from the app’s sight', () => {
    localStorage.setItem('merlt-qa-thread-v1', '[{"question":"secret"}]');
    forgetUserData();
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBeNull();
  });
  it('runs every registered reset, also after one that throws', () => {
    const first = vi.fn(() => {
      throw new Error('boom');
    });
    const second = vi.fn();
    const off1 = onSessionEnd(first);
    const off2 = onSessionEnd(second);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    forgetUserData();
    expect(first).toHaveBeenCalled();
    expect(second).toHaveBeenCalled();
    off1();
    off2();
  });
});

describe('claimBrowserFor', () => {
  it('a full storage never hands one person\'s work to the next: room is made, and else the work goes (G-678 §6 #15)', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('visualex-storage', practices(['a1']));
    localStorage.setItem('merlt-qa-thread-v1', 'alice’s questions');
    // The storage takes no new key: parking fails whatever room is made.
    const setItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((key: string, value: string) => {
      if (key.startsWith('visualex.parked.')) throw new DOMException('full', 'QuotaExceededError');
      setItem(key, value);
    });
    const off = onSessionEnd(() => setItem('visualex-storage', practices([])));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    claimBrowserFor('bob', { signIn: true });
    off();
    expect(savedPractices()).toEqual([]);
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBeNull();
    expect(localStorage.getItem(OWNER_KEY)).toBe('bob');
  });

  it('a sign-out that cannot park leaves the work where it is, and the mark: the next person\'s sign-in comes back to it', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('merlt-qa-thread-v1', 'alice’s questions');
    const setItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((key: string, value: string) => {
      if (key.startsWith('visualex.parked.')) throw new DOMException('full', 'QuotaExceededError');
      setItem(key, value);
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    forgetUserData();
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBe('alice’s questions');
    expect(localStorage.getItem(OWNER_KEY)).toBe('alice');
  });

  it('parked work waits thirty days for its person, then goes; work parked before the date is dated, not deleted', () => {
    const now = Date.now();
    localStorage.setItem(parkedKey('old'), JSON.stringify({ store: { practices: [{ id: 'o1' }] }, at: now - PARKED_LIFETIME_MS - 1000 }));
    localStorage.setItem(parkedKey('recent'), JSON.stringify({ store: { practices: [{ id: 'r1' }] }, at: now - 1000 }));
    localStorage.setItem(parkedKey('undated'), JSON.stringify({ store: { practices: [{ id: 'u1' }] } }));
    claimBrowserFor('bob', { signIn: true });
    expect(localStorage.getItem(parkedKey('old'))).toBeNull();
    expect(localStorage.getItem(parkedKey('recent'))).not.toBeNull();
    expect(JSON.parse(localStorage.getItem(parkedKey('undated'))!).at).toBeGreaterThanOrEqual(now);
    // Its person, back too late, gets nothing back.
    localStorage.setItem(parkedKey('late'), JSON.stringify({ store: { practices: [{ id: 'l1' }] }, at: now - PARKED_LIFETIME_MS - 1000 }));
    localStorage.removeItem(OWNER_KEY);
    claimBrowserFor('late', { signIn: true });
    expect(savedPractices()).toEqual([]);
  });

  it('parking dates the work', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('visualex-storage', practices(['a1']));
    forgetUserData();
    expect(JSON.parse(localStorage.getItem(parkedKey('alice'))!).at).toBeGreaterThan(Date.now() - 5000);
  });

  it('a different person signing in sees nothing of the previous one, whose work is parked, not deleted', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('visualex-storage', practices(['a1']));
    localStorage.setItem('merlt-qa-thread-v1', 'alice’s questions');
    const off = onSessionEnd(() => localStorage.setItem('visualex-storage', practices([])));
    claimBrowserFor('bob', { signIn: true });
    off();
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBeNull();
    expect(savedPractices()).toEqual([]);
    expect(localStorage.getItem(OWNER_KEY)).toBe('bob');
    expect(JSON.parse(localStorage.getItem(parkedKey('alice'))!).store.practices).toEqual([{ id: 'a1' }]);

    // Alice comes back: she finds her work, Bob's stays parked for him
    localStorage.setItem('visualex-storage', practices(['b1']));
    const off2 = onSessionEnd(() => localStorage.setItem('visualex-storage', practices([])));
    claimBrowserFor('alice', { signIn: true });
    off2();
    expect(savedPractices()).toEqual(['a1']);
    expect(JSON.parse(localStorage.getItem(parkedKey('bob'))!).store.practices).toEqual([{ id: 'b1' }]);
  });

  it('the same person signing in again keeps their data', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('merlt-qa-thread-v1', 'kept');
    claimBrowserFor('alice', { signIn: true });
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBe('kept');
  });

  it('an unmarked browser (from before the mark) is adopted, not emptied: its work is not hidden from its person', () => {
    localStorage.setItem('merlt-qa-thread-v1', 'mine');
    claimBrowserFor('alice', { signIn: true });
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBe('mine');
    expect(localStorage.getItem(OWNER_KEY)).toBe('alice');
  });

  it('at start-up a browser marked by someone else is emptied', () => {
    localStorage.setItem(OWNER_KEY, 'alice');
    localStorage.setItem('merlt-qa-thread-v1', 'alice’s');
    claimBrowserFor('bob', { signIn: false });
    expect(localStorage.getItem('merlt-qa-thread-v1')).toBeNull();
  });
});

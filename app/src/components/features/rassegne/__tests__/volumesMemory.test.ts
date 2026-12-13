import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRassegneCache } from '../useRassegne';
import { CHAPTERS_KEPT, chapterSource, indexSource, volumesSource } from '../volumesMemory';

const fetchRassegneVolumi = vi.fn();
const fetchRassegnaIndice = vi.fn();
const fetchRassegnaCapitolo = vi.fn();
vi.mock('../../../../services/rassegneService', () => ({
  fetchRassegneVolumi: (...args: unknown[]) => fetchRassegneVolumi(...args),
  fetchRassegnaIndice: (...args: unknown[]) => fetchRassegnaIndice(...args),
  fetchRassegnaCapitolo: (...args: unknown[]) => fetchRassegnaCapitolo(...args),
  RassegneError: class extends Error {},
}));

const chapter = (...sections: number[]) => ({ sezioni: sections.map((id) => ({ id })) });

describe('what the view «Volumi» read, kept for the session', () => {
  beforeEach(() => {
    clearRassegneCache();
    fetchRassegneVolumi.mockReset();
    fetchRassegnaIndice.mockReset();
    fetchRassegnaCapitolo.mockReset();
  });

  it('asks for the volumes once, and has them at hand afterwards', async () => {
    fetchRassegneVolumi.mockResolvedValue({ volumi: [] });
    expect(volumesSource.peek()).toBeUndefined();
    expect(fetchRassegneVolumi).not.toHaveBeenCalled(); // a look starts nothing
    await Promise.all([volumesSource.load(), volumesSource.load()]);
    expect(fetchRassegneVolumi).toHaveBeenCalledTimes(1);
    expect(volumesSource.peek()).toEqual({ volumi: [] });
  });

  it('keeps each volume\'s index apart', async () => {
    fetchRassegnaIndice.mockImplementation((volume: number) => Promise.resolve({ volume: { id: volume } }));
    await indexSource(96).load();
    await indexSource(99).load();
    await indexSource(96).load();
    expect(fetchRassegnaIndice.mock.calls).toEqual([[96], [99]]);
    expect(indexSource(99).peek()).toEqual({ volume: { id: 99 } });
  });

  it('forgets a failed load, so the next one asks again', async () => {
    fetchRassegnaIndice.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ volume: { id: 96 } });
    await expect(indexSource(96).load()).rejects.toThrow('down');
    expect(indexSource(96).peek()).toBeUndefined();
    await expect(indexSource(96).load()).resolves.toEqual({ volume: { id: 96 } });
  });

  it('a chapter read answers for each of its sections, in its own volume only', async () => {
    fetchRassegnaCapitolo.mockResolvedValue(chapter(9111, 9112));
    await chapterSource(96, 9112).load();
    expect(chapterSource(96, 9111).peek()).toEqual(chapter(9111, 9112));
    await chapterSource(96, 9111).load();
    expect(fetchRassegnaCapitolo).toHaveBeenCalledTimes(1);
    expect(chapterSource(97, 9111).peek()).toBeUndefined();
  });

  it('keeps the last chapters read, not every one', async () => {
    fetchRassegnaCapitolo.mockImplementation((_volume: number, sezione: number) => Promise.resolve(chapter(sezione)));
    for (let sezione = 1; sezione <= CHAPTERS_KEPT + 1; sezione++) await chapterSource(96, sezione).load();
    expect(chapterSource(96, 1).peek()).toBeUndefined();
    expect(chapterSource(96, 2).peek()).toEqual(chapter(2));
    expect(chapterSource(96, CHAPTERS_KEPT + 1).peek()).toEqual(chapter(CHAPTERS_KEPT + 1));
  });

  it('is forgotten at logout, an answer on its way included', async () => {
    fetchRassegneVolumi.mockResolvedValue({ volumi: [] });
    let answer: (value: unknown) => void = () => {};
    fetchRassegnaCapitolo.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await volumesSource.load();
    const pending = chapterSource(96, 9111).load();
    clearRassegneCache();
    answer(chapter(9111, 9112));
    await pending;
    expect(volumesSource.peek()).toBeUndefined();
    expect(chapterSource(96, 9111).peek()).toBeUndefined();
    expect(chapterSource(96, 9112).peek()).toBeUndefined();
  });
});

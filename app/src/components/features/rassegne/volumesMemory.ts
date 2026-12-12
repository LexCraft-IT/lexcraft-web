import { fetchRassegnaCapitolo, fetchRassegnaIndice, fetchRassegneVolumi } from '../../../services/rassegneService';
import type { RassegnaCapitoloResponse, RassegnaIndiceResponse, RassegneVolumiResponse } from './types';

/**
 * What the view «Volumi» read, kept in memory for the session with in-flight dedupe: the way back from a chapter to its
 * index, or from an article to the chapter, asks nothing again (each request is charged to the quota). Never the
 * browser's storage. A failed load is forgotten, so «Riprova» asks again; all of it is forgotten at logout
 * (`clearRassegneCache`).
 */
interface Kept<T> {
  promise: Promise<T>;
  /** there once the load answered: what a page draws at once, without a «loading» in between */
  value?: T;
}

/** What a view asks for: `peek` reads what is already here and starts nothing, `load` asks when it is not. */
export interface VolumeSource<T> {
  peek: () => T | undefined;
  load: () => Promise<T>;
}

/**
 * The chapters kept: the last ones loaded (a long chapter is a few hundred KB once parsed). The oldest load goes
 * first, whether or not it was read again since: reading it once more then asks again.
 */
export const CHAPTERS_KEPT = 12;

let volumes: Kept<RassegneVolumiResponse> | null = null;
const indexes = new Map<number, Kept<RassegnaIndiceResponse>>();
/** By `volume|section`: every section of a chapter read leads to the same chapter. */
const chapters = new Map<string, Kept<RassegnaCapitoloResponse>>();
/** The keys of each chapter kept, oldest first. */
const chapterKeys: string[][] = [];

function keep<T>(promise: Promise<T>, forget: () => void): Kept<T> {
  const kept: Kept<T> = { promise };
  promise.then((value) => { kept.value = value; }, forget);
  return kept;
}

export const volumesSource: VolumeSource<RassegneVolumiResponse> = {
  peek: () => volumes?.value,
  load: () => {
    if (!volumes) {
      const mine: Kept<RassegneVolumiResponse> = keep(fetchRassegneVolumi(), () => { if (volumes === mine) volumes = null; });
      volumes = mine;
    }
    return volumes.promise;
  },
};

export function indexSource(volume: number): VolumeSource<RassegnaIndiceResponse> {
  return {
    peek: () => indexes.get(volume)?.value,
    load: () => {
      let kept = indexes.get(volume);
      if (!kept) {
        const mine: Kept<RassegnaIndiceResponse> = keep(fetchRassegnaIndice(volume), () => { if (indexes.get(volume) === mine) indexes.delete(volume); });
        kept = mine;
        indexes.set(volume, kept);
      }
      return kept.promise;
    },
  };
}

const chapterKey = (volume: number, sezione: number) => `${volume}|${sezione}`;

export function chapterSource(volume: number, sezione: number): VolumeSource<RassegnaCapitoloResponse> {
  const key = chapterKey(volume, sezione);
  return {
    peek: () => chapters.get(key)?.value,
    load: () => {
      let kept = chapters.get(key);
      if (!kept) {
        const mine: Kept<RassegnaCapitoloResponse> = keep(
          fetchRassegnaCapitolo(volume, sezione).then((chapter) => {
            // Unless the memory was cleared meanwhile (a logout), the chapter answers for each of its sections.
            if (chapters.get(key) === mine) {
              const keys = [...new Set([key, ...chapter.sezioni.map((s) => chapterKey(volume, s.id))])];
              for (const other of keys) chapters.set(other, mine);
              chapterKeys.push(keys);
              while (chapterKeys.length > CHAPTERS_KEPT) {
                for (const old of chapterKeys.shift()!) if (chapters.get(old) !== mine) chapters.delete(old);
              }
            }
            return chapter;
          }),
          () => { if (chapters.get(key) === mine) chapters.delete(key); },
        );
        kept = mine;
        chapters.set(key, kept);
      }
      return kept.promise;
    },
  };
}

export function clearVolumesMemory(): void {
  volumes = null;
  indexes.clear();
  chapters.clear();
  chapterKeys.length = 0;
}

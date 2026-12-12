import type { RassegnaCapitoloPasso, RassegnaCapitoloResponse, RassegnaCapitoloSezione, RassegnaRisultato } from './types';

export const VOLUMES_PATH = '/rassegne/volumi';
export const volumePath = (volume: number): string => `${VOLUMES_PATH}/${volume}`;
/** The chapter that holds a section, opened at it: the numbers of a public volume, never words. */
export const chapterPath = (volume: number, sezione: number): string => `${VOLUMES_PATH}/${volume}/${sezione}`;

/** A number in an address: digits only, as many as the API takes. */
export function idFromAddress(text: string | undefined): number | null {
  return text !== undefined && /^[0-9]{1,9}$/.test(text) ? Number(text) : null;
}

// `always`: Italian does not group four digits by itself («1325»); the option's type lags behind the browsers.
const COUNT = new Intl.NumberFormat('it-IT', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
export const passi = (n: number): string => (n === 1 ? '1 passo' : `${COUNT.format(n)} passi`);

/** «Rassegna civile 2024 · vol. 1», as a passage's provenance line names its volume; `year: false` under a year's heading. */
export function volumeName(v: { anno: number; archivio: string; numero: number | null }, { year = true } = {}): string {
  const kind = v.archivio === 'civile' || v.archivio === 'penale' ? ` ${v.archivio}` : v.archivio === 'misto' ? ' civile e penale' : '';
  return `Rassegna${kind}${year ? ` ${v.anno}` : ''}${v.numero ? ` · vol. ${v.numero}` : ''}`;
}

/** «CAPITOLO I · LA RESPONSABILITÀ». */
export function chapterName(c: { nome: string; titolo: string }): string {
  return [c.nome.trim(), c.titolo.trim()].filter(Boolean).join(' · ');
}

/** «§ 1 Il danno.»; a section whose «number» is a heading of its own («PREMESSA») is written without the sign. */
export function sectionName(s: { numero: string; titolo: string }): string {
  return `${/^\d/.test(s.numero) ? '§ ' : ''}${s.numero} ${s.titolo}`.trim();
}

/** A unit beside the one read, named as its own page names it: a chapter, or a section read alone («§ 1 Il danno.»). */
export function neighbourName(to: { tipo: 'capitolo' | 'sezione'; nome: string; titolo: string }): string {
  return to.tipo === 'sezione' ? sectionName({ numero: to.nome, titolo: to.titolo }) : chapterName(to);
}

/** How deep a sub-section sits under its section, by its number: «1» 0, «1.1» 1, «5.2.a» 2 (no deeper is drawn). */
export function sectionDepth(numero: string): 0 | 1 | 2 {
  if (!/^\d/.test(numero)) return 0;
  const dots = numero.replace(/\.$/, '').split('.').length - 1;
  return dots >= 2 ? 2 : dots === 1 ? 1 : 0;
}

/**
 * A passage read in its chapter as the search gives one (`RassegnaRisultato`), so that «Aggiungi alla pratica» saves the
 * same note from either place: where it sits, the source, the text, the portal's link.
 */
export function passageOf(chapter: RassegnaCapitoloResponse, section: RassegnaCapitoloSezione, item: RassegnaCapitoloPasso): RassegnaRisultato {
  return {
    id: item.id,
    anno: chapter.volume.anno,
    archivio: chapter.archivio,
    volume: { id: chapter.volume.id, numero: chapter.volume.numero, titolo: chapter.volume.titolo },
    parte: chapter.parte,
    capitolo: chapter.capitolo ? { nome: chapter.capitolo.nome, titolo: chapter.capitolo.titolo } : null,
    sezione: { id: section.id, numero: section.numero, titolo: section.titolo },
    autori: chapter.capitolo?.autori ?? [],
    url: section.url,
    testo: item.testo,
    evidenziazioni: [],
    pronunce: item.pronunce,
    fonte: chapter.fonte,
    articoli: item.articoli,
  };
}

/** The passage a navigation chose, by its id (the navigation's state: never an address, never words). */
export function chosenPassage(state: unknown): string | null {
  return state && typeof state === 'object' && 'passo' in state && typeof state.passo === 'string' ? state.passo : null;
}

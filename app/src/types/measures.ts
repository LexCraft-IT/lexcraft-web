/**
 * A measure of an independent authority (the Garante privacy, CONSOB): what the Python API's
 * `/fetch_measure` and `/search_measures` answer, and what a dossier item `provvedimento` holds
 * (core design docs/superpowers/specs/2026-12-12-authorities-soft-law-design.md §3, §5, §7).
 */
export type MeasureAuthority = 'garante_privacy' | 'consob';
export type ConsobKind = 'delibera' | 'comunicazione' | 'richiamo_attenzione';

/** What a request names: a numbered measure (the day or the year narrow it), or a document by what opens it. */
export interface MeasureReference {
  autorita: MeasureAuthority;
  tipo?: ConsobKind;
  numero?: string;
  data?: string;
  anno?: number;
  docweb?: number;
  pagina?: string;
}

/** A measure's identity as the API gives it: the day is the source's, in full. */
export interface MeasureIdentity {
  autorita: MeasureAuthority;
  tipo?: ConsobKind;
  numero?: string;
  data: string;
  docweb?: number;
  pagina?: string;
  genere?: string;
}

export interface MeasureAttributes {
  titolo?: string;
  data?: string;
  tipologia?: string;
  docweb?: number;
  pagina?: string;
  data_pubblicazione?: string;
}

export interface MeasureDocument {
  autorita: MeasureAuthority;
  identita: MeasureIdentity | null;
  attributi: MeasureAttributes;
  /** The text a mark is anchored to (root rule 23): shown as it comes. */
  testo: { testo: string };
  fonte: { nome?: string; url?: string; [key: string]: string | undefined };
  /** The page's lines above the text, which the portal changes: shown apart. */
  intestazione?: string;
  /** When the source was read (an instant, UTC). */
  letto_il?: string;
  /** The text is a copy the server kept in reserve: the source refused (`rifiuto`) or has not answered (`silenzio`). */
  copia?: 'rifiuto' | 'silenzio';
}

export interface MeasureCandidate {
  identita: MeasureIdentity | null;
  attributi: MeasureAttributes;
}

export type FetchMeasureAnswer =
  | ({ esito: 'trovata' } & MeasureDocument)
  | { esito: 'ambigua'; candidati: MeasureCandidate[] }
  | { esito: 'non_trovata'; motivo: 'inesistente' | 'non_disponibile' | 'non_verificabile' }
  | { esito: 'fonte_non_raggiungibile'; fonte: string; riprova_alle?: string; sospesa?: boolean }
  | { esito: 'richiesta_non_valida'; errori?: Record<string, string> }
  | { esito: 'errore_interno' };

/** The content of a dossier item `provvedimento`: the identity and the label the server computes, never the text. */
export interface DossierProvvedimentoData {
  autorita: MeasureAuthority;
  tipo?: ConsobKind;
  numero?: string;
  genere?: string;
  data: string;
  docweb?: number;
  pagina?: string;
  data_pubblicazione?: string;
  etichetta: string;
  _dossierMeta?: { important: boolean };
}

/** What `/search_measures` takes: the words, a kind of the authority's own list, the days its site bounds, a page (1 to 10). */
export interface MeasureSearchQuery {
  autorita: MeasureAuthority;
  q?: string;
  tipo?: string;
  dal?: string;
  al?: string;
  pagina?: number;
}

/** A kind the authority's list can be narrowed to: `sotto` names the family a Garante kind belongs to. */
export interface MeasureKindOption {
  id: string;
  nome: string;
  sotto?: string;
}

/**
 * One line of a list as the Python API answers it: what opens the document (`docweb` for the Garante, `pagina` for
 * CONSOB), its title and days, and CONSOB's `identita` when the Bollettino's title says it. The address is the source's,
 * shown only over https (`httpsUrl`).
 */
export interface MeasureSearchResult {
  titolo: string;
  docweb?: number;
  pagina?: string;
  url?: string;
  /** The act's day. */
  data?: string;
  data_pubblicazione?: string;
  tipologia?: string;
  estratto?: string;
  argomenti?: string[];
  identita?: MeasureIdentity;
}

export type SearchMeasuresAnswer =
  | {
      esito: 'risultati';
      autorita: MeasureAuthority;
      pagina: number;
      per_pagina: number;
      /** Absent when the list does not state how many it holds. */
      totale?: number;
      risultati: MeasureSearchResult[];
      tipi: MeasureKindOption[];
    }
  | { esito: 'fonte_non_raggiungibile'; fonte: string; riprova_alle?: string; sospesa?: boolean }
  | { esito: 'richiesta_non_valida'; errori?: Record<string, string> }
  | { esito: 'errore_interno' };

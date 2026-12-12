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
}

export interface MeasureCandidate {
  identita: MeasureIdentity | null;
  attributi: MeasureAttributes;
}

export type FetchMeasureAnswer =
  | ({ esito: 'trovata' } & MeasureDocument)
  | { esito: 'ambigua'; candidati: MeasureCandidate[] }
  | { esito: 'non_trovata'; motivo: 'inesistente' | 'non_disponibile' | 'non_verificabile' }
  | { esito: 'fonte_non_raggiungibile'; fonte: string }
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

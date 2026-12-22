import type { Materia } from './studia';

/** The bank of exam traces (`/api/lingo/simulazioni/tracce`, spec 2026-12-03-learn-exam-traces-design, part 1a). */
export type TipoProva = 'PARERE_MOTIVATO' | 'ATTO_GIUDIZIARIO';

/** Where a trace comes from, as the server says it. */
export interface OrigineTraccia {
  etichetta: string;
  /** The exam session's year, null when the trace is not one of a session. */
  sessione: number | null;
  /** The law it was written for may have changed since. */
  daAttualizzare: boolean;
  /** The collection the text was taken from (absent from a server before T210). */
  raccolta?: { nome: string | null; url: string } | null;
  /** What the reader must be told about the text: a third party's text is not checked against the official one. */
  avviso?: string | null;
}

/** A session held with no written test, hence with no trace («Nessuna prova scritta (orale rafforzato)»). */
export interface SessioneSenzaScritto {
  sessione: number;
  nota: string;
}

export interface TracciaInLista {
  id: string;
  titolo: string;
  materia: Materia;
  tipoProva: TipoProva;
  /** The kind of act, in snake_case («appello_penale»). */
  sottoTipoAtto: string;
  origine: OrigineTraccia;
}

/** The conditions of the written test being prepared: the server's, no legal fact is written in the web. */
export interface CondizioniProva {
  sessione: number;
  durataOre: number;
  testiAmmessi: string;
  fonte: string;
}

export interface Traccia extends TracciaInLista {
  testoTraccia: string;
  condizioni: CondizioniProva;
}

export interface PaginaTracce {
  items: TracciaInLista[];
  total: number;
  limit: number;
  offset: number;
  /** Absent from a server before T210. */
  sessioniSenzaScritto?: SessioneSenzaScritto[];
}

/** The whole bank, and the sessions that have no trace because they had no written test. */
export interface ElencoTracce {
  tracce: TracciaInLista[];
  sessioniSenzaScritto: SessioneSenzaScritto[];
}

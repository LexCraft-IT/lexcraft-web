/**
 * The Massimario's review paragraphs citing a norm: mirrors the Python API's `/fetch_rassegne`
 * (`services/visualex/visualex_api/services/massimario/store.py`, `_item`), snake_case verbatim —
 * never invent camelCase fields. A decision carries no label: the web writes it from the fields
 * (`formatDecisionShort`).
 */
export interface RassegnaPronuncia {
  key: string | null;
  corte: string;
  archivio: string | null;
  numero: number;
  anno: number | null;
  sezione: string | null;
  rv: string[];
}

export interface RassegnaEvidenziazione {
  start: number;
  end: number;
  citazione: string;
  comma: string | null;
}

export interface RassegnePasso {
  id: string;
  anno: number;
  archivio: string;
  volume: { id: number; numero: number | null; titolo: string };
  parte: { nome: string; titolo: string } | null;
  capitolo: { nome: string; titolo: string } | null;
  sezione: { id: number; numero: string; titolo: string };
  autori: string[];
  url: string;
  testo: string;
  evidenziazioni: RassegnaEvidenziazione[];
  pronunce: RassegnaPronuncia[];
  fonte: string;
}

export interface RassegneResponse {
  urn: string;
  total: number;
  anni: { anno: number; passi: number }[];
  archivi: string[];
  anno: number | null;
  items: RassegnePasso[];
  next_cursor: string | null;
}

export interface RassegneQuery {
  urn: string;
  anno?: number;
  archivio?: 'civile' | 'penale';
  cursor?: string;
  /** the words to search for (`searchWords`), joined by spaces; sent in the body, never in an address */
  q?: string;
}

/** An article a passage cites: its URN and the words that cite it there. */
export interface RassegnaArticolo {
  urn: string;
  citazione: string;
}

/** A passage found by `/search_rassegne`: the panel's passage (no highlight) and the articles it cites. */
export interface RassegnaRisultato extends RassegnePasso {
  articoli: RassegnaArticolo[];
}

/** `/search_rassegne`'s answer: `volumi` 0 means no store is built on this installation. */
export interface RassegneSearchResponse {
  total: number;
  volumi: number;
  archivi: { archivio: string; passi: number }[];
  /** The matches per review's year, newest first, whatever the years kept (core #915); absent from an older API. */
  anni?: { anno: number; passi: number }[];
  items: RassegnaRisultato[];
  next_cursor: string | null;
}

export interface RassegneSearchQuery {
  /** the words (`searchWords`), joined by spaces; sent in the body, never in an address */
  q: string;
  archivio?: 'civile' | 'penale';
  /** The reviews' years kept, and the order (core #915): the topic search's one year filter. */
  anno_dal?: number;
  anno_al?: number;
  ordine?: 'desc' | 'asc';
  cursor?: string;
}

/**
 * The volumes read as books (the view «Volumi»): mirrors `/fetch_rassegne_volumi`, `/fetch_rassegne_indice` and
 * `/fetch_rassegne_capitolo` (`store.py`: `catalogue`, `volume_index`, `chapter`), snake_case verbatim.
 */
export interface RassegnaVolume {
  id: number;
  anno: number;
  /** `misto` for the one volume of both archives */
  archivio: string;
  numero: number | null;
  titolo: string;
  passi: number;
}

export interface RassegneVolumiResponse {
  volumi: RassegnaVolume[];
}

export interface RassegnaIndiceSezione {
  id: number;
  numero: string;
  titolo: string;
  passi: number;
}

/** A chapter of the index; a section outside any chapter comes as one with `id` null and no name, holding it alone. */
export interface RassegnaIndiceCapitolo {
  id: number | null;
  nome: string;
  titolo: string;
  autori: string[];
  passi: number;
  sezioni: RassegnaIndiceSezione[];
}

/** A part of the index; what sits outside any part comes under one with `nome` and `titolo` null. */
export interface RassegnaIndiceParte {
  nome: string | null;
  titolo: string | null;
  capitoli: RassegnaIndiceCapitolo[];
}

export interface RassegnaIndiceResponse {
  volume: RassegnaVolume;
  parti: RassegnaIndiceParte[];
}

/** A passage read in its chapter: its `id` and `testo` are the ones the panel and the search give. */
export interface RassegnaCapitoloPasso {
  id: string;
  testo: string;
  articoli: RassegnaArticolo[];
  pronunce: RassegnaPronuncia[];
}

export interface RassegnaCapitoloSezione {
  id: number;
  numero: string;
  titolo: string;
  url: string;
  items: RassegnaCapitoloPasso[];
}

/** The unit before or after: the section that opens it, what it is and its name (a section's `nome` is its number). */
export interface RassegnaVicino {
  sezione: number;
  tipo: 'capitolo' | 'sezione';
  nome: string;
  titolo: string;
}

export interface RassegnaCapitoloResponse {
  volume: Omit<RassegnaVolume, 'passi'>;
  archivio: string;
  parte: { nome: string; titolo: string } | null;
  /** null: a section outside any chapter, read alone */
  capitolo: { id: number; nome: string; titolo: string; autori: string[] } | null;
  sezioni: RassegnaCapitoloSezione[];
  passi: number;
  precedente: RassegnaVicino | null;
  successivo: RassegnaVicino | null;
  fonte: string;
}

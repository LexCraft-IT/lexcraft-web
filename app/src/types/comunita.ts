/** Learn's community cards (`/api/lingo/comunita`, spec 2026-12-19-learn-community-cards-design §4.2–4.3). */
import type { FormatoScheda, Materia, Scheda, TipoScheda } from './studia';
import type { ReportReason } from './moderation';

/** How the author's name was decided: the Forum's profile view, or a reason there is none to show. */
export type IdentitaAutore = 'real_name' | 'pseudonym' | 'username' | 'deleted' | 'withdrawn' | 'hidden';

export interface AutoreScheda {
  /** null when the author is not shown (an account gone, a name withdrawn, a card proposed under the first notice). */
  id: string | null;
  name: string;
  identity: IdentitaAutore;
  qualification: string | null;
  score: number | null;
}

/** The licence a card was proposed under, read from its text version; null when the server knows none. */
export type LicenzaScheda = 'CC BY 4.0' | 'CC BY-SA 4.0';

/** A card as the community's page shows it: the card, its author, its licence and what the reader did with it. */
export interface SchedaPubblica extends Scheda {
  autore: AutoreScheda;
  licenza: LicenzaScheda | null;
  /** The sum of the votes, «utile» +1 and «non utile» −1. */
  punteggio: number;
  /** This reader's vote: 1 «utile», −1 «non utile», 0 none. */
  mioVoto: -1 | 0 | 1;
  /** In this reader's review. */
  aggiunta: boolean;
  /** Written by this reader: no vote, no report and no addition on it. */
  mia: boolean;
}

export type StatoComunita = 'proposta' | 'validata';
export type OrdineComunita = 'recenti' | 'votate';

export interface FiltriComunita {
  materia?: Materia;
  formato?: FormatoScheda;
  tipo?: TipoScheda;
  stato?: StatoComunita;
  normaKey?: string;
  decisionKey?: string;
  q?: string;
  ordine?: OrdineComunita;
  limit?: number;
  offset?: number;
}

/** What a vote answers: the score as it stands and this reader's vote. */
export interface EsitoVoto {
  punteggio: number;
  mioVoto: -1 | 0 | 1;
}

export type MotivoSegnalazione = ReportReason;

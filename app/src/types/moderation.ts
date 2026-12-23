/**
 * The Community's moderation as the server sends it (`apps/server/src/controllers/forumModerationController.ts`): the
 * reports grouped by the contribution they are about. Who reported is never named.
 */
import type { Materia, Scheda } from './studia';

/** Why a contribution is reported, and the category it is hidden under: the server's closed list. */
export type ReportReason = 'offensivo' | 'dati_personali' | 'spam' | 'fuori_tema' | 'diritti' | 'altro';

/** A discussion, or a reply or a comment under it. */
export type ContributionKind = 'thread' | 'comment';

export type ReportQueueStatus = 'pending' | 'resolved' | 'dismissed';

export interface ReportEntry {
  reason: ReportReason;
  details: string | null;
  status: ReportQueueStatus;
  createdAt: string;
  /** The text as it was when it was reported. */
  reportedText: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export interface ReportedContribution {
  kind: ContributionKind;
  itemId: string;
  threadId: string;
  materia: Materia | null;
  count: number;
  reasons: ReportReason[];
  firstReportedAt: string;
  reports: ReportEntry[];
  /** Its author deleted it for good: only the reports' copies of the text remain. */
  deleted: boolean;
  item: {
    title: string | null;
    body: string;
    /** The account's username: for the owners and the whole Community's moderators, null for a subject's. */
    author: string | null;
    /** The name of the Forum's profile, when there is one. */
    authorName: string | null;
    authorId: string | null;
    isHidden: boolean;
    hiddenReason: ReportReason | null;
    emptied: boolean;
    editedAt: string | null;
  } | null;
  anchor: {
    normaKey: string;
    articleId: string;
    articleLabel: string | null;
    decisionLabel: string | null;
    passage: string | null;
  } | null;
}

export interface ReportQueueResponse {
  data: ReportedContribution[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export type AppealStatus = 'pending' | 'upheld' | 'rejected';

/** An author's appeal to the owners against a hiding, once per hiding. */
export interface Appeal {
  id: string;
  kind: ContributionKind;
  itemId: string;
  threadId: string;
  status: AppealStatus;
  text: string;
  createdAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
  materia: Materia | null;
  item: { title: string | null; body: string; category: ReportReason | null; hidden: boolean; emptied: boolean } | null;
  /** What the moderator wrote in the log when hiding it. */
  hidingReason: string | null;
}

export interface AppealQueueResponse {
  data: Appeal[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export type ProfileReportStatus = 'pending' | 'confirmed' | 'dismissed';

/** The reports «non è chi dice di essere» on one profile, grouped; the owners' alone. Who reported is never named. */
export interface ReportedProfile {
  profileId: string;
  /** The account was deleted, or the profile moved to a pseudonym and took a new id. */
  deleted: boolean;
  profile: { name: string; identity: 'real_name' | 'pseudonym'; qualification: string; withdrawn: boolean } | null;
  /** To check who it is: the account behind the profile. */
  account: { username: string; email: string } | null;
  count: number;
  firstReportedAt: string;
  reports: Array<{ details: string | null; status: ProfileReportStatus; createdAt: string; resolvedAt: string | null; resolutionNote: string | null }>;
}

export interface ProfileReportsResponse {
  data: ReportedProfile[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

/** One report on a Learn card, as the server sends it: who reported is never named. */
export interface CardReportEntry {
  motivo: ReportReason;
  dettagli: string | null;
  stato: string;
  createdAt: string;
  /** The card's text as it was when reported. */
  testoSegnalato: string | null;
  risoltaIl: string | null;
  notaRisoluzione: string | null;
}

/** The card whole, hidden or not, with its score. */
export type ReportedCardBody = Pick<Scheda, 'id' | 'istituto' | 'domanda' | 'risposta' | 'spiegazione' | 'stato' | 'formato' | 'vero' | 'ancore' | 'sentenze' | 'nascosta' | 'generataConIa'> & {
  punteggio: number;
};

/** The reports on one Learn card, grouped, the oldest first (`/moderation/card-reports`). */
export interface ReportedCard {
  cardId: string;
  /** The card is gone for good: only the reports' copies of its text remain. */
  deleted: boolean;
  materia: Materia | null;
  card: ReportedCardBody | null;
  reports: CardReportEntry[];
}

export interface CardReportsResponse {
  data: ReportedCard[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

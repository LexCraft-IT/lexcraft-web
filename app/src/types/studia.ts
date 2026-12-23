/** VisuaLex Studia: the study cards (`/api/lingo/cards`). The UI says «scheda»; the code keeps the API's names. */

export type Materia =
  | 'DIRITTO_CIVILE'
  | 'DIRITTO_PENALE'
  | 'DIRITTO_AMMINISTRATIVO'
  | 'DIRITTO_PROCESSUALE_CIVILE'
  | 'DIRITTO_PROCESSUALE_PENALE';
export type StatoScheda = 'BOZZA_PERSONALE' | 'PROPOSTA_COMMUNITY' | 'VALIDATA' | 'DA_RIVEDERE' | 'ARCHIVIATA';
export type TipoScheda = 'ISTITUTO_DEFINIZIONE' | 'DISTINZIONE_CONCETTUALE' | 'CASO_APPLICATIVO' | 'REQUISITO_FORMA_ATTO';

/** How a card is asked (Learn community cards spec §3.1): `tipo` says what it is about, `formato` how it is asked. */
export type FormatoScheda = 'DOMANDA_RISPOSTA' | 'VERO_FALSO' | 'COMPLETAMENTO';

/** A court decision a card rests on: the dossier resolver's key and its citation. */
export interface SentenzaScheda {
  decisionKey: string;
  etichetta: string;
}

/** Why a moderator hid a card (the Forum's closed list). */
export type MotivoNascosta = 'offensivo' | 'dati_personali' | 'spam' | 'fuori_tema' | 'diritti' | 'altro';

export interface AncoraScheda {
  normaKey: string;
  articleId: string;
  /** The official URN of the article, cut from the address the reader holds. */
  urn: string;
  isPrimary: boolean;
}

/** What a validator judged against a card: only the two verdicts that carry a reason, and never who gave it. */
export interface RilievoValidatore {
  giudizio: 'MIGLIORABILE' | 'ERRATA';
  motivazione: string;
  createdAt: string;
}

/** The validators' votes on a card, counted, and the approvals that validate it: never who voted. */
export interface Validazione {
  favorevoli: number;
  soglia: number;
  migliorabili: number;
  errate: number;
}

export interface Scheda {
  id: string;
  materia: Materia;
  istituto: string;
  tipo: TipoScheda;
  domanda: string;
  risposta: string;
  spiegazione: string | null;
  stato: StatoScheda;
  createdAt: string;
  updatedAt: string;
  /** How the card is asked; a card read from an older server has none, which means question and answer. */
  formato?: FormatoScheda;
  /** Whether the statement is true: set exactly for `VERO_FALSO`. */
  vero?: boolean | null;
  ancore: AncoraScheda[];
  /** The decisions the card rests on, 0–5. */
  sentenze?: SentenzaScheda[];
  /** Hidden by the moderators: when, and the reason; null (or absent) when it is not. */
  nascosta?: { il: string; motivo: MotivoNascosta | string } | null;
  /** The connected application that wrote the card; null for a card written here. */
  origine: { clientName: string | null } | null;
  /** Written with AI, as the server decides; absent from an older server. */
  generataConIa?: boolean;
  /** Carried where the card is read as public; never by the validators' queue, where it would lead the vote. */
  validazione?: Validazione | null;
  /** Approvals so far. Only the card read by its id (`studiaService.get`) carries it, with `rilievi`. */
  approvazioni?: number | null;
  rilievi?: RilievoValidatore[];
  /** The community's score (the sum of the votes) and the reports still open: only the validators' queue carries them. */
  punteggio?: number;
  segnalazioniAperte?: number;
  /**
   * The day of the next review, 'YYYY-MM-DD' in Rome; null when the user has never reviewed the card or it can no longer be reviewed.
   * Carried by the list (`/lingo/cards`); absent where the card is read some other way.
   */
  prossimoRipasso?: string | null;
}

/** A card in the reader's panel: the community's come with the validation (PR B). */
export interface SchedaDellArticolo extends Scheda {
  comunita: boolean;
  approvazioni: number | null;
}

/**
 * A text the user must accept before an action (the notice for proposing a card), as the server's
 * current version of it. Nothing of its wording is in the web app.
 */
export interface TestoDaAccettare {
  id: string;
  /**
   * The card proposal's notice, the MERL-T notice (answered through the consent screen), or the declaration on one's
   * study material, accepted in «Percorsi» before the first course.
   */
  chiave: 'PROPOSTA_SCHEDA' | 'INFORMATIVA_MERLT' | 'MATERIALE_STUDIO' | 'CONTRIBUTO_COMMUNITY';
  versione: number;
  titolo: string;
  corpo: string;
  /** The checkbox's label. */
  conferma: string;
  /** The button's label. */
  azione: string;
}

/** `GET /lingo/testi/:chiave`: the current version, and whether this user has accepted it. */
export interface TestoCorrente extends TestoDaAccettare {
  accettata: boolean;
}

/** What a validator can say about a card. */
export type Giudizio = 'APPROVATA' | 'MIGLIORABILE' | 'ERRATA';

/**
 * Proposing a card answers the card, with the points it earned (`xp`, Gymnasium XP spec §5.3), or the notice to
 * accept first, which carries none (the 409).
 */
export type EsitoProposta = (Scheda & { xp?: XpEsito }) | { richiedeTesto: TestoDaAccettare };

/** What the form sends: anchors as references («art. 1453 c.c.»), which the server resolves and checks. */
export interface SchedaInput {
  materia: Materia;
  istituto: string;
  tipo: TipoScheda;
  domanda: string;
  /** Required, except for a fill-in-the-blank card: left out, the server writes the text with its gaps filled. */
  risposta?: string;
  spiegazione?: string;
  /** Sent only when not question and answer, so a card of that format is sent as it always was. */
  formato?: FormatoScheda;
  /** Only for `VERO_FALSO`, and required there. */
  vero?: boolean;
  /** 0–10: a card may rest on no norm at all, the institute then being its only subject. */
  ancore: Array<{ riferimento: string; principale?: boolean }>;
  /** 0–5 decisions by citation («Cass. civ., n. 31310/2024»), resolved by the server. */
  sentenze?: Array<{ riferimento: string }>;
}

export interface FiltriSchede {
  materia?: Materia;
  stato?: StatoScheda;
  tipo?: TipoScheda;
  /** Any anchor on this act (the norm key, e.g. `codice_civile`). */
  normaKey?: string;
  q?: string;
  origine?: 'applicazione';
  /** Only the cards whose next review is today or earlier. */
  dovuteOggi?: 'true';
  ordine?: 'recenti' | 'materia';
  limit?: number;
  offset?: number;
}

/** An anchor the server could not verify, with its words: shown on the chip that failed. */
export interface EsitoAncoraRifiutata {
  outcome: 'not_recognised' | 'does_not_exist' | 'ambiguous' | 'unavailable';
  reference: string;
  detail: string;
}

export interface EsitoRifiuto {
  outcome: 'refused';
  detail: string;
  anchors?: EsitoAncoraRifiutata[];
}

export type EsitoCreazione = { outcome: 'created'; id: string } | EsitoRifiuto;
export type EsitoModifica = { outcome: 'updated'; card: Scheda } | EsitoRifiuto;

/** What moving cards to the trash answers: the ids moved, and those that are not the user's or not deletable. */
export interface EsitoCestino {
  trashId?: string;
  moved: string[];
  notFound: string[];
  notDeletable: string[];
}

export type Voto = 1 | 2 | 3 | 4;

/** A card of the review session: `nuova` when never reviewed, `anteprima` the days FSRS would schedule for each grade. */
export interface SchedaDiRipasso extends Scheda {
  nuova: boolean;
  comunita: boolean;
  anteprima: Record<`${Voto}`, number>;
  /** A course's session (`?corso=`, «Percorsi» S2): a check card, already reviewed and not due, after the due and new ones. */
  verifica?: boolean;
}

export interface SessioneRipasso {
  /** `verifica`: a course's check cards, in a session narrowed to it (`?corso=`). */
  conteggi: { dovute: number; nuove: number; verifica?: number };
  /** Due cards first, then new ones. */
  cards: SchedaDiRipasso[];
}

/** What the person answered on a card that can be checked; absent for question and answer. */
export type RispostaRevisione = { vero: boolean } | { lacune: string[] };

export interface RevisioneInput {
  cardId: string;
  rating: Voto;
  /** Milliseconds from the question shown to the grade. */
  durataMs?: number;
  /** `{ vero }` for true/false, `{ lacune }` (one per gap, in order) for fill-in-the-blank; never for question and answer. */
  risposta?: RispostaRevisione;
}

/** Today's goal as a recorded grade leaves it; `appenaRaggiunto` on the one grade that made the day count. */
export interface OggiDelVoto {
  /** The Rome day of the goal, 'YYYY-MM-DD'. */
  giorno: string;
  ripassi: number;
  obiettivo: number;
  raggiunto: boolean;
  appenaRaggiunto: boolean;
  /** The streak in days, today included once it counts. */
  serie: number;
}

/** `registrata: false`: the card had already been graded today (another device), so nothing was written and there is no `oggi`. */
export interface EsitoRevisione {
  /** For a card that can be checked: whether the answer was right, and each gap. */
  esito?: { esatta: boolean; lacune?: boolean[] };
  registrata: boolean;
  prossimoRipasso: string;
  scheduledDays: number;
  oggi?: OggiDelVoto;
  /** The points the grade earned; only on a recorded grade. */
  xp?: XpEsito;
}

export interface PreferenzeStudio {
  nuoveAlGiorno: number;
  /** The reviews that make a day count for the streak (1–200). */
  ripassiAlGiorno: number;
  /** The subjects whose validated community cards enter the review. */
  materieComunita: Materia[];
}

/** A day of the last seven: counted, a rest that kept the streak, missed, or today still open. */
export type StatoGiorno = 'fatto' | 'riposo' | 'saltato' | 'oggi';

export interface ConteggiStati {
  nuove: number;
  apprendimento: number;
  consolidate: number;
}

/** A Rome day of the activity calendar; days with nothing are left out. */
export interface GiornoAttivita {
  giorno: string;
  ripassi: number;
  nuove: number;
  sbagliate: number;
  /** The day counted for the streak (always the whole day's, whatever the subject asked). */
  valido: boolean;
  riposo: boolean;
}

/**
 * Gymnasium's level (Gymnasium XP spec §4, §5.3), computed by the server from its ledger on every read: never
 * stored, never computed here. Seen by its owner only (G-316).
 */
export interface XpLivello {
  /** From 1, no ceiling. */
  livello: number;
  /** Every point earned. */
  totale: number;
  /** The points earned inside the current level. */
  nelLivello: number;
  /** What the next level costs in all: `nelLivello` of `perIlProssimo`. */
  perIlProssimo: number;
  /** The points earned on today's Rome day. */
  oggi: number;
}

/** The missions' ids, the server's catalogue in its order (Gymnasium XP spec §3.1). */
export type MissioneId = 'dovute' | 'nuove' | 'obiettivo' | 'materia-ferma' | 'scrivi' | 'convalida' | 'caso' | 'settimana' | 'consolida';

/**
 * A credit just written: a mission done, and what it was worth. The courses' missions («Completa un modulo», «Supera un
 * percorso», «Percorsi» S2) are credited too, never listed among the day's missions.
 */
export interface XpCredito {
  missione: MissioneId | 'modulo' | 'percorso' | 'lezione';
  punti: number;
}

/** What a grade, a proposal or a vote earned (`crediti` may be empty); `nuovoLivello` on the event that crossed a level. */
export interface XpEsito {
  crediti: XpCredito[];
  livello: XpLivello;
  nuovoLivello: boolean;
}

/**
 * A mission as the server decides it (Gymnasium XP spec §5.3): `fatta` if and only if its credit exists. `progresso`
 * is absent for «scrivi», «caso» and a `vuota` with nothing to count; `motivo` only on «nuove» not done (the daily
 * quota stops it); `materia` only on «materia-ferma».
 */
export interface MissioneServer {
  id: MissioneId;
  gruppo: 'giornaliera' | 'settimanale' | 'lungo';
  /** One of «Le missioni di oggi». */
  principale: boolean;
  punti: number;
  stato: 'fatta' | 'aperta' | 'vuota' | 'in-arrivo';
  progresso?: { fatte: number; di: number };
  motivo?: 'quota';
  materia?: Materia;
}

/** Everything the dashboard draws (`GET /lingo/srs/progressi`, Studia progress spec §5.2). Days are Rome days, 'YYYY-MM-DD'. */
export interface Progressi {
  oggi: { giorno: string; ripassi: number; obiettivo: number; raggiunto: boolean; dovute: number; nuove: number };
  serie: { attuale: number; record: number; ultimiGiorni: { giorno: string; stato: StatoGiorno }[] };
  stati: ConteggiStati;
  materie: (ConteggiStati & { materia: Materia; ripassi30: number })[];
  calendario: GiornoAttivita[];
  prossimi: { giorno: string; schede: number }[];
  /**
   * The level, the missions and the credits this read wrote: the whole day's, never narrowed by `materia`. Absent
   * from a server without the points (#253): the page draws no level bar and no mission, and the rest stays.
   */
  livello?: XpLivello;
  /** In catalogue order; «convalida» only for a validator. */
  missioni?: MissioneServer[];
  crediti?: XpCredito[];
}

/**
 * An institute's stop on the road (`GET /lingo/srs/percorso`, Gymnasium restyle spec §6, G5): the cards of the
 * user's review scope in one institute, by the same three states as `Progressi.materie`. `dovute` is no fourth
 * state: the cards studied and due by the end of today in Rome, a subset of `apprendimento + consolidate`.
 * `istituto` is the card's own label, passed back verbatim to narrow the session.
 */
export interface TappaIstituto extends ConteggiStati {
  materia: Materia;
  istituto: string;
  dovute: number;
}

/**
 * An exercise of a short lesson (LC63, `POST /lingo/lezioni`), as the server sends it: never its key, which comes
 * with the answer (`EsitoEsercizio.soluzione`). Every word is a card's.
 */
export type EsercizioLezione = { generataConIa?: true } & (
  | { tipo: 'scelta'; domanda: string; opzioni: string[] }
  | { tipo: 'vero-falso'; domanda: string; affermazione: string }
  | { tipo: 'abbina'; norme: string[]; istituti: string[] }
  | { tipo: 'completa'; domanda: string; testo: string; opzioni: string[] }
);

export interface Lezione {
  id: string;
  materia: Materia;
  esercizi: EsercizioLezione[];
}

/** An answer: an option's index, true or false, or for each article the index of its institute. */
export type RispostaEsercizio = number | boolean | number[];

/** The server's grading of one answer; `fine` with the answer that ended the lesson, with what the server credited. */
export interface EsitoEsercizio {
  registrata: boolean;
  indice: number;
  giusta: boolean;
  soluzione: RispostaEsercizio;
  fine?: { giuste: number; totale: number; xp: XpEsito };
}

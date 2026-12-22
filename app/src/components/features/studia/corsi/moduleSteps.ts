import type { DomandaModulo, EsitoRisposta, ModuloLezione } from '../../../../types/corsi';
import type { Span } from './lessonFormat';
import { isHighlightColor } from '../../../../utils/highlightColors';
import type { FaseRichiamo } from './RecallStep';

/**
 * The steps of a module's session (courses spec §5, §6.5): «Passo 4 di 11 · Richiamo», never a bar of every step. The start,
 * the reading and the recall of each block, the quiz, the open question, the end.
 */
export type Passo =
  /** What the module is for, its pre-questions (§5, step 1), and «Inizia il modulo». */
  | { tipo: 'inizio' }
  | { tipo: 'lettura'; blocco: number }
  | { tipo: 'richiamo'; blocco: number }
  | { tipo: 'quiz' }
  | { tipo: 'aperta' }
  /** The summary, the judgement of the drafts and the module's end (§5, step 7): counted as no step. */
  | { tipo: 'fine' };

/** A withdrawn module is read, not answered: its quiz and open question are no steps. */
export function moduleSteps(modulo: Pick<ModuloLezione, 'blocchi' | 'quiz' | 'domandaAperta' | 'ritirato'>): Passo[] {
  return [
    { tipo: 'inizio' },
    ...modulo.blocchi.flatMap((_, blocco): Passo[] => [
      { tipo: 'lettura', blocco },
      { tipo: 'richiamo', blocco },
    ]),
    ...(modulo.quiz.length > 0 && !modulo.ritirato ? [{ tipo: 'quiz' } as const] : []),
    ...(modulo.domandaAperta && !modulo.ritirato ? [{ tipo: 'aperta' } as const] : []),
    { tipo: 'fine' },
  ];
}

export const STEP_NAME: Record<Passo['tipo'], string> = {
  inizio: 'Prima di leggere',
  lettura: 'Lettura',
  richiamo: 'Richiamo',
  quiz: 'Quiz',
  aperta: 'Domanda aperta',
  fine: 'Fine del modulo',
};

/** «Passo 4 di 9 · Richiamo»: the end is no step, and says only «Fine del modulo». */
export function stepLine(index: number, steps: readonly Passo[]): string {
  const step = steps[index];
  if (step.tipo === 'fine') return STEP_NAME.fine;
  return `Passo ${index + 1} di ${steps.filter((s) => s.tipo !== 'fine').length} · ${STEP_NAME[step.tipo]}`;
}

/** A comfort pause is suggested every 25 minutes or so (§5, step 2): a suggestion, never a timer that closes anything. */
export const PAUSE_EVERY_MS = 25 * 60 * 1000;

/** What closing loses (§6.5: «Quello che hai scritto si perde»); highlights are lost too, and said. */
export function stopMessage(written: boolean, highlighted: boolean): string {
  const lost = written && highlighted ? 'Quello che hai scritto e le evidenziazioni si perdono.' : written ? 'Quello che hai scritto si perde.' : 'Le evidenziazioni si perdono.';
  return `${lost} Le risposte date restano registrate e il passo raggiunto resta su questo dispositivo.`;
}

const STORAGE_KEY = 'visualex.studia.percorsi.passo';
/** The session's work on a module's blocks, in this tab only (`sessionStorage`). */
const WORK_KEY = 'visualex.studia.percorsi.lavoro';

/**
 * The step reached, kept on this device only (§6.5, §8: it never reaches the server) and forgotten at every sign-in,
 * sign-up and sign-out with the rest of what this browser drew of Gymnasium (`useAuth`, as `seenProgress`, G-316).
 * Private mode or a full store keep nothing: the module starts again from its first step.
 */
function readAll(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** The step reached in a module, if this browser kept one within its steps. */
export function readStepReached(moduloId: string, count: number): number | null {
  const step = readAll()[moduloId];
  return Number.isInteger(step) && step > 0 && step < count ? step : null;
}

export function saveStepReached(moduloId: string, step: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readAll(), [moduloId]: step }));
  } catch {
    // Private mode or a full store: the module starts again from its first step.
  }
}

/**
 * Forgets what this browser kept of the modules: the steps reached and the work of this tab. At every sign-in, sign-up
 * and sign-out (`useAuth`), as `seenProgress` (G-316): the next person on the browser never finds the last one's recall.
 */
export function forgetModuleSessions(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode: nothing was kept.
  }
  try {
    sessionStorage.removeItem(WORK_KEY);
  } catch {
    // Private mode: nothing was kept.
  }
}

/** A block's highlights, free recall and recall phase: the session's alone, never sent (§8). */
/** A note not saved yet: `id` when it is one already there, being edited. */
export interface NoteDraft {
  id?: string;
  inizio: number;
  citazione: string;
  testo: string;
}

export interface BlockWork {
  spans: Span[];
  scritto: string;
  fase: FaseRichiamo;
  /** The note being written on this block. */
  nota?: NoteDraft | null;
}

export const EMPTY_WORK: BlockWork = { spans: [], scritto: '', fase: 'scrivi' };

const PHASES: readonly FaseRichiamo[] = ['scrivi', 'confronta', 'domande'];
/** `[start, end]`, or with its colour since the lessons took the reader's highlighter (A4): one saved before reads as yellow. */
const isSpan = (v: unknown): v is Span => Array.isArray(v)
  && (v.length === 2 || (v.length === 3 && isHighlightColor(v[2])))
  && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 0 && v[1] > v[0];
const isDraft = (v: unknown) => {
  const n = v as Partial<NoteDraft> | null | undefined;
  return n == null || (typeof n === 'object' && Number.isInteger(n.inizio) && typeof n.citazione === 'string' && typeof n.testo === 'string');
};
const isWork = (v: unknown): v is BlockWork => {
  const w = v as Partial<BlockWork> | null;
  return !!w && typeof w === 'object' && typeof w.scritto === 'string' && PHASES.includes(w.fase as FaseRichiamo) && Array.isArray(w.spans) && w.spans.every(isSpan) && isDraft(w.nota);
};
const hasWork = (w: BlockWork) => w.scritto !== '' || w.spans.length > 0 || w.fase !== 'scrivi' || Boolean(w.nota);

function readAllWork(): Record<string, Record<string, BlockWork>> {
  try {
    const raw = sessionStorage.getItem(WORK_KEY);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, Record<string, BlockWork>>) : {};
  } catch {
    return {};
  }
}

/**
 * A module's work kept in this tab (§6.5, review of #374): the free recall, the highlights and the recall's phase survive
 * a reload, the browser's back and a swipe back, and return with the module; they go with the tab, with «Interrompi»
 * and at sign-in or sign-out. `sessionStorage`, never the server (§8). What does not read as work is dropped.
 */
export function readWork(moduloId: string): Record<string, BlockWork> {
  const stored = readAllWork()[moduloId];
  if (!stored || typeof stored !== 'object') return {};
  return Object.fromEntries(Object.entries(stored).filter(([, w]) => isWork(w)));
}

export function saveWork(moduloId: string, work: Record<string, BlockWork>): void {
  const kept = Object.fromEntries(Object.entries(work).filter(([, w]) => hasWork(w)));
  const all = readAllWork();
  if (Object.keys(kept).length > 0) all[moduloId] = kept;
  else delete all[moduloId];
  try {
    if (Object.keys(all).length > 0) sessionStorage.setItem(WORK_KEY, JSON.stringify(all));
    else sessionStorage.removeItem(WORK_KEY);
  } catch {
    // Private mode or a full store: the work lives as long as the page.
  }
}

export const forgetWork = (moduloId: string) => saveWork(moduloId, {});

/**
 * The module with one item graded as the server answered (`POST …/risposte`): its outcome and every option's
 * explanation. An answer opens the module on the server (§10.4), so a module «da iniziare» is «in corso» from it.
 */
export function withOutcome(modulo: ModuloLezione, domandaId: string, esito: EsitoRisposta): ModuloLezione {
  const explained = new Map(esito.opzioni.map((o) => [o.chiave, o.spiegazione]));
  const merged = mapItem(modulo, domandaId, (domanda) => ({
    ...domanda,
    opzioni: domanda.opzioni.map((o) => ({ ...o, spiegazione: explained.get(o.chiave) ?? o.spiegazione })),
    // A first answer is never flagged yet; the answer does not carry the day it was graded.
    risposta: { scelta: esito.scelta, corretto: esito.corretto, corretta: esito.corretta, segnalata: domanda.risposta?.segnalata ?? false },
  }));
  return { ...merged, stato: modulo.stato === 'da-iniziare' ? 'in-corso' : modulo.stato };
}

/** The module with one answered item flagged («Segnala un errore», §5.1). */
export const withFlag = (modulo: ModuloLezione, domandaId: string): ModuloLezione =>
  mapItem(modulo, domandaId, (domanda) => (domanda.risposta ? { ...domanda, risposta: { ...domanda.risposta, segnalata: true } } : domanda));

function mapItem(modulo: ModuloLezione, domandaId: string, change: (domanda: DomandaModulo) => DomandaModulo): ModuloLezione {
  const on = (domanda: DomandaModulo) => (domanda.id === domandaId ? change(domanda) : domanda);
  return {
    ...modulo,
    blocchi: modulo.blocchi.map((blocco) => ({ ...blocco, richiamo: blocco.richiamo.map(on) })),
    quiz: modulo.quiz.map(on),
    domandaAperta: modulo.domandaAperta && on(modulo.domandaAperta),
  };
}

/** The share of the quiz from which the open question is written from memory, with no options (the server's rule). */
export const OPEN_QUESTION_PERCENT = 70;

/** The quiz as answered so far: the outcomes are the server's, counted here as they come (the share rounds down, as there). */
export function quizScore(quiz: readonly DomandaModulo[]): { totale: number; risposte: number; giuste: number; percentuale: number; completo: boolean } {
  const risposte = quiz.filter((d) => d.risposta).length;
  const giuste = quiz.filter((d) => d.risposta?.corretto).length;
  return { totale: quiz.length, risposte, giuste, percentuale: quiz.length ? Math.floor((giuste * 100) / quiz.length) : 0, completo: risposte === quiz.length };
}

/** How many of the module's items the user flagged. */
export const flaggedCount = (modulo: ModuloLezione): number =>
  [...modulo.blocchi.flatMap((b) => b.richiamo), ...modulo.quiz, ...(modulo.domandaAperta ? [modulo.domandaAperta] : [])].filter((d) => d.risposta?.segnalata).length;

/** A rubric's ticks with one criterion ticked or unticked, in order. */
export const toggled = (ticks: readonly number[], i: number): number[] => (ticks.includes(i) ? ticks.filter((x) => x !== i) : [...ticks, i].sort((a, b) => a - b));

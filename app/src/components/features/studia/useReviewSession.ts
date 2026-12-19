import { useCallback, useEffect, useRef, useState } from 'react';
import { isOnlineSection } from '../../../services/api';
import { studiaService } from '../../../services/studiaService';
import type { EsitoRevisione, Materia, OggiDelVoto, RispostaRevisione, SchedaDiRipasso, Voto } from '../../../types/studia';
import { checkCloze, parseCloze } from './cloze';
import { formatOf } from './studiaLabels';
import { recordXpSeen } from './progress/seenProgress';
import { gainOf, type XpGainValue } from './progress/xpGains';

const MAX_DURATION_MS = 3_600_000;

/** A card in the queue; `posted` once its first grade has reached the server: later passes are practice and are not sent. */
interface Entry {
  card: SchedaDiRipasso;
  posted: boolean;
}

export interface ReviewSummary {
  /** Distinct cards graded at least once. */
  reviewed: number;
  /** Distinct cards that got «Di nuovo» at least once. */
  again: number;
  /** The shortest interval, in days, the recorded grades scheduled; null when none was recorded. */
  nextDue: number | null;
}

export interface ReviewSessionOptions {
  /** One institute of `materia`, spelt as the road lists it: the session narrowed to it (Gymnasium spec §5.2). */
  istituto?: string;
  /** One course of «Percorsi» (courses spec §10.5), read instead of a subject: its cards and its check cards. */
  corso?: string;
  /** The keys are left alone while a dialog of the screen is open. */
  paused?: boolean;
  /** Esc was pressed (and no dialog was open). */
  onEscape?: () => void;
}

const GRADE_KEYS: Record<string, Voto> = { '1': 1, '2': 2, '3': 3, '4': 4 };

/**
 * What the person answered on a true/false or fill-in-the-blank card, checked here at once so the screen can say right
 * or wrong (the server checks again and decides the grade). `recorded`: a wrong answer's grade 1 has already reached
 * the server, so going on only moves the queue.
 */
export interface ReviewAnswer {
  risposta: RispostaRevisione;
  esatta: boolean;
  /** Each gap right or wrong, for fill-in-the-blank. */
  lacune?: boolean[];
  recorded: boolean;
}

/** The grades a card offers once its answer is shown: all four for question and answer, three after a right answer, «Di nuovo» alone after a wrong one. */
export function gradesAllowed(answer: ReviewAnswer | null): readonly Voto[] {
  if (!answer) return [1, 2, 3, 4];
  return answer.esatta ? [2, 3, 4] : [1];
}

/**
 * The grade can never be recorded (an `apiClient` rejection carries `status`): the card is no longer the user's to
 * review (404), or the server refused the grade (400: it judged a checkable answer otherwise, the card having changed
 * meanwhile). Retrying would fail the same way, so the card is dropped from the session.
 */
function isGone(error: unknown): boolean {
  const status = typeof error === 'object' && error !== null ? (error as { status?: unknown }).status : undefined;
  return status === 404 || status === 400;
}

/** Keys typed into a field, or meant for a control that has its own, are not the session's. */
function isForOtherControl(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('input, textarea, select') || target.isContentEditable) return true;
  // A focused button or link takes space (and Enter) itself: acting here as well would act twice.
  return (key === ' ' || key === 'Enter') && target.closest('button, a[href], [role="button"]') !== null;
}

/** The grade that made the day count, and whether it also did the goal's mission (`missione`: the mark is drawn). */
export type GoalMet = OggiDelVoto & { missione: boolean };

/**
 * The review queue of a session. It is read once; the head is `current`. Space shows the answer,
 * 1–4 grade it (only once shown). The first grade of a card is sent to the server, with the time
 * spent; «Di nuovo» (1) puts the card back at the end, and its later passes (`practice`) are not
 * sent — 1 sends it back again, 2–4 take it out. A grade that fails to reach the server leaves the
 * card in place, shown, with `saveError` set; grading again sends it again. A grade answered 404
 * (the card left the user's scope meanwhile) is no failure to retry: the card is dropped and
 * `skipped` set, uncounted, until the user moves on.
 *
 * The queue and the shown flag live in refs as well as in state: the key listener in place between
 * a post resolving and the screen rendering would otherwise act on the card already graded. Every
 * move of the queue is made from the ref, and checks that the head is still the card it was made for.
 */
export function useReviewSession(materia?: Materia, { istituto, corso, paused = false, onEscape }: ReviewSessionOptions = {}) {
  const [queue, setQueueState] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  // `'online'`: the desktop app, where Learn is online-only (G-677); nothing to retry.
  const [loadError, setLoadError] = useState<boolean | 'online'>(false);
  const [revealed, setRevealedState] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  // The answer given to a true/false or fill-in-the-blank card, once it is shown; null for the other card and before it.
  const [answer, setAnswerState] = useState<ReviewAnswer | null>(null);
  const [skipped, setSkipped] = useState(false);
  const [reviewedIds, setReviewedIds] = useState<ReadonlySet<string>>(new Set());
  const [againIds, setAgainIds] = useState<ReadonlySet<string>>(new Set());
  const [nextDue, setNextDue] = useState<number | null>(null);
  // Today's goal as the last recorded grade left it, and the grade that made the day count (Studia progress spec §5.3).
  const [today, setToday] = useState<OggiDelVoto | null>(null);
  const [goalMet, setGoalMet] = useState<GoalMet | null>(null);
  // What the last recorded grade earned, numbered so the same points earned twice show twice (G1c).
  const [xpGain, setXpGain] = useState<XpGainValue | null>(null);
  const gains = useRef(0);
  // How many times the queue has moved on: a card that comes straight back is a new step.
  const [step, setStep] = useState(0);

  const queueRef = useRef<Entry[]>([]);
  const revealedRef = useRef(false);
  const answerRef = useRef<ReviewAnswer | null>(null);
  // When the question was shown: the grade's duration runs from here.
  const shownAt = useRef(Date.now());
  const busy = useRef(false);
  const latest = useRef(0);

  const setQueue = useCallback((next: Entry[]) => {
    queueRef.current = next;
    setQueueState(next);
  }, []);
  const setAnswer = useCallback((next: ReviewAnswer | null) => {
    answerRef.current = next;
    setAnswerState(next);
  }, []);
  const setRevealed = useCallback((next: boolean) => {
    revealedRef.current = next;
    setRevealedState(next);
    // A card hidden again (the queue moved on) has no answer.
    if (!next) setAnswer(null);
  }, [setAnswer]);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    setLoadError(false);
    try {
      // One argument when no institute is asked: the call stays exactly what it was before G5.
      const session = await (corso !== undefined
        ? studiaService.courseSession(corso)
        : istituto === undefined ? studiaService.session(materia) : studiaService.session(materia, istituto));
      if (request !== latest.current) return;
      setQueue(session.cards.map((card) => ({ card, posted: false })));
      setRevealed(false);
      setSaveError(false);
      setReviewedIds(new Set());
      setAgainIds(new Set());
      setNextDue(null);
      setSkipped(false);
      setStep((n) => n + 1);
      shownAt.current = Date.now();
    } catch (error) {
      if (request !== latest.current) return;
      setQueue([]);
      setLoadError(isOnlineSection(error) ? 'online' : true);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [materia, istituto, corso, setQueue, setRevealed]);

  useEffect(() => {
    // Leaving (or asking again) makes the answer in flight stale.
    const requests = latest;
    void load();
    return () => {
      requests.current++;
    };
  }, [load]);

  const current = queue[0]?.card ?? null;

  const reveal = useCallback(() => {
    const head = queueRef.current[0];
    // True/false and fill-in-the-blank cards are shown by answering them, never by asking for the answer.
    if (!head || formatOf(head.card) !== 'DOMANDA_RISPOSTA') return;
    setRevealed(true);
    setSkipped(false);
  }, [setRevealed]);

  /**
   * Sends the first grade of a card, with the time spent and, for a card that can be checked, what was answered; the
   * session's counters follow it. The server's `esito` has the last word on a right answer it judges wrong.
   */
  const post = useCallback(async (entry: Entry, rating: Voto, risposta: RispostaRevisione | undefined): Promise<EsitoRevisione> => {
    const { card } = entry;
    const durataMs = Math.min(MAX_DURATION_MS, Math.max(0, Date.now() - shownAt.current));
    const outcome = await studiaService.review({ cardId: card.id, rating, durataMs, ...(risposta ? { risposta } : {}) });
    const lapse = rating === 1 || outcome.esito?.esatta === false;
    setReviewedIds((before) => new Set(before).add(card.id));
    if (lapse) setAgainIds((before) => new Set(before).add(card.id));
    setNextDue((before) => (before === null ? outcome.scheduledDays : Math.min(before, outcome.scheduledDays)));
    if (outcome.oggi) {
      setToday(outcome.oggi);
      // The goal's mission done by the same grade (its credit in the answer): the lesson draws the mark, as «Oggi»
      // does (G9); a goal of one's own under the mission's 10 reviews, or the queue finished under it, gets words.
      if (outcome.oggi.appenaRaggiunto) setGoalMet({ ...outcome.oggi, missione: outcome.xp?.crediti.some((credit) => credit.missione === 'obiettivo') ?? false });
    }
    if (outcome.xp) {
      const gain = gainOf(++gains.current, outcome.xp);
      if (gain) setXpGain(gain);
      // The lesson shows what it earned: «Oggi» need not show it again.
      recordXpSeen(outcome.xp);
    }
    return outcome;
  }, []);

  /** The card is gone from the review (404): dropped, not graded, and said so until the person moves on. */
  const dropGone = useCallback((card: SchedaDiRipasso) => {
    if (queueRef.current[0]?.card.id === card.id) {
      setQueue(queueRef.current.slice(1));
      setRevealed(false);
      setStep((n) => n + 1);
      shownAt.current = Date.now();
      // Only when this queue still held the card: a session reloaded meanwhile skipped nothing.
      setSkipped(true);
    }
  }, [setQueue, setRevealed]);

  const grade = useCallback(
    async (rating: Voto) => {
      const entry = queueRef.current[0];
      if (!entry || !revealedRef.current || busy.current) return;
      // A card that can be checked offers the grades its answer allows: no «Di nuovo» after a right one.
      if (!gradesAllowed(answerRef.current).includes(rating)) return;
      busy.current = true;
      setSaving(true);
      const { card } = entry;
      try {
        let effective = rating;
        if (!entry.posted) {
          const outcome = await post(entry, rating, answerRef.current?.risposta);
          if (outcome.esito?.esatta === false) effective = 1;
        }
        // The session may have been read again while the post was on its way.
        if (queueRef.current[0]?.card.id === card.id) {
          const [, ...rest] = queueRef.current;
          setQueue(effective === 1 ? [...rest, { card, posted: true }] : rest);
          setRevealed(false);
          setStep((n) => n + 1);
          shownAt.current = Date.now();
        }
        setSaveError(false);
      } catch (error) {
        if (isGone(error)) {
          dropGone(card);
          setSaveError(false);
        } else {
          setSaveError(true);
        }
      } finally {
        busy.current = false;
        setSaving(false);
      }
    },
    [setQueue, setRevealed, post, dropGone],
  );

  /**
   * Answers a true/false or fill-in-the-blank card: the answer is checked here, shown at once with its verdict, and a
   * wrong one is recorded as «Di nuovo» in the same breath (grade 1, with what was answered), so it is not lost if the
   * person stops before going on; going on (`grade(1)`) then only moves the queue. A right answer waits for the grade
   * the person gives (2–4). A later pass of the same day is practice: checked, shown, never sent.
   */
  const submit = useCallback(
    async (risposta: RispostaRevisione) => {
      const entry = queueRef.current[0];
      if (!entry || revealedRef.current || busy.current) return;
      const { card } = entry;
      const format = formatOf(card);
      let checked: { esatta: boolean; lacune?: boolean[] } | null = null;
      if (format === 'VERO_FALSO' && 'vero' in risposta) checked = { esatta: risposta.vero === card.vero };
      if (format === 'COMPLETAMENTO' && 'lacune' in risposta) {
        const parsed = parseCloze(card.domanda);
        checked = parsed.ok ? checkCloze(parsed.cloze, risposta.lacune) : null;
      }
      if (!checked) return;
      setRevealed(true);
      setSkipped(false);
      setAnswer({ risposta, ...checked, recorded: false });
      if (checked.esatta || entry.posted) return;
      busy.current = true;
      setSaving(true);
      try {
        await post(entry, 1, risposta);
        if (queueRef.current[0]?.card.id === card.id) {
          setQueue(queueRef.current.map((e, i) => (i === 0 ? { ...e, posted: true } : e)));
          if (answerRef.current) setAnswer({ ...answerRef.current, recorded: true });
        }
        setSaveError(false);
      } catch (error) {
        // Not recorded: the answer stays on screen, and going on tries again.
        if (isGone(error)) {
          dropGone(card);
          setSaveError(false);
        } else {
          setSaveError(true);
        }
      } finally {
        busy.current = false;
        setSaving(false);
      }
    },
    [setQueue, setRevealed, setAnswer, post, dropGone],
  );

  const answerVero = useCallback((vero: boolean) => submit({ vero }), [submit]);
  const answerLacune = useCallback((lacune: string[]) => submit({ lacune }), [submit]);

  useEffect(() => {
    if (paused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      // A dialog or sheet that is not this screen's own (shortcuts, feedback, an article) owns the keyboard.
      if (document.querySelector('[aria-modal="true"]') !== null || document.querySelector('[data-find-overlay]') !== null) return;
      if (isForOtherControl(event.target, event.key)) return;
      if (event.key === 'Escape') {
        onEscape?.();
      } else if (event.key === ' ') {
        // Once the answer is shown, space is the page's again: a long answer scrolls.
        if (revealedRef.current || queueRef.current.length === 0) return;
        event.preventDefault();
        reveal();
      } else {
        const head = queueRef.current[0]?.card;
        const format = head ? formatOf(head) : 'DOMANDA_RISPOSTA';
        if (head && !revealedRef.current && format === 'VERO_FALSO') {
          // True/false before the answer: V and F only. Not 1 and 2: right after a right answer 2 is «Difficile», and a
          // key pressed twice would grade a card the person never graded.
          const key = event.key.toLowerCase();
          if (key === 'v') void answerVero(true);
          else if (key === 'f') void answerVero(false);
        } else if (event.key in GRADE_KEYS) {
          void grade(GRADE_KEYS[event.key]);
        } else if (event.key === 'Enter' && revealedRef.current && answerRef.current && !answerRef.current.esatta) {
          // After a wrong answer «Di nuovo» is the only way on: Enter takes it too.
          void grade(1);
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [paused, onEscape, reveal, grade, answerVero]);

  const summary: ReviewSummary = { reviewed: reviewedIds.size, again: againIds.size, nextDue };

  return {
    current,
    revealed,
    reveal,
    grade,
    remaining: queue.length,
    done: !loading && !loadError && queue.length === 0,
    summary,
    /** The head has already been graded once today in this session: a pass for practice, not sent (a wrong answer just recorded is not). */
    practice: (queue[0]?.posted ?? false) && !answer?.recorded,
    /** The answer to a true/false or fill-in-the-blank card, checked, once given; null otherwise. */
    answer,
    answerVero,
    answerLacune,
    step,
    loading,
    loadError,
    saveError,
    /** The last grade found the card gone from the review: it was dropped, not graded. */
    skipped,
    saving,
    reload: load,
    /** Today's goal after the last recorded grade; null before one. */
    today,
    /** The answer of the grade that made the day count, while this session lasts; null until then. */
    goalMet,
    /** What the last grade that earned points earned («+20 XP»); null until one does. */
    xpGain,
  };
}

import { useEffect, useId, useRef, useState, type FocusEvent, type FormEvent, type RefObject } from 'react';
import { X } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { Input } from '../../ui/Input';
import { Textarea } from '../../ui/Textarea';
import { FIELD_LABEL as LABEL } from '../../ui/controlStyles';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { studiaService } from '../../../services/studiaService';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { cn } from '../../../lib/utils';
import { invalidateArticleCards } from '../../../utils/articleCardsCache';
import { citeNorm, normFromUrn } from '../../../utils/sources';
import type { NormaVisitata } from '../../../types';
import type { EsitoAncoraRifiutata, FormatoScheda, Materia, Scheda, SchedaInput, TipoScheda } from '../../../types/studia';
import { inferMateria } from './inferMateria';
import { clozePieces, fillCloze, parseCloze } from './cloze';
import { FOCUS_RING, MUTED_TEXT } from './progress/tokens';
import { FORMATO_LABEL, MATERIA_LABEL, TIPO_LABEL, formatOf } from './studiaLabels';

/**
 * What the form opens on: an article of the reader (with the words selected, the heading), no article at all
 * («+ Nuova scheda» in Le mie schede: the anchors are typed as references), or a draft to edit.
 */
export type CardFormMode =
  | {
      kind: 'create'; norma?: NormaVisitata; passage?: string; suggestedIstituto?: string;
      /** A court decision's reader (T212): the decision's citation, as the server writes it, among the card's decisions. */
      decision?: string;
    }
  | { kind: 'edit'; card: Scheda };

export interface CardFormProps {
  mode: CardFormMode;
  /** Called with the card's id once the server has it. */
  onSaved: (id: string) => void;
  onCancel: () => void;
  /** Receives the first field to fill, for the dialog to focus when it opens. */
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/** The server schema's limits (`apps/server/src/schemas/lingo/card.ts`): the form refuses what the server would. */
const LIMITS = { istituto: 200, domanda: 2_000, risposta: 4_000, spiegazione: 8_000 } as const;
const MAX_ANCHORS = 10;
const MAX_DECISIONS = 5;
const MAX_REFERENCE = 200;
const FORMATS = Object.keys(FORMATO_LABEL) as FormatoScheda[];

/** What the question and the answer are called in each format: a true/false card states, and says why after the answer. */
const DOMANDA_LABEL: Record<FormatoScheda, string> = { DOMANDA_RISPOSTA: 'Domanda', VERO_FALSO: 'Affermazione', COMPLETAMENTO: 'Testo con le lacune' };
const RISPOSTA_LABEL: Record<FormatoScheda, string> = { DOMANDA_RISPOSTA: 'Risposta', VERO_FALSO: 'Perché', COMPLETAMENTO: 'Risposta (facoltativa)' };


interface AnchorChip {
  key: string;
  riferimento: string;
  principale: boolean;
  /** The article the form was opened from: it cannot be removed. */
  fixed: boolean;
  /** Why the server could not verify it, in its words. */
  detail?: string;
}

type Field = 'materia' | 'istituto' | 'domanda' | 'risposta' | 'spiegazione' | 'ancore' | 'vero';
type Errors = Partial<Record<Field, string>>;

const foldReference = (reference: string): string => reference.trim().toLowerCase().split(/\s+/).join(' ');

/** A stored anchor written back as a reference the server can read: the source convention's citation of its address. */
function referenceOf(urn: string): string {
  const norm = normFromUrn(urn);
  return norm?.numero_articolo ? citeNorm(norm) : urn;
}

/** The decisions of a card as chips: the stored citation is a reference the server reads again. */
function initialDecisions(mode: CardFormMode): AnchorChip[] {
  if (mode.kind === 'create') return mode.decision ? [{ key: 'from-reader', riferimento: mode.decision, principale: false, fixed: false }] : [];
  return (mode.card.sentenze ?? []).map((d, i) => ({ key: `stored-d${i}`, riferimento: d.etichetta, principale: false, fixed: false }));
}

/** The reference a refusal of a decision names: the server writes «Sentenza «…»: reason». */
function refusedDecision(detail: string): { reference: string; reason: string } | null {
  const head = 'Sentenza «';
  if (!detail.startsWith(head)) return null;
  const end = detail.indexOf('»: ', head.length);
  if (end === -1) return null;
  return { reference: detail.slice(head.length, end), reason: detail.slice(end + 3) };
}

function initialAnchors(mode: CardFormMode): AnchorChip[] {
  if (mode.kind === 'create') {
    return mode.norma ? [{ key: 'reader', riferimento: citeNorm(mode.norma), principale: true, fixed: true }] : [];
  }
  return mode.card.ancore.map((a, i) => ({ key: `stored-${i}`, riferimento: referenceOf(a.urn), principale: a.isPrimary, fixed: false }));
}

// Thousands with a point, also for four digits (`toLocaleString('it-IT')` writes «4000»).
const countFormat = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** What the limit says once the text nears it: nothing before 90%, a countdown after, the excess past it. */
function countdown(length: number, limit: number): string | null {
  if (length > limit) {
    const over = length - limit;
    return over === 1 ? '1 carattere di troppo' : `${countFormat(over)} caratteri di troppo`;
  }
  if (length < limit * 0.9) return null;
  const left = limit - length;
  return left === 1 ? 'Rimane 1 carattere' : `Rimangono ${countFormat(left)} caratteri`;
}

function exceeds(length: number, limit: number, label: string): string | null {
  return length > limit ? `${label} supera i ${countFormat(limit)} caratteri` : null;
}

/** The chip of an act the parser does not read, in the interface's voice and not as a server fault (the server's words are generic). */
const unrecognisedAct = (fromReader: boolean): string =>
  fromReader
    ? 'Atto non riconosciuto: per ora una scheda non si può ancorare a quest’atto.'
    : 'Atto non riconosciuto: scrivi articolo e atto, ad esempio «art. 1453 c.c.».';

/** What the failed call says to the person, never the server's raw text (some of it is English). */
function failureMessage(error: unknown, editing: boolean): string {
  // The apiClient's rejection carries `status`; a bare axios error has it on its response.
  const rejection = (typeof error === 'object' && error !== null ? error : {}) as { status?: unknown; response?: { status?: unknown } };
  const status = rejection.status ?? rejection.response?.status;
  // The service answered that it cannot serve now (the sources down, or a gateway before it): not the person's connection.
  if (status === 502 || status === 503 || status === 504) return 'La scheda non è stata salvata: il servizio non è disponibile al momento. Riprova più tardi.';
  if (editing && status === 404) return 'La scheda non esiste più: chiudi questa finestra e riapri l’elenco.';
  if (editing && status === 409) return 'La scheda non è più una bozza: non si può modificare.';
  return 'La scheda non è stata salvata: controlla la connessione e riprova.';
}

interface ChipListProps {
  /** The list's name, for a screen reader (the heading's id). */
  labelledBy: string;
  chips: AnchorChip[];
  onRemove: (key: string) => void;
  /** «Togli l’ancora art. 1 c.c.»: the cross's name. */
  removeLabel: (chip: AnchorChip) => string;
  /** Says which chip is the principal one (anchors only). */
  showPrincipal?: boolean;
}

/** The references of a card as chips, each with the server's refusal under it when it could not verify it. */
function ChipList({ labelledBy, chips, onRemove, removeLabel, showPrincipal = false }: ChipListProps) {
  return (
    <ul aria-labelledby={labelledBy} className="flex flex-col gap-2">
      {chips.map((chip) => (
        <li key={chip.key}>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex max-w-full items-center gap-1 rounded-full border py-1 pl-3 text-sm text-slate-800 dark:text-slate-100',
                chip.fixed ? 'pr-3' : 'pr-1',
                chip.detail
                  ? 'border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/10'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60',
              )}
            >
              <span className="min-w-0 break-words">{chip.riferimento}</span>
              {!chip.fixed && (
                // bare-button: the cross inside a reference's chip, round as the chip.
                <button
                  type="button"
                  onClick={() => onRemove(chip.key)}
                  aria-label={removeLabel(chip)}
                  className={cn(
                    'inline-flex shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200',
                    'min-h-[44px] min-w-[44px] md:min-h-7 md:min-w-7',
                    'focus:outline-none ',
                  )}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </span>
            {showPrincipal && chip.principale && <span className="text-xs text-slate-500 dark:text-slate-400">principale</span>}
          </div>
          {chip.detail && <p className="mt-1 ml-1 text-xs font-medium text-red-500 dark:text-red-400">{chip.detail}</p>}
        </li>
      ))}
    </ul>
  );
}

/**
 * What a fill-in-the-blank card's author needs under the text: how a gap is written, and the text as the learner will
 * see it, each gap as a blank (never its words). Lenient while typing: a gap not yet closed stays as written.
 */
function ClozeHelp({ text }: { text: string }) {
  const pieces = clozePieces(text);
  const gaps = pieces.filter((piece) => piece.kind === 'gap').length;
  return (
    <div className="space-y-2">
      <p className={cn('text-xs', MUTED_TEXT)}>
        Scrivi ogni parola da completare tra doppie parentesi quadre: [[parola]]. Se più parole vanno bene, separale con una barra: [[parola|alternativa]]. Da 1 a 5 lacune.
      </p>
      {gaps > 0 && (
        <div className="rounded-md border border-dashed border-slate-300 p-3 dark:border-slate-600">
          <p className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Anteprima</p>
          <p data-testid="cloze-preview" className="whitespace-pre-line break-words font-serif text-base leading-[1.7] text-slate-900 dark:text-slate-50">
            {pieces.map((piece, i) =>
              piece.kind === 'text' ? (
                <span key={i}>{piece.text}</span>
              ) : (
                <span key={i} className="mx-1 inline-block min-w-16 border-b-2 border-slate-400 align-baseline dark:border-slate-500">
                  <span className="sr-only">lacuna {piece.index + 1}</span>
                  <span aria-hidden>&nbsp;</span>
                </span>
              ),
            )}
          </p>
        </div>
      )}
    </div>
  );
}

interface TextareaFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  limit: number;
  rows: number;
  error?: string;
  inputRef?: (element: HTMLTextAreaElement | null) => void;
}

function TextareaField({ id, label, value, onChange, limit, rows, error, inputRef }: TextareaFieldProps) {
  const left = countdown(value.trim().length, limit);
  return (
    <Textarea
      id={id}
      ref={inputRef}
      label={label}
      rows={rows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      helperText={left ?? undefined}
      warning={value.trim().length > limit}
    />
  );
}

/**
 * The form of a study card, for the four ways in: «+ Nuova scheda» under an article, «Crea scheda»
 * from a selection, «+ Nuova scheda» in Le mie schede (no article: the reference field stands open),
 * «Modifica» in the list. The server checks every anchor against the sources and
 * says which failed; the form shows that on the chip, in the server's words. The fields hold plain
 * text, sent and shown as it is.
 */
export function CardForm({ mode, onSaved, onCancel, initialFocusRef }: CardFormProps) {
  const editing = mode.kind === 'edit';
  const desktop = useIsDesktop();
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const addedKeys = useRef(0);

  const [materia, setMateria] = useState<Materia | ''>(() =>
    mode.kind === 'edit' ? mode.card.materia : (mode.norma && inferMateria(mode.norma)) ?? '',
  );
  const [istituto, setIstituto] = useState(() => (mode.kind === 'edit' ? mode.card.istituto : mode.suggestedIstituto ?? ''));
  const [tipo, setTipo] = useState<TipoScheda>(() => (mode.kind === 'edit' ? mode.card.tipo : 'ISTITUTO_DEFINIZIONE'));
  const [domanda, setDomanda] = useState(() => (mode.kind === 'edit' ? mode.card.domanda : ''));
  // A fill-in-the-blank card whose answer the server wrote from its gaps opens with the field empty: sent back, the old
  // text would stay the answer even after the gaps change; left empty, the server writes it again.
  const [risposta, setRisposta] = useState(() => {
    if (mode.kind !== 'edit') return mode.passage ?? '';
    const parsed = formatOf(mode.card) === 'COMPLETAMENTO' ? parseCloze(mode.card.domanda) : null;
    return parsed?.ok && mode.card.risposta === fillCloze(parsed.cloze) ? '' : mode.card.risposta;
  });
  const [spiegazione, setSpiegazione] = useState(() => (mode.kind === 'edit' ? mode.card.spiegazione ?? '' : ''));
  const [formato, setFormato] = useState<FormatoScheda>(() => (mode.kind === 'edit' ? formatOf(mode.card) : 'DOMANDA_RISPOSTA'));
  // A true/false card says whether it is true; nothing is chosen for the person.
  const [vero, setVero] = useState<boolean | null>(() => (mode.kind === 'edit' && typeof mode.card.vero === 'boolean' ? mode.card.vero : null));
  const [anchors, setAnchors] = useState<AnchorChip[]>(() => initialAnchors(mode));
  const [decisions, setDecisions] = useState<AnchorChip[]>(() => initialDecisions(mode));
  const [pendingDecision, setPendingDecision] = useState('');
  const [pendingDecisionError, setPendingDecisionError] = useState<string | null>(null);
  // With no anchor to start from, the reference field stands open: an article is what most cards rest on (not required: a card may be about an institute alone).
  const [adding, setAdding] = useState(() => anchors.length === 0);
  // Open from the start, the field leaves the focus to the first field; opened by «+ Ancora», it takes it.
  const [fieldTakesFocus, setFieldTakesFocus] = useState(() => anchors.length > 0);
  const [pending, setPending] = useState('');
  const [pendingError, setPendingError] = useState<string | null>(null);

  // The first field still to fill when the form opens takes the focus.
  const [focusField] = useState<'materia' | 'istituto' | 'domanda'>(() => (!materia ? 'materia' : !istituto.trim() ? 'istituto' : 'domanda'));

  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // After a refused save the first field in error takes the focus (the effect reads the DOM; it sets nothing).
  useEffect(() => {
    if (attempt > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [attempt]);

  const focusFirst = (element: HTMLElement | null) => {
    if (initialFocusRef) initialFocusRef.current = element;
  };

  // The form opens from its top, «Materia» in view: the dialog's first focus, given while it is still
  // entering, left the body scrolled. Once that focus lands the body goes back to the top; the field
  // it lands on is in the first rows, so it stays in view.
  const bodyRef = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const startFromTop = (event: FocusEvent<HTMLFormElement>) => {
    if (opened.current) return;
    opened.current = true;
    // A first focus the person gave (a click lower down) keeps its place.
    if (!initialFocusRef || event.target !== initialFocusRef.current) return;
    requestAnimationFrame(() => {
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
    });
  };

  /** The anchors with `reference` added, or as they were when it is empty, already there or too long (with the reason). */
  const withReference = (list: AnchorChip[], reference: string): { list: AnchorChip[]; problem?: string; duplicate?: boolean } => {
    const text = reference.trim();
    if (!text) return { list };
    if (text.length > MAX_REFERENCE) return { list, problem: `Il riferimento supera i ${MAX_REFERENCE} caratteri` };
    if (list.some((a) => foldReference(a.riferimento) === foldReference(text))) return { list, problem: 'Questa ancora c’è già', duplicate: true };
    if (list.length >= MAX_ANCHORS) return { list, problem: `Al massimo ${MAX_ANCHORS} ancore per scheda` };
    // The article that stood as the primary one can be replaced: the next anchor takes its place.
    const key = `added-${addedKeys.current++}`;
    return { list: [...list, { key, riferimento: text, principale: !list.some((a) => a.principale), fixed: false }] };
  };

  const addPending = () => {
    const next = withReference(anchors, pending);
    if (next.problem) {
      setPendingError(next.problem);
      return;
    }
    setAnchors(next.list);
    setPending('');
    setPendingError(null);
    setAdding(false);
    setErrors((e) => ({ ...e, ancore: undefined }));
  };

  const closeAdding = () => {
    setAdding(false);
    setPending('');
    setPendingError(null);
  };

  /** The decisions with `reference` added, or as they were with the reason. */
  const withDecision = (list: AnchorChip[], reference: string): { list: AnchorChip[]; problem?: string; duplicate?: boolean } => {
    const text = reference.trim();
    if (!text) return { list };
    if (text.length > MAX_REFERENCE) return { list, problem: `Il riferimento supera i ${MAX_REFERENCE} caratteri` };
    if (list.some((d) => foldReference(d.riferimento) === foldReference(text))) return { list, problem: 'Questa sentenza c’è già', duplicate: true };
    if (list.length >= MAX_DECISIONS) return { list, problem: `Al massimo ${MAX_DECISIONS} sentenze per scheda` };
    return { list: [...list, { key: `added-d${addedKeys.current++}`, riferimento: text, principale: false, fixed: false }] };
  };

  const addPendingDecision = () => {
    const next = withDecision(decisions, pendingDecision);
    if (next.problem) {
      setPendingDecisionError(next.problem);
      return;
    }
    setDecisions(next.list);
    setPendingDecision('');
    setPendingDecisionError(null);
  };

  const removeDecision = (key: string) => setDecisions((list) => list.filter((d) => d.key !== key));

  const removeAnchor = (key: string) => {
    setAnchors((list) => {
      const rest = list.filter((a) => a.key !== key);
      // The server marks the first anchor primary when none is: the screen says the same.
      return rest.length > 0 && !rest.some((a) => a.principale) ? rest.map((a, i) => ({ ...a, principale: i === 0 })) : rest;
    });
    setErrors((e) => ({ ...e, ancore: undefined }));
  };

  const validate = (): Errors => {
    const found: Errors = {};
    if (!materia) found.materia = 'Scegli la materia';
    const trimmed = { istituto: istituto.trim(), domanda: domanda.trim(), risposta: risposta.trim(), spiegazione: spiegazione.trim() };
    if (!trimmed.istituto) found.istituto = 'Scrivi l’istituto';
    else found.istituto = exceeds(trimmed.istituto.length, LIMITS.istituto, 'L’istituto') ?? undefined;
    if (!trimmed.domanda) found.domanda = formato === 'VERO_FALSO' ? 'Scrivi l’affermazione' : formato === 'COMPLETAMENTO' ? 'Scrivi il testo' : 'Scrivi la domanda';
    else found.domanda = exceeds(trimmed.domanda.length, LIMITS.domanda, formato === 'DOMANDA_RISPOSTA' ? 'La domanda' : 'Il testo') ?? undefined;
    if (formato === 'COMPLETAMENTO') {
      // The gaps are the question: the same rules the server checks, said in its words.
      if (trimmed.domanda && !found.domanda) {
        const cloze = parseCloze(trimmed.domanda);
        if (!cloze.ok) found.domanda = cloze.error;
      }
      if (trimmed.risposta) found.risposta = exceeds(trimmed.risposta.length, LIMITS.risposta, 'La risposta') ?? undefined;
    } else if (!trimmed.risposta) {
      found.risposta = formato === 'VERO_FALSO' ? 'Scrivi perché' : 'Scrivi la risposta';
    } else {
      found.risposta = exceeds(trimmed.risposta.length, LIMITS.risposta, formato === 'VERO_FALSO' ? 'La spiegazione del perché' : 'La risposta') ?? undefined;
    }
    if (formato === 'VERO_FALSO' && vero === null) found.vero = 'Scegli se l’affermazione è vera o falsa';
    found.spiegazione = exceeds(trimmed.spiegazione.length, LIMITS.spiegazione, 'La spiegazione') ?? undefined;
    return Object.fromEntries(Object.entries(found).filter(([, message]) => message)) as Errors;
  };

  /** The server's verdict on the anchors, each set on the chip it concerns; the rest are listed in the message. */
  const markRefused = (list: AnchorChip[], refused: EsitoAncoraRifiutata[]) => {
    const unplaced: string[] = [];
    const byReference = new Map(list.map((a) => [a.riferimento.trim(), a.key]));
    const details = new Map<string, string>();
    for (const outcome of refused) {
      const key = byReference.get(outcome.reference.trim());
      const chip = list.find((a) => a.key === key);
      if (key && chip) details.set(key, outcome.outcome === 'not_recognised' ? unrecognisedAct(chip.fixed) : outcome.detail);
      else unplaced.push(`${outcome.reference}: ${outcome.detail}`);
    }
    setAnchors(list.map((a) => ({ ...a, detail: details.get(a.key) })));
    const head = 'Controlla le ancore segnate: correggile o toglile, poi riprova.';
    setFormError(unplaced.length > 0 ? `${head} ${unplaced.join(' ')}` : head);
  };

  /** A refusal that names a decision: the reason goes on its chip; true when it did. */
  const markRefusedDecision = (list: AnchorChip[], detail: string): boolean => {
    const refused = refusedDecision(detail);
    const chip = refused && list.find((d) => d.riferimento.trim() === refused.reference.trim());
    if (!refused || !chip) return false;
    setDecisions(list.map((d) => ({ ...d, detail: d.key === chip.key ? refused.reason : undefined })));
    setFormError('Controlla le sentenze segnate: correggile o toglile, poi riprova.');
    return true;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    // A reference typed and not yet added counts: the person pressed «Salva» meaning to keep it.
    const added = withReference(anchors, pending);
    if (added.problem && !added.duplicate) {
      setPendingError(added.problem);
      setAttempt((n) => n + 1);
      return;
    }
    const list = added.list.map((a) => ({ ...a, detail: undefined }));
    const addedDecision = withDecision(decisions, pendingDecision);
    if (addedDecision.problem && !addedDecision.duplicate) {
      setPendingDecisionError(addedDecision.problem);
      setAttempt((n) => n + 1);
      return;
    }
    const decisionList = addedDecision.list.map((d) => ({ ...d, detail: undefined }));
    const found = validate();
    setAnchors(list);
    setDecisions(decisionList);
    setPending('');
    setPendingError(null);
    setPendingDecision('');
    setPendingDecisionError(null);
    // An anchor typed and added closes its field; with none the field stays as the person left it (an anchor is not required).
    setAdding(adding && list.length === 0);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      setAttempt((n) => n + 1);
      return;
    }

    const input: SchedaInput = {
      materia: materia as Materia,
      istituto: istituto.trim(),
      tipo,
      // Question and answer is the server's default: it is not sent, so a card of that format goes as it always did.
      ...(formato !== 'DOMANDA_RISPOSTA' ? { formato } : {}),
      ...(formato === 'VERO_FALSO' && vero !== null ? { vero } : {}),
      domanda: domanda.trim(),
      // A fill-in-the-blank card may leave the answer out: the server writes the text with its gaps filled.
      ...(risposta.trim() || formato !== 'COMPLETAMENTO' ? { risposta: risposta.trim() } : {}),
      ...(spiegazione.trim() ? { spiegazione: spiegazione.trim() } : {}),
      ancore: list.map((a) => ({ riferimento: a.riferimento.trim(), principale: a.principale })),
      ...(decisionList.length > 0 ? { sentenze: decisionList.map((d) => ({ riferimento: d.riferimento.trim() })) } : {}),
    };

    setBusy(true);
    try {
      const outcome = mode.kind === 'edit' ? await studiaService.update(mode.card.id, input) : await studiaService.create(input);
      if (outcome.outcome === 'refused') {
        if (outcome.anchors && outcome.anchors.length > 0) markRefused(list, outcome.anchors);
        else if (!markRefusedDecision(decisionList, outcome.detail)) setFormError('La scheda non è stata salvata: controlla i campi e riprova.');
        setBusy(false);
        return;
      }
      invalidateArticleCards();
      onSaved(outcome.outcome === 'created' ? outcome.id : outcome.card.id);
    } catch (error) {
      setFormError(failureMessage(error, editing));
      setBusy(false);
    }
  };

  const fieldId = (name: string) => `${formId}-${name}`;
  const atAnchorLimit = anchors.length >= MAX_ANCHORS;

  return (
    <form ref={formRef} onSubmit={submit} onFocus={startFromTop} className="flex min-h-0 flex-1 flex-col">
      <div ref={bodyRef} className="flex-1 space-y-5 overflow-y-auto p-4 md:p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5 w-full">
            <label htmlFor={fieldId('materia')} className={LABEL}>Materia</label>
            <Select
              id={fieldId('materia')}
              ref={focusField === 'materia' ? focusFirst : undefined}
              value={materia}
              onChange={(e) => {
                setMateria(e.target.value as Materia);
                setErrors((x) => ({ ...x, materia: undefined }));
              }}
              error={errors.materia}
              aria-invalid={errors.materia ? true : undefined}
             
            >
              <option value="" disabled>Seleziona…</option>
              {(Object.keys(MATERIA_LABEL) as Materia[]).map((value) => (
                <option key={value} value={value}>{MATERIA_LABEL[value]}</option>
              ))}
            </Select>
          </div>
          <Input
            id={fieldId('istituto')}
            ref={focusField === 'istituto' ? focusFirst : undefined}
            label="Istituto"
            value={istituto}
            onChange={(e) => {
              setIstituto(e.target.value);
              setErrors((x) => ({ ...x, istituto: undefined }));
            }}
            error={errors.istituto}
           
            helperText={countdown(istituto.trim().length, LIMITS.istituto) ?? undefined}
            placeholder="es. Risoluzione per inadempimento"
            autoComplete="off"
          />
        </div>

        <div className="space-y-1.5 w-full">
          <span id={fieldId('tipo')} className={LABEL}>Tipo di scheda</span>
          {desktop ? (
            <SegmentedTabs
              label="Tipo di scheda"
              tabs={(Object.keys(TIPO_LABEL) as TipoScheda[]).map((id) => ({ id, label: TIPO_LABEL[id] }))}
              value={tipo}
              onChange={setTipo}
              // As tall as the fields beside it (LC112): 36 px on a computer, 44 below md.
              size="sm"
              tabClassName="flex-1 px-3"
            />
          ) : (
            <Select
              aria-labelledby={fieldId('tipo')}
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoScheda)}
             
            >
              {(Object.keys(TIPO_LABEL) as TipoScheda[]).map((value) => (
                <option key={value} value={value}>{TIPO_LABEL[value]}</option>
              ))}
            </Select>
          )}
        </div>

        <div className="space-y-1.5 w-full">
          <span id={fieldId('formato')} className={LABEL}>Formato</span>
          {desktop ? (
            <SegmentedTabs
              label="Formato della scheda"
              tabs={FORMATS.map((id) => ({ id, label: FORMATO_LABEL[id] }))}
              value={formato}
              onChange={(next) => {
                setFormato(next);
                setErrors((x) => ({ ...x, domanda: undefined, risposta: undefined, vero: undefined }));
              }}
              size="sm"
              tabClassName="flex-1 px-3"
            />
          ) : (
            <Select
              aria-labelledby={fieldId('formato')}
              value={formato}
              onChange={(e) => {
                setFormato(e.target.value as FormatoScheda);
                setErrors((x) => ({ ...x, domanda: undefined, risposta: undefined, vero: undefined }));
              }}
            >
              {FORMATS.map((value) => (
                <option key={value} value={value}>{FORMATO_LABEL[value]}</option>
              ))}
            </Select>
          )}
        </div>

        {formato === 'VERO_FALSO' && (
          <fieldset aria-describedby={errors.vero ? fieldId('vero-error') : undefined} className="space-y-1.5">
            <legend className={LABEL}>L’affermazione è</legend>
            <div className="grid grid-cols-2 gap-2">
              {([true, false] as const).map((value) => (
                <label
                  key={String(value)}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 text-base text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60',
                    vero === value ? 'border-primary-900 bg-primary-50 dark:border-primary-300 dark:bg-primary-900/30' : 'border-slate-300 dark:border-slate-600',
                  )}
                >
                  {/* bare-input: a radio of the card's «Vero / Falso» choice, its option box its label. */}
                  <input
                    type="radio"
                    name={fieldId('vero')}
                    checked={vero === value}
                    onChange={() => {
                      setVero(value);
                      setErrors((x) => ({ ...x, vero: undefined }));
                    }}
                    aria-invalid={errors.vero ? true : undefined}
                    className={cn('h-5 w-5 accent-primary-800 dark:accent-primary-300', FOCUS_RING)}
                  />
                  {value ? 'Vero' : 'Falso'}
                </label>
              ))}
            </div>
            {errors.vero && <p id={fieldId('vero-error')} className="ml-1 text-xs font-medium text-red-500 dark:text-red-400">{errors.vero}</p>}
          </fieldset>
        )}

        <TextareaField
          id={fieldId('domanda')}
          label={DOMANDA_LABEL[formato]}
          value={domanda}
          onChange={(value) => {
            setDomanda(value);
            setErrors((x) => ({ ...x, domanda: undefined }));
          }}
          limit={LIMITS.domanda}
          rows={3}
          error={errors.domanda}
          inputRef={focusField === 'domanda' ? focusFirst : undefined}
        />
        {formato === 'COMPLETAMENTO' && <ClozeHelp text={domanda} />}
        <TextareaField
          id={fieldId('risposta')}
          label={RISPOSTA_LABEL[formato]}
          value={risposta}
          onChange={(value) => {
            setRisposta(value);
            setErrors((x) => ({ ...x, risposta: undefined }));
          }}
          limit={LIMITS.risposta}
          rows={5}
          error={errors.risposta}
        />
        <TextareaField
          id={fieldId('spiegazione')}
          label="Spiegazione (facoltativa)"
          value={spiegazione}
          onChange={(value) => {
            setSpiegazione(value);
            setErrors((x) => ({ ...x, spiegazione: undefined }));
          }}
          limit={LIMITS.spiegazione}
          rows={4}
          error={errors.spiegazione}
        />

        <div className="space-y-2">
          <span id={fieldId('ancore')} className={LABEL}>Ancore</span>
          <p className={cn('text-xs', MUTED_TEXT)}>
            Facoltative: una scheda può riguardare un istituto da solo, senza una norma. Scrivi gli articoli come «art. 1453 c.c.».
          </p>
          <ChipList
            labelledBy={fieldId('ancore')}
            chips={anchors}
            onRemove={removeAnchor}
            removeLabel={(anchor) => `Togli l’ancora ${anchor.riferimento}`}
            showPrincipal
          />

          {adding ? (
            <div className="flex flex-col gap-2 md:flex-row md:items-start">
              <Input
                autoFocus={fieldTakesFocus}
                aria-label="Riferimento dell’ancora"
               
                value={pending}
                onChange={(e) => {
                  setPending(e.target.value);
                  setPendingError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPending();
                  } else if (e.key === 'Escape') {
                    // Closes the field, not the dialog or the page's space around it (`Expand` leaves a handled Esc).
                    e.preventDefault();
                    e.nativeEvent.stopPropagation();
                    closeAdding();
                  }
                }}
                error={pendingError ?? undefined}
                aria-invalid={pendingError || errors.ancore ? true : undefined}
                aria-describedby={errors.ancore ? fieldId('ancore-error') : undefined}
                placeholder="es. art. 2043 c.c."
                autoComplete="off"
              />
              {/* One «Annulla» only, the dialog's: the field closes with Esc, or with «Aggiungi» left empty. */}
              <Button type="button" variant="secondary" className="shrink-0 self-start" onClick={addPending}>Aggiungi</Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={atAnchorLimit}
              onClick={() => {
                setFieldTakesFocus(true);
                setAdding(true);
              }}
            >
              + Ancora
            </Button>
          )}
          {atAnchorLimit && <p className="ml-1 text-xs text-slate-500 dark:text-slate-400">Al massimo {MAX_ANCHORS} ancore per scheda.</p>}
          {errors.ancore && <p id={fieldId('ancore-error')} className="ml-1 text-xs font-medium text-red-500 dark:text-red-400">{errors.ancore}</p>}
        </div>

        <div className="space-y-2">
          <span id={fieldId('sentenze')} className={LABEL}>Sentenze (facoltative)</span>
          <p className={cn('text-xs', MUTED_TEXT)}>Aggiungi le sentenze a cui la scheda si lega, con la citazione: «Cass. civ., n. 31310/2024».</p>
          {decisions.length > 0 && (
            <ChipList
              labelledBy={fieldId('sentenze')}
              chips={decisions}
              onRemove={removeDecision}
              removeLabel={(decision) => `Togli la sentenza ${decision.riferimento}`}
            />
          )}
          {decisions.length < MAX_DECISIONS ? (
            <div className="flex flex-col gap-2 md:flex-row md:items-start">
              <Input
                aria-label="Citazione della sentenza"
                value={pendingDecision}
                onChange={(e) => {
                  setPendingDecision(e.target.value);
                  setPendingDecisionError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPendingDecision();
                  }
                }}
                error={pendingDecisionError ?? undefined}
                aria-invalid={pendingDecisionError ? true : undefined}
                placeholder="es. Cass. civ., n. 31310/2024"
                autoComplete="off"
              />
              <Button type="button" variant="secondary" className="shrink-0 self-start" onClick={addPendingDecision}>Aggiungi sentenza</Button>
            </div>
          ) : (
            <p className="ml-1 text-xs text-slate-500 dark:text-slate-400">Al massimo {MAX_DECISIONS} sentenze per scheda.</p>
          )}
        </div>

        {formError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/10 dark:text-red-300">
            {formError}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6 md:py-4 dark:border-slate-800">
        <Button type="button" variant="ghost" onClick={onCancel}>Annulla</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Salvo…' : 'Salva'}</Button>
      </div>
    </form>
  );
}

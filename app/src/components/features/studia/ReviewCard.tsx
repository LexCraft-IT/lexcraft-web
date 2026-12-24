import { useEffect, useRef, type KeyboardEvent } from 'react';
import { BookOpen, Check, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { AiLabel } from '../../ui/AiLabel';
import { CardValidation } from './CardValidation';
import { FIELD_CONTROL } from '../../ui/controlStyles';
import { FIELD_TEXT } from '../../../constants/interactions';
import type { AncoraScheda, SchedaDiRipasso } from '../../../types/studia';
import { clozePieces } from './cloze';
import { FOCUS_RING, MUTED_TEXT, SUCCESS_TEXT, TILE } from './progress/tokens';
import { anchorCitation, anchorLabel, formatOf, veroLabel } from './studiaLabels';
import type { ReviewAnswer } from './useReviewSession';

export interface ReviewCardProps {
  card: SchedaDiRipasso;
  revealed: boolean;
  /** Changes whenever the screen moves on to a card (or back to the same one): focus goes to the question. */
  focusKey: number;
  /** Opens the anchor's article beside the card (or over it on a phone). */
  onOpenAnchor: (anchor: AncoraScheda) => void;
  /** The answer to a true/false or fill-in-the-blank card, checked, once given: the card then says right or wrong. */
  answer?: ReviewAnswer | null;
  /** What was typed in each gap of a fill-in-the-blank card (the session keeps it, the bar's «Verifica» reads it). */
  values?: string[];
  onValuesChange?: (values: string[]) => void;
  /** Enter in the last gap. */
  onVerify?: () => void;
}

const MEASURE = 'max-w-measure';
const TEXT = 'whitespace-pre-line break-words text-left font-serif leading-[1.7]';

/**
 * A card in the lesson (Gymnasium spec §5.4, over the Studia screens spec §6 as rewritten for G2): a sheet of
 * paper on the page — the area's tile, no shadow or gradient — that comes in with each card (opacity and a few
 * pixels, 180 ms, `motion-safe:` only; the session keys it by step). The article as a small source line in the
 * interface's sans above, the question in the reader's serif one step above the answer, at the reading measure (U1).
 * Showing the answer is the card's own motion: a hairline draws across, then the answer unfolds beneath it
 * (`motion-safe:` only). Under it the explanation and the articles, each a 44 px button that opens the article
 * beside the card (in a sheet on a phone). Question, answer and explanation are plain text, left to React as
 * text nodes.
 *
 * Focus follows the screen: to the question when a card is shown, to the answer when it is revealed, which is
 * how a screen reader hears it.
 */
export function ReviewCard({ card, revealed, focusKey, onOpenAnchor, answer = null, values = [], onValuesChange, onVerify }: ReviewCardProps) {
  const question = useRef<HTMLHeadingElement>(null);
  const answerGroup = useRef<HTMLDivElement>(null);
  const gaps = useRef<HTMLParagraphElement>(null);
  const format = formatOf(card);
  const pieces = format === 'COMPLETAMENTO' ? clozePieces(card.domanda) : [];
  const gapCount = pieces.filter((piece) => piece.kind === 'gap').length;
  useEffect(() => {
    // A fill-in-the-blank card starts in its first gap, so the person types at once.
    const first = format === 'COMPLETAMENTO' ? gaps.current?.querySelector<HTMLElement>('input') : null;
    (first ?? question.current)?.focus({ preventScroll: true });
  }, [focusKey, format]);
  useEffect(() => {
    if (revealed) answerGroup.current?.focus({ preventScroll: true });
  }, [revealed]);
  const citation = anchorCitation(card);
  // The primary anchor first; one whose address names no article cannot be opened.
  const anchors = [...card.ancore].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)).filter((a) => anchorLabel(a));

  return (
    <article
      aria-label="Scheda in ripasso"
      className={cn(TILE, 'p-6 md:px-12 md:py-12', 'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2')}
    >
      {citation && <p className="mb-3 break-words text-sm font-medium text-slate-500 dark:text-slate-400">{citation}</p>}
      {card.generataConIa && <AiLabel className="mb-4" />}
      {format === 'COMPLETAMENTO' ? (
        <>
          <h2 ref={question} tabIndex={-1} className="sr-only focus:outline-none">Completa il testo</h2>
          <p ref={gaps} className={cn(MEASURE, TEXT, 'text-xl leading-[2.4] text-slate-900 md:text-2xl md:leading-[2.4] dark:text-slate-50')}>
            {/* Never the card's raw text: it holds the gaps' words. */}
            {pieces.map((piece, i) =>
              piece.kind === 'text' ? (
                <span key={i}>{piece.text}</span>
              ) : (
                <GapField
                  key={i}
                  index={piece.index}
                  total={gapCount}
                  value={values[piece.index] ?? ''}
                  mark={answer?.lacune?.[piece.index]}
                  locked={revealed}
                  onChange={(value) => {
                    const next = [...values];
                    while (next.length <= piece.index) next.push('');
                    next[piece.index] = value;
                    onValuesChange?.(next);
                  }}
                  onEnter={(element) => {
                    const fields = Array.from(gaps.current?.querySelectorAll<HTMLInputElement>('input') ?? []);
                    const at = fields.indexOf(element);
                    if (at >= 0 && at < fields.length - 1) fields[at + 1].focus();
                    else onVerify?.();
                  }}
                />
              ),
            )}
          </p>
        </>
      ) : (
        <>
          {format === 'VERO_FALSO' && <p className={cn('mb-2 text-sm font-medium', MUTED_TEXT)}>Vero o falso?</p>}
          <h2 ref={question} tabIndex={-1} className={cn(MEASURE, TEXT, 'text-2xl leading-snug text-slate-900 focus:outline-none md:text-[30px] dark:text-slate-50')}>{card.domanda}</h2>
        </>
      )}
      {revealed && (
        <>
          <hr className={cn(MEASURE, 'my-5 origin-left border-slate-200 motion-safe:animate-vlx-rule dark:border-slate-700')} />
          <div ref={answerGroup} tabIndex={-1} aria-label="Risposta" role="group" className="focus:outline-none motion-safe:animate-vlx-unfold">
            {answer && <Verdict answer={answer} vero={veroLabel(card)} />}
            <p className={cn(MEASURE, TEXT, 'text-lg text-slate-800 md:text-xl dark:text-slate-200')}>{card.risposta}</p>
            {card.spiegazione && (
              <section className="mt-6">
                <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200">Spiegazione</h3>
                <p className={cn(MEASURE, TEXT, 'text-base text-slate-600 dark:text-slate-400')}>{card.spiegazione}</p>
              </section>
            )}
            {anchors.length > 0 && (
              <section className="mt-6" aria-label="Articoli">
                <ul className="flex flex-wrap gap-2">
                  {anchors.map((anchor) => (
                    <li key={`${anchor.normaKey}|${anchor.articleId}`} className="min-w-0 max-w-full">
                      {/* bare-button: a chip of the card's article, its words wrapping inside it. */}
                      <button
                        type="button"
                        onClick={() => onOpenAnchor(anchor)}
                        title="Apri l’articolo"
                        className={cn(
                          'inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-md border border-slate-200 px-3 text-left text-sm font-medium text-slate-700 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-900',
                          'dark:border-slate-700 dark:text-slate-200 dark:hover:border-primary-700 dark:hover:bg-primary-900/30 dark:hover:text-primary-200',
                          FOCUS_RING,
                        )}
                      >
                        <BookOpen size={16} aria-hidden className="shrink-0" />
                        <span className="min-w-0 break-words">{anchorLabel(anchor)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {/* Someone else's card: how far people have validated it, once the answer is read. */}
            {card.comunita && card.validazione && <p className={cn('mt-6 text-sm', MUTED_TEXT)}><CardValidation card={card} /></p>}
          </div>
        </>
      )}
    </article>
  );
}

/** Right or wrong, in words and by shape (never by colour alone); for true/false, which one it was. */
function Verdict({ answer, vero }: { answer: ReviewAnswer; vero: string | null }) {
  const Icon = answer.esatta ? Check : X;
  return (
    <div className="mb-3 grid gap-1">
      <p className={cn('inline-flex items-center gap-2 text-base font-semibold', answer.esatta ? SUCCESS_TEXT : 'text-amber-800 dark:text-amber-300')}>
        <Icon size={18} aria-hidden />
        {answer.esatta ? 'Risposta esatta' : 'Risposta sbagliata'}
      </p>
      {vero && <p className={cn('text-sm', MUTED_TEXT)}>L’affermazione è: <span className="font-semibold text-slate-800 dark:text-slate-100">{vero}</span></p>}
    </div>
  );
}

interface GapFieldProps {
  index: number;
  total: number;
  value: string;
  /** Right or wrong once the answer is checked; undefined before. */
  mark: boolean | undefined;
  locked: boolean;
  onChange: (value: string) => void;
  onEnter: (element: HTMLInputElement) => void;
}

/** One gap of a fill-in-the-blank card, in the line of the text: a field as wide as a word or two, marked once checked. */
function GapField({ index, total, value, mark, locked, onChange, onEnter }: GapFieldProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || locked || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onEnter(event.currentTarget);
  };
  return (
    <span className="mx-1 inline-flex max-w-full items-center gap-1 align-middle">
      {/* bare-input: a gap in the line of a sentence, as wide as a word — `Input` is a labelled block that fills its row. */}
      <input
        type="text"
        value={value}
        readOnly={locked}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        aria-label={`Lacuna ${index + 1} di ${total}`}
        aria-invalid={mark === false ? true : undefined}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={80}
        // It grows with what is typed (never with the answer, which would hint its length), within the card's width.
        style={{ width: `calc(${Math.max(9, value.length + 2)}ch + 1.5rem)` }}
        className={cn(
          FIELD_CONTROL, FIELD_TEXT, 'min-h-11 max-w-full px-3 font-sans',
          mark === true && 'border-green-700 dark:border-green-500',
          mark === false && 'border-amber-600 dark:border-amber-500',
        )}
      />
      {mark !== undefined && (
        <span className={cn('inline-flex shrink-0 items-center', mark ? SUCCESS_TEXT : 'text-amber-800 dark:text-amber-300')}>
          {mark ? <Check size={18} aria-hidden /> : <X size={18} aria-hidden />}
          <span className="sr-only">{mark ? 'giusta' : 'sbagliata'}</span>
        </span>
      )}
    </span>
  );
}

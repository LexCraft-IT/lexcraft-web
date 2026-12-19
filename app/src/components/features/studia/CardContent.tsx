import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import type { AncoraScheda, Scheda } from '../../../types/studia';
import { MUTED_TEXT } from './progress/tokens';
import { fillCloze, parseCloze } from './cloze';
import { anchorLabel, formatOf, veroLabel } from './studiaLabels';

/** A source line, a heading of the card's parts: Inter, small, the reader's grey. */
export const PART_HEADING = 'mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200';
export const MEASURE = 'max-w-measure';

/**
 * A fill-in-the-blank question for its author or a validator: the text with each gap's words in place, marked, so the
 * card reads whole (the review is where the blanks are drawn). A text that does not parse is shown as written.
 */
export function ClozeText({ text }: { text: string }) {
  const parsed = parseCloze(text);
  if (!parsed.ok) return <>{text}</>;
  return (
    <>
      {parsed.cloze.parts.map((part, i) =>
        'text' in part ? (
          <span key={i}>{part.text}</span>
        ) : (
          <span key={i} className="font-semibold underline decoration-dotted underline-offset-4">{part.gap.join(' / ')}</span>
        ),
      )}
    </>
  );
}

/**
 * What a card says, read like the law it rests on: the article it rests on as a source line, then the question and the
 * answer in the reader's serif, set apart by one rule, the explanation, the other anchors and the decisions. Plain text,
 * left to React as text nodes. The anchors open their article through `onOpenAnchor`. Shared by «Le mie schede» and the
 * community's page, which add what is theirs around it.
 */
export function CardContent({ card, onOpenAnchor }: { card: Scheda; onOpenAnchor: (anchor: AncoraScheda) => void }) {
  // The primary anchor first; one whose address names no article cannot be opened.
  const anchors = [...card.ancore].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)).filter((a) => anchorLabel(a));
  const [source, ...others] = anchors;
  const format = formatOf(card);
  const vero = veroLabel(card);
  const parsedCloze = format === 'COMPLETAMENTO' ? parseCloze(card.domanda) : null;
  // A fill-in-the-blank answer the server wrote itself repeats the question: it is not said twice.
  const answerRepeatsQuestion = parsedCloze?.ok === true && fillCloze(parsedCloze.cloze) === card.risposta;
  const decisions = card.sentenze ?? [];

  return (
    <>
      <div>
        {source && (
          <Button type="button" variant="link" onClick={() => onOpenAnchor(source)} title="Apri l’articolo nel lettore" className={cn('mb-1 text-left', MUTED_TEXT)}>
            {anchorLabel(source)}
          </Button>
        )}
        <h3 className={cn(MEASURE, 'whitespace-pre-line break-words text-left font-serif text-xl leading-[1.7] text-slate-900 dark:text-slate-50')}>
          {format === 'COMPLETAMENTO' ? <ClozeText text={card.domanda} /> : card.domanda}
        </h3>
        {!answerRepeatsQuestion && (
          <>
            <hr className={cn(MEASURE, 'my-4 border-slate-200 dark:border-slate-700')} />
            {vero && (
              <p className="mb-1 text-sm text-slate-500 dark:text-slate-400">
                L’affermazione è <span className="font-semibold text-slate-800 dark:text-slate-100">{vero}</span>. Perché:
              </p>
            )}
            <p className={cn(MEASURE, 'whitespace-pre-line break-words text-left font-serif text-lg leading-[1.7] text-slate-800 dark:text-slate-200')}>{card.risposta}</p>
          </>
        )}
      </div>

      {card.spiegazione && (
        <section>
          <h4 className={PART_HEADING}>Spiegazione</h4>
          <p className={cn(MEASURE, 'whitespace-pre-line break-words text-left font-serif text-base leading-[1.7] text-slate-600 dark:text-slate-400')}>{card.spiegazione}</p>
        </section>
      )}

      {others.length > 0 && (
        <section>
          <h4 className={PART_HEADING}>Altre ancore</h4>
          <ul>
            {others.map((anchor) => (
              <li key={`${anchor.normaKey}|${anchor.articleId}`}>
                <Button type="button" variant="link" onClick={() => onOpenAnchor(anchor)} title="Apri l’articolo nel lettore" className="text-left">
                  {anchorLabel(anchor)}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {decisions.length > 0 && (
        <section aria-labelledby={`sentenze-${card.id}`}>
          <h4 id={`sentenze-${card.id}`} className={PART_HEADING}>Sentenze</h4>
          <ul className="space-y-1">
            {decisions.map((decision) => (
              <li key={decision.decisionKey} className={cn(MEASURE, 'break-words text-sm text-slate-700 dark:text-slate-300')}>{decision.etichetta}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

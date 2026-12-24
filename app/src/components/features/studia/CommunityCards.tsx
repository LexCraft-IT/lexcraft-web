import { ThumbsUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { CARD_GRID_COLUMNS } from '../../layout/frame';
import type { SchedaPubblica } from '../../../types/comunita';
import { AiMark } from '../../ui/AiLabel';
import { CardValidation } from './CardValidation';
import { FOCUS_RING, INK_BORDER, MUTED_TEXT, subjectHue } from './progress/tokens';
import { FORMATO_LABEL, MATERIA_LABEL, TIPO_LABEL, anchorCitation, formatOf, questionPreview } from './studiaLabels';
import { authorLine } from './communityLabels';

export const COMMUNITY_PATH = '/learn/comunita';

/**
 * A community card as a tile, drawn as «Le mie schede» draws its own: the front in the reader's serif (a fill-in-the-blank
 * text with its gaps as «…», never the words they ask for), its kind and citation, its subject's dot, its state, its
 * author with the qualification, and its score. The selected one takes an ink edge and a tint.
 */
function CommunityTile({ card, selected }: { card: SchedaPubblica; selected: boolean }) {
  const citation = anchorCitation(card);
  const format = formatOf(card);
  // The format only, never a true/false card's truth: a reader may add the card to their review, and the list
  // must not answer it for them (the detail shows it with the answer).
  const formatLine = format === 'DOMANDA_RISPOSTA' ? null : FORMATO_LABEL[format];
  const kind = [TIPO_LABEL[card.tipo], formatLine, citation].filter(Boolean).join(' · ');
  return (
    <li className="min-w-0">
      <Link
        to={`${COMMUNITY_PATH}/${encodeURIComponent(card.id)}`}
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'flex h-full min-h-[44px] flex-col gap-2 rounded-lg border p-3.5 transition-colors',
          FOCUS_RING,
          selected
            ? cn('border-2 bg-primary-50 dark:bg-primary-900/30', INK_BORDER)
            : 'border-slate-200 bg-card hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800/60',
        )}
      >
        <span className="line-clamp-3 break-words font-serif text-base leading-snug text-slate-900 dark:text-slate-50">{questionPreview(card)}</span>
        <span className={cn('mt-auto grid gap-1.5 text-xs', selected ? 'text-slate-600 dark:text-slate-300' : MUTED_TEXT)}>
          <span className="min-w-0 break-words">{kind}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: subjectHue(card.materia) }} />
              {MATERIA_LABEL[card.materia]}
            </span>
            <CardValidation card={card} />
            {card.generataConIa && <AiMark />}
            {card.aggiunta && <span className="font-medium">Nel mio ripasso</span>}
          </span>
          <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span className="min-w-0 break-words">{authorLine(card.autore)}</span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <ThumbsUp size={12} aria-hidden />
              {card.punteggio}
              <span className="sr-only"> di punteggio</span>
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * The community's cards as tiles across the page's width, in a grid of cards of at least 20rem (`CARD_GRID_COLUMNS`, U1),
 * or in one column beside a selected card.
 */
export function CommunityCards({ cards, selectedId, grid = false }: { cards: SchedaPubblica[]; selectedId: string | undefined; grid?: boolean }) {
  return (
    <section aria-label="Schede della comunità" className="min-w-0">
      <h2 className="sr-only">Schede della comunità</h2>
      <ul className={cn('grid gap-2', grid && CARD_GRID_COLUMNS)}>
        {cards.map((card) => (
          <CommunityTile key={card.id} card={card} selected={card.id === selectedId} />
        ))}
      </ul>
    </section>
  );
}

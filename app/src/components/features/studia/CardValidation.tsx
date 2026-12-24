import type { Scheda } from '../../../types/studia';
import { cn } from '../../../lib/utils';
import { StateChip } from './StateChip';
import { validationWords } from './validationWords';

/** A card's state with the validators' votes counted beside it: «Proposta · 1 di 2 validazioni», «Validata · 3 favorevoli». */
export function CardValidation({ card, className }: { card: Pick<Scheda, 'stato' | 'validazione'>; className?: string }) {
  const words = validationWords(card.stato, card.validazione);
  return (
    <span className={cn('inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5', className)}>
      <StateChip stato={card.stato} />
      {words && <span className="tabular-nums"><span aria-hidden>· </span>{words}</span>}
    </span>
  );
}

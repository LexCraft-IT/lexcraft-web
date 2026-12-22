import { cn } from '../../../lib/utils';
import { PILL_RADIUS } from '../../ui/controlStyles';
import { PASSAGE_LABEL_NAME } from '../../../utils/passageLabels';
import type { PassageLabel } from '../../../types';

/**
 * The label of a decision's shared passage (T212), in the ink of the Forum's pills: the same in the decision's panel and
 * in the Forum's «Passaggi delle sentenze».
 */
export function PassageLabelPill({ label, className }: { label: PassageLabel; className?: string }) {
  return (
    <span
      data-passage-label={label}
      className={cn(
        'inline-flex items-center border border-ink-300 px-2 py-0.5 font-sans text-[11px] font-medium text-ink-700 dark:border-ink-700 dark:text-ink-300',
        PILL_RADIUS,
        className,
      )}
    >
      {PASSAGE_LABEL_NAME[label]}
    </span>
  );
}

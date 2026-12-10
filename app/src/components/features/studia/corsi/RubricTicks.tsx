import { cn } from '../../../../lib/utils';
import { FOCUS_RING } from '../progress/tokens';

interface RubricTicksProps {
  rubric: readonly string[];
  ticks: readonly number[];
  onToggle: (i: number) => void;
  disabled?: boolean;
}

/** A rubric's criteria to tick (the module's open question, the exam's opinion): the reader's own check, never scored. */
export function RubricTicks({ rubric, ticks, onToggle, disabled = false }: RubricTicksProps) {
  return rubric.map((criterio, i) => (
    <label
      key={i}
      className={cn('grid min-h-[44px] grid-cols-[auto_minmax(0,1fr)] items-center gap-3 text-base text-slate-900 dark:text-slate-100', disabled ? 'cursor-default' : 'cursor-pointer')}
    >
      {/* bare-input: a checkbox, which has no common component; the row is its label. */}
      <input
        type="checkbox"
        checked={ticks.includes(i)}
        disabled={disabled}
        onChange={() => onToggle(i)}
        className={cn('h-5 w-5 accent-primary-800 dark:accent-primary-300', FOCUS_RING)}
      />
      <span className="break-words">{criterio}</span>
    </label>
  ));
}

import { motion, useReducedMotion } from 'framer-motion';
import { dur, ease } from '../../lib/motion';
import { cn } from '../../lib/utils';

/**
 * The steps of a deadline calculation as a vertical timeline (proposal inspired by the
 * dashboard timelines of MC2 UI, reimplemented from scratch for LexCraft: no MC2 code,
 * whose licence is not stated on its site). Pietra tokens only (ink/toga via the slate
 * aliases), one sober entrance per step, nothing moves under reduced motion. The list
 * stays an ordered list for assistive technology; the line and dots are decoration.
 */
export function DeadlineStepsTimeline({ id, steps, className }: { id?: string; steps: string[]; className?: string }) {
  const still = useReducedMotion() ?? false;
  return (
    <ol id={id} className={cn('relative space-y-3 pl-6 text-sm text-slate-700 dark:text-slate-300', className)}>
      <span aria-hidden className="absolute bottom-1 left-1.5 top-1 w-px bg-slate-200 dark:bg-slate-800" />
      {steps.map((step, i) => (
        <motion.li
          key={`${i}-${step}`}
          className="relative"
          initial={still ? false : { opacity: 0, transform: 'translateY(4px)' }}
          animate={{ opacity: 1, transform: 'translateY(0)' }}
          transition={{ duration: dur.pop, ease: ease.out, delay: still ? 0 : Math.min(i, 6) * 0.03 }}
        >
          <span
            aria-hidden
            className={cn(
              'absolute -left-6 top-1 h-3 w-3 rounded-full border-2 border-slate-50 dark:border-slate-950',
              i === steps.length - 1 ? 'bg-slate-900 dark:bg-slate-50' : 'bg-slate-300 dark:bg-slate-600',
            )}
          />
          <span className="sr-only">Passo {i + 1} di {steps.length}: </span>
          {step}
        </motion.li>
      ))}
    </ol>
  );
}

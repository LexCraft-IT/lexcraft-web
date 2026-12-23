import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { TriangleAlert } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { dur, ease } from '../../../lib/motion';
import type { Task } from '../../../types/tasks';
import { watchNow } from './deadlineRisk';

/**
 * «Da guardare ora», on top of «Scadenziario» (pattern Veyra Health, reimplemented from
 * scratch: the overview ordered by risk, the most dangerous case first, already flagged —
 * no Veyra code or layout copied). A glance, not a second list: the tasks stay in their
 * groups below, where they are ticked and opened; here only the title and the facts that
 * flag it, in words — dates and days left, never a score. Pietra ink/toga, one sober
 * entrance, nothing moves under reduced motion. Nothing flagged: nothing drawn.
 */
export function RiskFirstSection({ tasks, today, className }: { tasks: readonly Task[]; today: string; className?: string }) {
  const id = useId();
  const still = useReducedMotion() ?? false;
  const flagged = watchNow(tasks, today);
  if (flagged.length === 0) return null;
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={cn('rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40', className)}
    >
      <h3 id={`${id}-heading`} className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
        <TriangleAlert size={16} aria-hidden className="shrink-0" />
        Da guardare ora
      </h3>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
        Ordinati per vicinanza del termine, non per data: prima ciò che è già scaduto o scade prima. L'app non distingue termini perentori e ordinatori.
      </p>
      <ol className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
        {flagged.map(({ task, reading }, i) => (
          <motion.li
            key={task.id}
            className="flex min-h-11 flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2"
            initial={still ? false : { opacity: 0, transform: 'translateY(4px)' }}
            animate={{ opacity: 1, transform: 'translateY(0)' }}
            transition={{ duration: dur.pop, ease: ease.out, delay: still ? 0 : Math.min(i, 6) * 0.03 }}
          >
            <span className="sr-only">{i + 1}° da guardare: </span>
            <span className="min-w-0 flex-1 basis-56 truncate text-sm font-medium text-slate-900 dark:text-slate-50" title={task.title}>
              {task.title}
            </span>
            <span className="text-sm text-slate-600 dark:text-slate-400">{reading.reasons.join(' · ')}</span>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

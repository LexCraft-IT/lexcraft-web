import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';

/**
 * A KPI number that rolls to its value once (proposal inspired by the animated stats of
 * MC2 UI, reimplemented from scratch for LexCraft: no MC2 code, whose licence is not
 * stated on its site). Sober by the frequency rule: one short count on arrival, tabular
 * figures so nothing shifts, the final value announced at once, and no movement at all
 * under reduced motion. For facts (pratiche, scadenze, schede), never for a score.
 */
export function AnimatedStat({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: number;
  hint?: string;
  className?: string;
}) {
  const still = useReducedMotion() ?? false;
  const [shown, setShown] = useState(still ? value : 0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (still) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const span = 320;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / span);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [value, still]);

  return (
    <div className={cn('rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40', className)}>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400">{label}</p>
      <p className="mt-1 font-serif text-2xl font-medium tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
        <span aria-hidden>{shown.toLocaleString('it-IT')}</span>
        <span className="sr-only">{value.toLocaleString('it-IT')}</span>
      </p>
      {hint && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

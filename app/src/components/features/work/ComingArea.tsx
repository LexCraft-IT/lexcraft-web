import type { ReactNode } from 'react';
import { cn } from '../../../lib/utils';

/**
 * The empty space an area of Work holds until its screen is built (phase 0 of the Work UI plan): a title and «In arrivo».
 * Each area's folder has its own component that renders this; the session that builds the area replaces that component
 * and nothing else (the mount points import the folder's `index.ts`, never this file).
 */
export function ComingArea({ title, children, level = 2, className }: { title: string; children?: ReactNode; level?: 2 | 3; className?: string }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section aria-label={title} className={cn('grid gap-1', className)}>
      <Heading tabIndex={-1} data-focus-fallback className="text-base font-semibold text-ink-900 dark:text-ink-50">{title}</Heading>
      <p className="text-sm text-slate-600 dark:text-slate-400">{children ?? 'In arrivo.'}</p>
    </section>
  );
}

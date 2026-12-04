import { cn } from '../../../lib/utils';

/**
 * The mark's words, small, as «Non nella pratica» is; a long title is cut, never the row's name. Pietra 2: the ink's own
 * greys on the same shape as «Non nella pratica», the state in a small green dot (not a green box that clashes with the stone).
 */
export function HeldInMark({ label, className }: { label: string; className?: string }) {
  return (
    <span title={label} className={cn('inline-flex min-w-0 max-w-[45%] items-center gap-1.5 rounded bg-ink-100 px-2 py-0.5 text-[11px] font-medium text-ink-700 dark:bg-white/10 dark:text-slate-200', className)}>
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
      <span className="truncate">{label}</span>
    </span>
  );
}

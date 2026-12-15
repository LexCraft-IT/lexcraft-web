import { forwardRef, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Input, type InputProps } from '../../ui/Input';
import { Skeleton } from '../../ui/Skeleton';
import { CARD_RADIUS, FIELD_ERROR } from '../../ui/controlStyles';

export const MUTED = 'text-slate-600 dark:text-slate-400';
/** A block of the practice's card: a thin box, 8 px corners. */
/** A block inside a card or a sheet: a rule above it, never a box in a box. */
export const SECTION = 'border-t border-slate-200 pt-3 dark:border-slate-800';
export const PANEL = cn('border border-slate-200 p-3 dark:border-slate-800', CARD_RADIUS);

/** A write's refusal, in the server's words, in a live region (always mounted, empty when idle). */
export function WriteError({ message }: { message: string | null }) {
  return (
    <p role="alert" className={cn(FIELD_ERROR, !message && 'sr-only')}>
      {message}
    </p>
  );
}

/** A read that failed, with «Riprova»; what was on screen stays above it. */
export function ReadError({ what, onRetry, detail }: { what: string; onRetry: () => void; detail?: string | null }) {
  return (
    <div role="alert" className={cn('flex flex-wrap items-center gap-3 border border-red-300 px-3 py-2 dark:border-red-800', CARD_RADIUS)}>
      <p className="text-sm text-slate-700 dark:text-slate-300">Non riesco a leggere {what}.{detail ? ` ${detail}` : ''}</p>
      <Button size="lg" variant="secondary" onClick={onRetry}>Riprova</Button>
    </div>
  );
}

export function ReadSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-2">
      <span role="status" className="sr-only">Lettura in corso</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} aria-hidden variant="text" className="h-8 w-full" />
      ))}
    </div>
  );
}

/** A form's row of buttons, saves first. */
export function FormButtons({ busy, saveLabel = 'Salva', onCancel }: { busy: boolean; saveLabel?: string; onCancel: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="lg" type="submit" loading={busy}>{saveLabel}</Button>
      <Button size="lg" type="button" variant="secondary" onClick={onCancel} disabled={busy}>Annulla</Button>
    </div>
  );
}

/** The view's heading: a real `h2`, which takes the focus on a change of view (`data-focus-fallback`). */
export function ViewHeading({ children, headingRef, visible = false, barLeaf }: { children: ReactNode; headingRef?: React.Ref<HTMLHeadingElement>; visible?: boolean; barLeaf?: string }) {
  return (
    <h2 ref={headingRef} id="work-view-heading" tabIndex={-1} data-focus-fallback data-bar-leaf={barLeaf} className={visible ? 'text-lg font-semibold text-ink-900 dark:text-ink-50' : 'sr-only'}>
      {children}
    </h2>
  );
}

/** `Input` at 44 px from md up as well (the common one is 36 there): every control of Work is 44 px at every width. */
export const WorkInput = forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) => (
  <Input ref={ref} className={cn('md:min-h-11', className)} {...props} />
));
WorkInput.displayName = 'WorkInput';

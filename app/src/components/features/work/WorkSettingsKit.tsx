import type { ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import type { WriteNote } from './WorkSettingsHooks';

const MUTED = 'text-slate-600 dark:text-slate-400';

/** A result or an error, in a live region (always in the page, so the line is announced when it fills). */
export function Live({ note, error }: { note?: WriteNote | null; error?: string | null }) {
  const text = error ?? note?.text ?? '';
  const bad = Boolean(error) || note?.kind === 'error';
  return (
    <p role={bad ? 'alert' : 'status'} className={cn('min-h-5 text-sm', bad ? 'font-medium text-red-700 dark:text-red-300' : MUTED)}>
      {text}
    </p>
  );
}

/** A sub-view's heading: focus goes here when the view changes. */
export function SubHeading({ id, children, hint }: { id: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="grid gap-1">
      <h3 id={id} tabIndex={-1} className="font-serif text-lg font-medium text-ink-900 outline-none dark:text-ink-50">
        {children}
      </h3>
      {hint && <p className={cn('text-sm', MUTED)}>{hint}</p>}
    </div>
  );
}



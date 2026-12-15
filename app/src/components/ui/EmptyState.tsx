import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { Illustration, type IllustrationName } from './Illustration';
import { STATE_BLOCK, STATE_TITLE } from '../../features/problems/stateStyles';

export interface EmptyStateProps {
  variant: 'dossier' | 'history' | 'environment' | 'search' | 'bookmarks' | 'threads' | 'notifications' | 'generic';
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  /** LC35: an engraving over the words, where the list has one of its own. */
  art?: IllustrationName;
  /** Centred on a page or a panel (the default), or at the start of a column of text. */
  align?: 'center' | 'start';
}

/**
 * An empty list's words (LC21): what is missing, what it is for, and the one way to begin. The template's drawn
 * folders, clocks and globes went in LC21; since LC35 (Luca, 16 November) a list may show one of LexCraft's own
 * engravings (`art`, `ui/Illustration`). `variant` stays for the callers and a test that names the case. The voice is
 * the states' one (`features/problems/stateStyles`, rifinitura 2): the same as a source that does not answer.
 */
export function EmptyState({ variant, title, description, action, className, art, align = 'center' }: EmptyStateProps) {
  const centred = align === 'center';
  return (
    <div
      data-variant={variant}
      className={cn(STATE_BLOCK, centred ? 'mx-auto justify-items-center px-4 py-12 text-center md:py-16' : 'justify-items-start py-1', className)}
    >
      {art && <Illustration name={art} className={cn('mb-1 h-28 w-28', centred && 'mx-auto')} />}
      <h3 className={STATE_TITLE}>{title}</h3>
      {description && <p className="text-pretty">{description}</p>}
      {action && (
        <div className={cn('mt-2.5 flex flex-col gap-x-3.5 gap-y-2 sm:flex-row sm:items-center', centred && 'justify-center')}>
          {action}
        </div>
      )}
    </div>
  );
}

import type { ReactNode } from 'react';
import { CloudOff, ExternalLink, Hourglass, Info, Library, SearchX, WifiOff, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { cn } from '../../lib/utils';
import { STATE_BLOCK, STATE_TITLE } from './stateStyles';
import { ConnectOnlinePanel } from '../onlineAccess/ConnectOnlinePanel';
import type { SourceProblem, SourceProblemKind } from '../../utils/sourceProblem';

/**
 * Where the notice sits: `toast` floats over the page (the search's failure), `inline` sits in a small surface (a
 * citation's preview, a block of the Scrivania, a form), `block` fills a page or a panel, centred as `EmptyState`.
 */
export type ProblemLayout = 'toast' | 'inline' | 'block';

interface ProblemNoticeProps {
  problem: SourceProblem;
  layout?: ProblemLayout;
  /** Asks again. Drawn as «Riprova» only when the problem says it may help; after a sign-in it runs by itself. */
  onRetry?: () => void;
  /** Closes a toast. */
  onDismiss?: () => void;
  /** Another way on, beside «Riprova» (a link to the act's index, …). */
  action?: ReactNode;
  /** A `block`'s place: centred on a page or a panel, `start` at the edge of a column of text (the reader). */
  align?: 'center' | 'start';
  className?: string;
}

const ICONS: Record<SourceProblemKind, typeof Info> = {
  article_not_in_act: SearchX,
  not_found: SearchX,
  sign_in: Info,
  app: Info,
  bad_request: Info,
  rate_limited: Hourglass,
  source_down: CloudOff,
  offline: WifiOff,
  empty: Library,
};

/**
 * The one notice of a failed source request (T172): what happened, why, what to do, the same words and the same look
 * wherever a source is read. The words are `utils/sourceProblem`'s; a desktop app not yet signed in gets the panel that
 * signs in (`ConnectOnlinePanel`) when there is a request to run again. Not red: a mistyped number or a source that
 * does not answer is not the reader's fault, and red keeps its meaning (Pietra).
 */
export function ProblemNotice({ problem, layout = 'inline', align = 'center', onRetry, onDismiss, action, className }: ProblemNoticeProps) {
  if (problem.kind === 'sign_in' && onRetry) {
    return <ConnectOnlinePanel className={cn(layout === 'toast' ? 'w-full max-w-md p-4 shadow-md' : 'p-3', className)} onConnected={onRetry} />;
  }
  const Icon = ICONS[problem.kind];
  const role = problem.kind === 'empty' ? 'status' : 'alert';
  const retry = problem.retry && onRetry ? (
    <Button type="button" size={layout === 'block' ? 'md' : 'sm'} variant={layout === 'inline' ? 'secondary' : 'primary'} onClick={onRetry}>
      Riprova
    </Button>
  ) : null;
  const official = problem.official ? (
    <a href={problem.official.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline">
      <ExternalLink aria-hidden size={14} /> {problem.official.label}
    </a>
  ) : null;
  const actions = retry || official || action ? <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">{retry}{official}{action}</div> : null;

  if (layout === 'block') {
    // Rifinitura 2, «gli stati»: the empty place's voice (`EmptyState`): a title in EB Garamond, what to do under it,
    // the one action. No icon: the words say it. `align="start"` inside a column of text (the reader), centred elsewhere.
    return (
      <div
        role={role}
        data-problem={problem.kind}
        className={cn(STATE_BLOCK, align === 'center' ? 'mx-auto justify-items-center px-4 py-12 text-center md:py-16' : 'justify-items-start py-1', className)}
      >
        <h3 className={STATE_TITLE}>{problem.title}</h3>
        <p className="text-pretty">{problem.reason}</p>
        {actions && <div className="mt-2.5">{actions}</div>}
      </div>
    );
  }

  const toast = layout === 'toast';
  // Rifinitura 2 (C1, C2): one icon, no box around it; the title says what, the line says what to do.
  return (
    <div
      role={role}
      data-problem={problem.kind}
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 font-sans text-[13px] leading-[19px] text-ink-600 dark:text-ink-400',
        toast && 'w-full rounded-[14px] border border-ink-300 bg-card py-[13px] pl-3.5 pr-3 shadow-lg dark:border-ink-700',
        className,
      )}
    >
      <Icon aria-hidden size={18} className="mt-px text-ink-600 dark:text-ink-400" />
      <div className="min-w-0">
        <p className="font-semibold text-ink-900 dark:text-ink-50">{problem.title}</p>
        <p className="text-pretty">{problem.reason}</p>
        {actions && <div className="mt-1.5">{actions}</div>}
      </div>
      {onDismiss ? (
        <IconButton size="sm" onClick={onDismiss} aria-label="Chiudi l’avviso" icon={<X aria-hidden />} className="-mr-0.5 -mt-1 shrink-0" />
      ) : <span aria-hidden />}
    </div>
  );
}

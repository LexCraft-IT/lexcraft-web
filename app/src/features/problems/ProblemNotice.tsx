import type { ReactNode } from 'react';
import { CloudOff, Hourglass, Info, Library, SearchX, WifiOff, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { cn } from '../../lib/utils';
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
export function ProblemNotice({ problem, layout = 'inline', onRetry, onDismiss, action, className }: ProblemNoticeProps) {
  if (problem.kind === 'sign_in' && onRetry) {
    return <ConnectOnlinePanel className={cn(layout === 'toast' ? 'w-full max-w-md p-4 shadow-md' : 'p-3', className)} onConnected={onRetry} />;
  }
  const Icon = ICONS[problem.kind];
  const retry = problem.retry && onRetry ? (
    <Button type="button" size="sm" variant={layout === 'inline' ? 'secondary' : 'primary'} onClick={onRetry}>
      Riprova
    </Button>
  ) : null;
  const actions = retry || action ? <div className="flex flex-wrap items-center gap-2">{retry}{action}</div> : null;

  if (layout === 'block') {
    return (
      <div role={problem.kind === 'empty' ? 'status' : 'alert'} data-problem={problem.kind} className={cn('px-4 py-12 text-center md:py-16', className)}>
        <Icon aria-hidden size={28} className="mx-auto mb-4 text-slate-500 dark:text-slate-400" />
        <h3 className="mb-2 font-serif text-[22px] font-normal leading-tight text-slate-900 dark:text-slate-50">{problem.title}</h3>
        <p className="mx-auto mb-6 max-w-md text-sm text-slate-600 dark:text-slate-300">{problem.reason}</p>
        {actions && <div className="flex justify-center">{actions}</div>}
      </div>
    );
  }

  const toast = layout === 'toast';
  return (
    <div
      role={problem.kind === 'empty' ? 'status' : 'alert'}
      data-problem={problem.kind}
      className={cn(
        'flex items-start gap-3',
        toast && 'rounded-lg border border-slate-200 bg-card p-4 shadow-md dark:border-slate-800 dark:bg-slate-900',
        className,
      )}
    >
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
          toast ? 'size-10' : 'size-8',
        )}
      >
        <Icon aria-hidden size={toast ? 20 : 16} />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{problem.title}</p>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{problem.reason}</p>
        {actions && <div className="pt-1">{actions}</div>}
      </div>
      {onDismiss && (
        <IconButton size="sm" onClick={onDismiss} aria-label="Chiudi l’avviso" icon={<X aria-hidden />} className="shrink-0" />
      )}
    </div>
  );
}

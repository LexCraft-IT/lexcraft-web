import { useState } from 'react';
import { Link } from 'react-router-dom';
import { forumModerationService } from '../../../services/forumModerationService';
import type { ReportQueueStatus, ReportReason, ReportedContribution } from '../../../types/moderation';
import { getErrorMessage } from '../../../utils/errors';
import { MATERIA_LABEL } from '../studia/studiaLabels';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { COMMUNITY_PATH, Pill } from './CommunityThreadView';
import { ForumSpace } from './ForumSpace';
import { ModerationDecision } from './ModerationDecision';
import { ACTION_TITLE, type ModerationAction } from './moderationActions';
import { REPORT_REASON_LABEL, reasonLabel } from './reportReasons';

const moment = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const DONE: Record<ModerationAction, string> = {
  hide: 'Contributo nascosto.',
  dismiss: 'Segnalazioni archiviate.',
  show: 'Contributo di nuovo visibile.',
  empty: 'Contributo svuotato.',
};

const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;

/** The reason most of the reports give, the first reported on a tie. */
function mostGiven(reported: ReportedContribution): ReportReason {
  const times = (reason: ReportReason) => reported.reports.filter((report) => report.reason === reason).length;
  return [...reported.reasons].sort((a, b) => times(b) - times(a))[0] ?? 'altro';
}

/** Where the contribution stands: the decision, or the article as it is cited. */
const sourceOf = (anchor: ReportedContribution['anchor']) => anchor && (anchor.decisionLabel ?? anchor.articleLabel ?? `art. ${anchor.articleId}`);

/** The panel under an article sends «segnalazione» with no reason chosen: nothing the reporter wrote. */
const written = (details: string | null) => (details && details !== 'segnalazione' ? details : null);

interface Props {
  reported: ReportedContribution;
  status: ReportQueueStatus;
  /** Only an administrator empties a contribution, and only one whose author's account is gone. */
  isAdmin: boolean;
  /** Decided, or found decided by someone else: the list is read again, with what to say. */
  onDecided: (said: string) => void;
}

/** A reported contribution: what it says, why it was reported, and what a moderator can do with it. */
export function ReportedItem({ reported, status, isAdmin, onDecided }: Props) {
  const { kind, itemId, threadId, item, anchor, reports, materia } = reported;
  const [action, setAction] = useState<ModerationAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (next: ModerationAction) => { setError(null); setAction(next); };

  // Nobody named: to an administrator the account is gone; a subject's moderator reads public names alone, so it may as
  // well be someone without a profile.
  const nameless = item !== null && item.author === null && item.authorName === null;
  const anonymous = nameless && isAdmin;
  const author = item && (item.authorName ?? item.author);
  // The text as it was reported, where today's is another: edited since, emptied, or gone. A discussion's copy holds its
  // title, then a blank line, then its text.
  const today = item && (item.title ? `${item.title}\n\n${item.body}` : item.body);
  const copies = [...new Set(reports.map((report) => report.reportedText).filter((text): text is string => Boolean(text)))]
    .filter((text) => text !== today);
  const what = kind === 'thread' ? 'Discussione' : 'Risposta o commento';
  const source = sourceOf(anchor);
  const name = item?.title || (author ? `${what.toLowerCase()} di ${author}` : what.toLowerCase());

  const decide = async ({ reason, category }: { reason: string; category: ReportReason }) => {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      if (action === 'hide') await forumModerationService.resolve(kind, itemId, { action, category, reason });
      else if (action === 'dismiss') await forumModerationService.resolve(kind, itemId, { action, reason });
      else if (action === 'show') await forumModerationService.show(kind, itemId, reason);
      else await forumModerationService.empty(kind, itemId, reason);
      setAction(null);
      onDecided(DONE[action]);
    } catch (failure) {
      // Another moderator decided first, or the contribution went meanwhile: the list says how it stands now.
      if (statusOf(failure) === 404) {
        setAction(null);
        onDecided(getErrorMessage(failure) || 'Questo contributo è già stato deciso.');
      } else setError(getErrorMessage(failure) || 'Impossibile registrare la decisione. Riprova.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border-b border-slate-200 py-5 dark:border-slate-800">
      <article aria-label={`${what}${author ? ` di ${author}` : ''}${source ? `, su ${source}` : ''}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-200">{what}</span>
          {materia && <span>{MATERIA_LABEL[materia]}</span>}
          {source && <span>su {source}</span>}
          {item && <span>{author ? `di ${author}` : anonymous ? 'di un utente cancellato' : 'autore senza un profilo nel Forum'}</span>}
          {item?.isHidden && <Pill strong>Nascosto{item.hiddenReason ? `: ${reasonLabel(item.hiddenReason)?.toLowerCase()}` : ''}</Pill>}
        </div>
        {item?.title && <h3 className="mt-1 font-serif text-[19px] leading-snug text-slate-900 dark:text-slate-50">{item.title}</h3>}
        {anchor?.passage && <p className="mt-1 max-w-measure text-sm italic text-slate-600 dark:text-slate-400">Sul passo «{anchor.passage}»</p>}
        {item && !item.emptied && <p className="mt-2 max-w-measure whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">{item.body}</p>}
        {item?.emptied && <p className="mt-2 text-sm italic text-slate-600 dark:text-slate-400">Il testo è stato cancellato. Il posto resta nella discussione.</p>}
        {!item && <p className="mt-2 text-sm italic text-slate-600 dark:text-slate-400">Chi l’ha scritto l’ha cancellato: si può solo archiviare.</p>}
        {copies.map((text) => (
          <div key={text} className="mt-3 max-w-measure border-l border-slate-300 pl-4 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">Il testo quando è stato segnalato</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{text}</p>
          </div>
        ))}

        <h4 className="mt-4 text-[13px] font-semibold text-slate-900 dark:text-slate-50">
          {reports.length === 1 ? '1 segnalazione' : `${reports.length} segnalazioni`}
        </h4>
        <ul className="mt-1 grid gap-1.5 text-sm text-slate-700 dark:text-slate-300">
          {reports.map((report, index) => (
            <li key={`${report.createdAt}-${index}`}>
              <span className="font-medium">{REPORT_REASON_LABEL[report.reason] ?? report.reason}</span>
              <span className="text-slate-600 dark:text-slate-400"> · {moment(report.createdAt)}</span>
              {written(report.details) && <p className="max-w-measure whitespace-pre-wrap">«{written(report.details)}»</p>}
              {report.resolutionNote && <p className="max-w-measure text-slate-600 dark:text-slate-400">Motivo della decisione{report.resolvedAt ? ` (${moment(report.resolvedAt)})` : ''}: {report.resolutionNote}</p>}
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {status === 'pending' && item && !item.isHidden && !item.emptied && (
            <Button type="button" variant="danger" onClick={() => open('hide')} aria-expanded={action === 'hide'} aria-label={`Nascondi: ${name}`}>Nascondi</Button>
          )}
          {status === 'pending' && (
            <Button type="button" variant="secondary" onClick={() => open('dismiss')} aria-expanded={action === 'dismiss'} aria-label={`Archivia le segnalazioni: ${name}`}>Archivia</Button>
          )}
          {item?.isHidden && !item.emptied && (
            <Button type="button" variant="secondary" onClick={() => open('show')} aria-expanded={action === 'show'} aria-label={`Mostra di nuovo: ${name}`}>Mostra di nuovo</Button>
          )}
          {anonymous && !item.emptied && (
            <Button type="button" variant="quiet" onClick={() => open('empty')} aria-expanded={action === 'empty'} aria-label={`Svuota: ${name}`}>Svuota</Button>
          )}
          {item && <Link to={`${COMMUNITY_PATH}/${encodeURIComponent(threadId)}`} className={buttonClassName('link')}>Apri la discussione</Link>}
        </div>

        <ForumSpace value={action} onClose={() => setAction(null)} title={(value) => ACTION_TITLE[value]} className="mt-4">
          {(value) => (
            <ModerationDecision
              action={value}
              kind={kind}
              hidden={item?.isHidden ?? false}
              anonymous={anonymous}
              nameless={nameless}
              proposed={mostGiven(reported)}
              busy={busy}
              error={error}
              onConfirm={(decision) => void decide(decision)}
              onCancel={() => setAction(null)}
            />
          )}
        </ForumSpace>
      </article>
    </li>
  );
}

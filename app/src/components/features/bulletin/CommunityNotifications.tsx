import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';
import { Check } from 'lucide-react';
import { FOCUS_RING } from '../../../constants/interactions';
import { COMMUNITY_NOTIFICATIONS_CHANGED_EVENT } from '../../../hooks/useForumNotifications';
import { cn } from '../../../lib/utils';
import { isOnlineSection } from '../../../services/api';
import { notificationService, type CommunityNotification } from '../../../services/notificationService';
import { Button } from '../../ui/Button';
import { COMMUNITY_PATH } from './CommunityThreadView';
import { reasonLabel } from './reportReasons';

/** What happened, as the author reads it: never who did it. */
function sentence({ kind, commentId, category, appeal }: CommunityNotification): string {
  const mine = commentId ? 'Un tuo contributo' : 'La tua discussione';
  if (kind === 'reply') return 'Nuova risposta alla tua discussione';
  if (kind === 'comment') return 'Nuovo commento alla tua risposta';
  if (kind === 'accepted') return 'La tua risposta è stata accettata';
  if (kind === 'hidden') {
    const label = reasonLabel(category);
    return `${mine} è ${commentId ? 'stato nascosto' : 'stata nascosta'} dalla moderazione${label ? ` (${label.toLowerCase()})` : ''}`;
  }
  if (kind === 'validated') return `${mine} è ${commentId ? 'stato validato' : 'stata validata'}`;
  if (appeal) return appeal.status === 'upheld' ? 'Il tuo ricorso è stato accolto' : 'Il tuo ricorso è stato respinto';
  return 'Il tuo ricorso è stato deciso';
}

/** The discussion it is about: its title, else what it hangs on. */
const about = ({ thread }: CommunityNotification) => thread.title || thread.decisionLabel || thread.articleLabel || `art. ${thread.articleId}`;

/**
 * The Community's notifications, over the list of discussions, as the saved norms' stand on the Scrivania
 * (`NormaChangesSection`): the unread ones, each a link to its discussion that marks it read, and «Segna come lette». The
 * read ones behind a link: a discussion hidden by moderation is in no list, and its author finds it there.
 */
export function CommunityNotifications() {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [all, setAll] = useState(false);
  const [rows, setRows] = useState<CommunityNotification[]>([]);
  const [page, setPage] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // The desktop app: the Community's page says it lives online, nothing more here.
  const [absent, setAbsent] = useState(false);
  const asked = useRef(0);

  const load = useCallback(async (everything: boolean, next: number) => {
    const turn = ++asked.current;
    setLoading(true);
    setError(null);
    try {
      const answer = await notificationService.getCommunityNotifications({ ...(everything ? {} : { unread: true }), page: next });
      if (turn !== asked.current) return;
      setRows((prev) => (next === 1 ? answer.data : [...prev, ...answer.data.filter((one) => !prev.some((held) => held.id === one.id))]));
      setPage(answer.pagination);
    } catch (failure) {
      if (turn !== asked.current) return;
      if (isOnlineSection(failure)) setAbsent(true);
      else setError('Impossibile caricare le notifiche della Community.');
    } finally {
      if (turn === asked.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const reads = asked;
    void load(false, 1);
    return () => { reads.current += 1; };
  }, [load]);

  const unread = rows.some((row) => !row.readAt);
  const toggle = () => {
    const next = !all;
    setAll(next);
    void load(next, 1);
  };
  const markAll = async () => {
    try {
      await notificationService.markCommunityRead({ all: true });
      window.dispatchEvent(new Event(COMMUNITY_NOTIFICATIONS_CHANGED_EVENT));
      await load(all, 1);
      // «Segna come lette» is gone: the focus on the part's title, where it is still drawn.
      heading.current?.focus({ preventScroll: true });
    } catch {
      setError('Impossibile segnare le notifiche come lette. Riprova.');
    }
  };
  // The discussion opens whatever comes of this: one that stays unread is only shown again.
  const open = (row: CommunityNotification) => {
    if (row.readAt) return;
    void notificationService.markCommunityRead({ ids: [row.id] })
      .then(() => window.dispatchEvent(new Event(COMMUNITY_NOTIFICATIONS_CHANGED_EVENT)), () => {});
  };

  if (absent || (loading && rows.length === 0 && !all)) return null;
  const nothing = rows.length === 0;
  return (
    <section aria-labelledby={headingId} className="mb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id={headingId} ref={heading} tabIndex={-1} className={cn('text-base font-semibold text-slate-900 focus:outline-none dark:text-slate-50', nothing && !all && !error && 'sr-only')}>Notifiche</h2>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {unread && <Button type="button" variant="quiet" onClick={() => void markAll()} icon={<Check size={14} aria-hidden />} className="gap-1.5 px-2">Segna come lette</Button>}
          <Button type="button" size="sm" variant="link" onClick={toggle} aria-expanded={all}>{all ? 'Solo le notifiche da leggere' : 'Tutte le notifiche'}</Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {error} <Button type="button" variant="link" onClick={() => void load(all, 1)} className="font-semibold">Riprova</Button>
        </p>
      )}
      {all && nothing && !error && <p role="status" className="mt-2 text-sm text-slate-600 dark:text-slate-400">{loading ? 'Caricamento delle notifiche…' : 'Nessuna notifica ancora.'}</p>}
      {!nothing && (
        <ul className="mt-2 border-b border-slate-200 dark:border-slate-800">
          {rows.map((row) => (
            <li key={row.id} className="border-t border-slate-200 dark:border-slate-800">
              <Link to={`${COMMUNITY_PATH}/${encodeURIComponent(row.threadId)}`} onClick={() => open(row)} className={cn('block min-h-11 rounded-lg px-2 py-2.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-900', FOCUS_RING)}>
                <span className={cn('block text-sm text-slate-900 dark:text-slate-50', !row.readAt && 'font-semibold')}>
                  {!row.readAt && <span className="sr-only">Da leggere: </span>}{sentence(row)}
                </span>
                {row.appeal?.reason && <span className="block max-w-measure whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">Motivo: {row.appeal.reason}</span>}
                <span className="block text-[13px] text-slate-600 dark:text-slate-400">{about(row)} · {formatDistanceToNow(new Date(row.createdAt), { addSuffix: true, locale: it })}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!nothing && page.page < page.pages && !error && (
        <Button type="button" variant="secondary" onClick={() => void load(all, page.page + 1)} disabled={loading} className="mt-3 w-full">Altre notifiche</Button>
      )}
    </section>
  );
}

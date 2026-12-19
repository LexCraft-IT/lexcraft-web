import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MODERATION_PAGE } from '../../../features/sections/pageNames';
import { FORUM_REPORTS_CHANGED_EVENT } from '../../../hooks/useForumNotifications';
import { useAuth } from '../../../hooks/useAuth';
import { useOwnForumProfile } from '../../../hooks/useOwnForumProfile';
import { ONLINE_SECTION_NOTES, isOnlineSection } from '../../../services/api';
import { forumModerationService } from '../../../services/forumModerationService';
import type { ReportQueueStatus, ReportedContribution } from '../../../types/moderation';
import { cn } from '../../../lib/utils';
import { PageFrame } from '../../layout/PageFrame';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { OnlineSectionNote } from '../../ui/OnlineSectionNote';
import { SegmentedTabPanel, SegmentedTabs } from '../../ui/SegmentedTabs';
import { AppealsQueue } from './AppealsQueue';
import { CardReportsQueue } from './CardReportsQueue';
import { ProfileGate } from './ProfileGate';
import { ProfileReportsQueue } from './ProfileReportsQueue';
import { ReportedItem } from './ReportedItem';

const MODERATION_PATH = '/forum/moderazione';
const PANEL_ID = 'moderation-reports';
/** The reports by their state, then the appeals (the owners' alone). */
type View = ReportQueueStatus | 'appeals';
const REPORTS: ReadonlyArray<View> = ['pending', 'resolved', 'dismissed'];
const ALL: ReadonlyArray<View> = [...REPORTS, 'appeals'];
const TAB: Record<View, string> = { pending: 'Da decidere', resolved: 'Accolte', dismissed: 'Archiviate', appeals: 'Ricorsi' };
const EMPTY: Record<ReportQueueStatus, string> = {
  pending: 'Nessuna segnalazione da decidere.',
  resolved: 'Nessuna segnalazione accolta.',
  dismissed: 'Nessuna segnalazione archiviata.',
};

const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;
const keyOf = (reported: ReportedContribution) => `${reported.kind}:${reported.itemId}`;

type Trouble = 'failed' | 'forbidden' | 'online';

/**
 * «Moderazione» (`/forum/moderazione`): the reports on the Community's discussions, replies and comments, one entry per
 * contribution, and the moderator's decision on each. Who may moderate is the server's answer alone: anyone else who
 * opens the address reads that the page is the moderators'.
 */
export function ForumModerationPage({ area = 'contributions' }: { area?: 'contributions' | 'profiles' | 'cards' }) {
  if (area === 'cards') return <CardsArea />;
  return area === 'profiles' ? <ProfilesArea /> : <ContributionsArea />;
}

/** «Schede di Learn» (`/forum/moderazione/schede`): the community's cards that were reported, the moderators' as the rest. */
function CardsArea() {
  return (
    <PageFrame
      title={MODERATION_PAGE}
      kicker="forum"
      line="Le segnalazioni sulle schede di Learn"
      action={<Link to={MODERATION_PATH} className={buttonClassName('secondary')}>Discussioni e commenti</Link>}
    >
      <CardReportsQueue />
    </PageFrame>
  );
}

/** «Segnalazioni sui profili» (`/forum/moderazione/profili`), while the profiles are on. */
function ProfilesArea() {
  const state = useOwnForumProfile();
  return (
    <PageFrame
      title={MODERATION_PAGE}
      kicker="forum"
      line="Le segnalazioni sui profili"
      action={<Link to={MODERATION_PATH} className={buttonClassName('secondary')}>Discussioni e commenti</Link>}
    >
      <ProfileGate state={state}><ProfileReportsQueue /></ProfileGate>
    </PageFrame>
  );
}

function ContributionsArea() {
  const { isAdmin } = useAuth();
  // The reports on profiles are an administrator's, while the profiles are on.
  const { on: profilesOn } = useOwnForumProfile();
  const [view, setView] = useState<View>('pending');
  const status: ReportQueueStatus = view === 'appeals' ? 'pending' : view;
  // The appeals waiting, counted on their tab: read once with the page, then by the queue itself.
  const [appeals, setAppeals] = useState(0);
  const [items, setItems] = useState<ReportedContribution[]>([]);
  const [page, setPage] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Only the last read asked for is drawn: a slow answer of the tab left behind is dropped.
  const asked = useRef(0);

  const load = useCallback(async (of: ReportQueueStatus, next: number) => {
    const turn = ++asked.current;
    setLoading(true);
    setTrouble(null);
    try {
      const answer = await forumModerationService.reports({ status: of, page: next });
      if (turn !== asked.current) return;
      setItems((prev) => (next === 1 ? answer.data : [...prev, ...answer.data.filter((one) => !prev.some((held) => keyOf(held) === keyOf(one)))]));
      setPage(answer.pagination);
    } catch (error) {
      if (turn !== asked.current) return;
      setTrouble(isOnlineSection(error) ? 'online' : statusOf(error) === 403 ? 'forbidden' : 'failed');
    } finally {
      if (turn === asked.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const reads = asked;
    void load('pending', 1);
    return () => { reads.current += 1; };
  }, [load]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let live = true;
    // A count that did not come is no count: the tab is there all the same, and says what went wrong when opened.
    forumModerationService.appeals({ status: 'pending' }).then((answer) => { if (live) setAppeals(answer.pagination.total); }, () => {});
    return () => { live = false; };
  }, [isAdmin]);

  const choose = (next: View) => {
    if (next === view) return;
    setView(next);
    setItems([]);
    setSaid(null);
    if (next === 'appeals') return;
    void load(next, 1);
  };

  const onDecided = (what: string) => {
    setSaid(what);
    window.dispatchEvent(new Event(FORUM_REPORTS_CHANGED_EVENT));
    // The entry decided on leaves the list with its buttons: the focus on the list's title, not lost with them.
    heading.current?.focus({ preventScroll: true });
    void load(status, 1);
  };

  if (trouble === 'online' || trouble === 'forbidden') {
    return (
      <PageFrame title={MODERATION_PAGE} kicker="forum">
        {trouble === 'online'
          ? <OnlineSectionNote text={ONLINE_SECTION_NOTES.moderation} />
          : <p className="text-sm text-slate-700 dark:text-slate-300">Questa pagina è riservata ai moderatori del Forum.</p>}
      </PageFrame>
    );
  }

  const order = isAdmin ? ALL : REPORTS;
  return (
    <PageFrame
      title={MODERATION_PAGE}
      kicker="forum"
      line="Le segnalazioni su discussioni, risposte e commenti"
      action={(
        <div className="flex flex-wrap gap-2">
          <Link to={`${MODERATION_PATH}/schede`} className={buttonClassName('secondary')}>Schede di Learn</Link>
          {isAdmin && profilesOn && <Link to={`${MODERATION_PATH}/profili`} className={buttonClassName('secondary')}>Segnalazioni sui profili</Link>}
        </div>
      )}
    >
      <SegmentedTabs
        label="Moderazione"
        panelId={PANEL_ID}
        value={view}
        onChange={choose}
        size="sm"
        className="w-full sm:w-fit"
        // Four tabs in 288 px, a 320 px phone's row: little air at their sides there, and the count off the word.
        tabClassName={cn('flex-1 whitespace-nowrap sm:flex-none sm:px-4', isAdmin ? 'px-1' : 'px-2')}
        tabs={order.map((id) => ({
          id,
          label: TAB[id],
          extra: id === 'appeals' && appeals > 0 ? (
            <span className="absolute -right-1 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-600 px-1 text-xs text-white">
              {appeals}<span className="sr-only"> in attesa</span>
            </span>
          ) : undefined,
        }))}
      />
      <SegmentedTabPanel panelId={PANEL_ID} order={order} value={view}>
        {view === 'appeals' ? <AppealsQueue onCount={setAppeals} /> : (
        <section aria-labelledby="moderation-heading" aria-busy={loading}>
          <h2 id="moderation-heading" ref={heading} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none dark:text-slate-50">
            {TAB[status]}
            {!trouble && items.length > 0 && <span className="ml-2 font-normal tabular-nums text-slate-600 dark:text-slate-400">{page.total}</span>}
          </h2>
          <p role="status" className="mt-1 text-sm text-slate-700 dark:text-slate-300">
            {loading && items.length === 0 ? 'Caricamento delle segnalazioni…' : said}
          </p>
          {trouble === 'failed' && (
            <div role="alert" className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
              Impossibile caricare le segnalazioni.{' '}
              <Button type="button" variant="link" onClick={() => void load(status, 1)} className="font-semibold">Riprova</Button>
            </div>
          )}
          {!loading && !trouble && items.length === 0 && (
            <p className="py-12 text-center font-serif text-[22px] text-slate-900 dark:text-slate-50">{EMPTY[status]}</p>
          )}
          {items.length > 0 && (
            <ul aria-labelledby="moderation-heading" className="mt-3 border-t border-slate-200 dark:border-slate-800">
              {items.map((reported) => (
                <ReportedItem key={keyOf(reported)} reported={reported} status={status} isAdmin={isAdmin} onDecided={onDecided} />
              ))}
            </ul>
          )}
          {items.length > 0 && !trouble && page.page < page.pages && (
            <Button type="button" variant="secondary" onClick={() => void load(status, page.page + 1)} disabled={loading} className="mt-4 w-full">
              Altre segnalazioni
            </Button>
          )}
        </section>
        )}
      </SegmentedTabPanel>
    </PageFrame>
  );
}

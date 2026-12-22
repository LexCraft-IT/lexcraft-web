import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { COMMUNITY_PAGE } from '../../../features/sections/pageNames';
import { PageFrame } from '../../layout/PageFrame';
import { articleDiscussionService } from '../../../services/articleDiscussionService';
import type { CommunityFeedItem, CommunityThread } from '../../../types/community';
import type { Materia } from '../../../types/studia';
import { MATERIA_LABEL } from '../studia/studiaLabels';
import { SubjectOptions } from '../studia/SubjectOptions';
import { Select } from '../../ui/Select';
import { CORE_SUBJECTS } from '../../../constants/subjects';
import { count, rowTitle, sourceLabel } from './feedLabels';
import { AcceptedMark, AuthorName, COMMUNITY_PATH, CommunityThreadView } from './CommunityThreadView';
import { useOwnForumProfile } from '../../../hooks/useOwnForumProfile';
import { buttonClassName } from '../../ui/buttonStyles';
import { ForumIdentityContext } from './forumIdentity';
import { OWN_PROFILE_PATH } from './forumProfileLabels';
import { CommunityNotifications } from './CommunityNotifications';
import { subjectHue } from '../studia/progress/tokens';
import { FOCUS_RING } from '../../../constants/interactions';
import { cn } from '../../../lib/utils';
import { ViewSlide } from '../../layout/ViewSlide';
import { Button } from '../../ui/Button';
import { OnlineSectionNote } from '../../ui/OnlineSectionNote';
import { SegmentedTabLinks } from '../../ui/SegmentedTabs';
import { ForumPassagesView } from './ForumPassagesView';
import { ONLINE_SECTION_NOTES, isOnlineSection } from '../../../services/api';

/** The Community's «Passaggi delle sentenze» (T212). */
const COMMUNITY_PASSAGES_PATH = '/forum/community/passaggi';

/** The Community's two views: the list, then a discussion opened from it. */
const COMMUNITY_VIEWS = ['list', 'thread'] as const;

/**
 * The Forum's «Community» (`/forum/community`, one discussion at `/forum/community/:threadId`): the feed of every
 * discussion on a norm or a decision (`GET /article-discussions/feed`, by last activity), filtered by subject on the
 * server, and the discussion opened beside it from `lg` (two panes), the whole page on a phone. In the sections' frame
 * (`PageFrame`, W2).
 */
export function ForumCommunityPage({ view = 'discussions' }: { view?: 'discussions' | 'passages' } = {}) {
  const { threadId } = useParams<{ threadId: string }>();
  const passagesView = view === 'passages' && !threadId;
  // Whether the profiles are on (`forum_identity`) and what one may do: off, or unknown, the page is as without them.
  const { own, on } = useOwnForumProfile();
  const [materia, setMateria] = useState<Materia | ''>('');
  const [items, setItems] = useState<CommunityFeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // The desktop app (local mode): the feed lives online only. Said once, quietly, and asked for no more.
  const [onlineOnly, setOnlineOnly] = useState(false);
  const feedOnlineOnly = useRef(false);

  const load = useCallback(async (next: number) => {
    if (feedOnlineOnly.current) return;
    setLoading(true);
    setFailed(false);
    try {
      const answer = await articleDiscussionService.feed({ page: next, ...(materia ? { materia } : {}) });
      setItems(prev => (next === 1 ? answer.data : [...prev, ...answer.data.filter(item => !prev.some(p => p.id === item.id))]));
      setPage(answer.pagination.page);
      setPages(answer.pagination.pages);
    } catch (error) {
      if (isOnlineSection(error)) {
        feedOnlineOnly.current = true;
        setOnlineOnly(true);
      } else setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [materia]);

  // The discussions' feed only where it is shown: «Passaggi delle sentenze» reads its own.
  useEffect(() => { if (!passagesView) void load(1); }, [load, passagesView]);

  // The open discussion, read again, brings its row up to date.
  const onChanged = useCallback((thread: CommunityThread) => {
    setItems(prev => prev.map(item => item.id === thread.id ? {
      ...item,
      voteCount: thread.voteCount,
      userVoted: thread.userVoted,
      replyCount: thread.replyCount,
      acceptedCommentId: thread.acceptedCommentId,
      // An edit or an emptying by its author (LC114): the row says what the discussion says now. The whole text as the
      // excerpt: the row clamps it to two lines.
      title: thread.title,
      deleted: thread.deleted,
      excerpt: thread.deleted ? '' : thread.body,
    } : item));
  }, []);

  const firstLoad = loading && items.length === 0;
  const navigate = useNavigate();
  // The author deleted the open discussion and nothing of it stays: its row goes, and the list comes back.
  const onDeleted = useCallback((id: string) => {
    setItems(prev => prev.filter(item => item.id !== id));
    navigate(COMMUNITY_PATH);
  }, [navigate]);
  const choose = (next: Materia | '') => {
    setMateria(next);
    // A community chosen while a discussion is open goes back to the list, narrowed.
    if (threadId) navigate(COMMUNITY_PATH);
  };

  // No feed to filter or list: the note alone. A discussion opened by its address still reads (the app reads them).
  if (onlineOnly && !threadId) {
    return (
      <PageFrame title={COMMUNITY_PAGE} kicker="forum" line="Le discussioni della comunità su norme e sentenze">
        <OnlineSectionNote text={ONLINE_SECTION_NOTES.community} />
      </PageFrame>
    );
  }

  return (
    <ForumIdentityContext.Provider value={on}>
    <PageFrame
      title={COMMUNITY_PAGE}
      kicker="forum"
      line="Le discussioni della comunità su norme e sentenze"
      action={on ? <Link to={OWN_PROFILE_PATH} className={buttonClassName('secondary')}>Il tuo profilo</Link> : undefined}
    >
      {on && own && !own.canWrite && (
        <p className="text-sm text-slate-700 dark:text-slate-300">
          {own.nameWithdrawn ? 'Il nome del tuo profilo è stato ritirato: per ora non puoi scrivere. ' : 'Per rispondere e commentare serve un profilo: il nome vero o uno pseudonimo, e la qualifica. '}
          <Link to={OWN_PROFILE_PATH} className={buttonClassName('link')}>{own.nameWithdrawn ? 'Leggi perché' : 'Completa il profilo'}</Link>
        </p>
      )}
      {/* LC24, after Reddit's (Luca, 15 November): the list of discussions in the middle, each with its «utile» on the
          left, and the communities by subject beside it from lg; a discussion opens on a page of its own (the path
          says «Community › …»). On a phone the communities are a row of words over the list. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-10">
        <div className="min-w-0">
          <Communities value={materia} onChange={choose} row />
          {/* T212: the discussions, or the decisions' passages the community shared; each view has its address. */}
          {!threadId && (
            <SegmentedTabLinks
              label="Viste della Community"
              size="sm"
              className="mb-4 w-full sm:w-fit"
              tabClassName="flex-1 whitespace-nowrap px-2 sm:flex-none sm:px-4"
              links={[
                { to: COMMUNITY_PATH, label: 'Discussioni', end: true },
                { to: COMMUNITY_PASSAGES_PATH, label: 'Passaggi delle sentenze', end: true },
              ]}
            />
          )}
          {/* LC114: a discussion opened slides in over the list's place, and the list back the other way (`ViewSlide`:
              12 px in 180 ms since LC132, the fade alone under reduced motion). */}
          <ViewSlide view={threadId ? 'thread' : 'list'} order={COMMUNITY_VIEWS} drill={COMMUNITY_VIEWS}>
          {threadId ? (
            <section aria-label="Discussione aperta" className="min-w-0">
              <CommunityThreadView key={threadId} threadId={threadId} onChanged={onChanged} onDeleted={onDeleted} />
            </section>
          ) : passagesView ? (
            <ForumPassagesView materia={materia} />
          ) : (
            <>
            <CommunityNotifications />
            <section aria-labelledby="community-feed-heading">
              <h2 id="community-feed-heading" className="sr-only">Discussioni</h2>
              {firstLoad && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Caricamento delle discussioni…</p>}
              {failed && (
                <div role="alert" className="mb-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  Impossibile caricare le discussioni.{' '}
                  <Button type="button" variant="link" onClick={() => void load(items.length ? page + 1 : 1)} className="font-semibold">Riprova</Button>
                </div>
              )}
              {!loading && !failed && items.length === 0 && (
                <div className="py-12 text-center">
                  <p className="font-serif text-[22px] text-slate-900 dark:text-slate-50">{materia ? 'Nessuna discussione in questa materia.' : 'Nessuna discussione ancora.'}</p>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Le discussioni nascono dalle glosse sugli articoli e sulle sentenze.</p>
                </div>
              )}
              {items.length > 0 && (
                <ul aria-labelledby="community-feed-heading" className="border-t border-slate-200 dark:border-slate-800">
                  {items.map(item => <FeedRow key={item.id} item={item} />)}
                </ul>
              )}
              {items.length > 0 && page < pages && !failed && (
                <Button type="button" variant="secondary" onClick={() => void load(page + 1)} disabled={loading} className="mt-4 w-full">
                  Altre discussioni
                </Button>
              )}
            </section>
            </>
          )}
          </ViewSlide>
        </div>
        <aside aria-label="Comunità" className="hidden lg:block">
          <div className="sticky top-8">
            <Communities value={materia} onChange={choose} />
            <p className="mt-6 border-t border-slate-200 pt-4 text-[13px] leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-400">
              Le discussioni nascono sotto un articolo o una sentenza, dal pannello delle glosse. «Utile» porta in alto le risposte che servono; la risposta accettata dall’autore sta in cima.
            </p>
          </div>
        </aside>
      </div>
    </PageFrame>
    </ForumIdentityContext.Provider>
  );
}

/** The communities, one per subject (Reddit's, on the Programme's taxonomy): a list beside the feed, a row of words on a phone. */
function Communities({ value, onChange, row = false }: { value: Materia | ''; onChange: (next: Materia | '') => void; row?: boolean }) {
  // The bar exam's five as entries, and the one chosen among the others beside them; every other subject in the select.
  const listed = value && !CORE_SUBJECTS.includes(value) ? [...CORE_SUBJECTS, value] : CORE_SUBJECTS;
  const all: Array<[Materia | '', string]> = [['', 'Tutte le materie'], ...listed.map((key) => [key, MATERIA_LABEL[key]] as [Materia, string])];
  return (
    <div role="group" aria-label="Materia" className={row ? '-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden' : 'grid gap-0.5'}>
      {!row && <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-600 dark:text-slate-400">Comunità</p>}
      {all.map(([key, label]) => {
        const on = value === key;
        return (
          // bare-button: a subject's chip (a pill in the row, a list entry beside the feed), pressed when chosen.
          <button
            key={key || 'tutte'}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(key)}
            className={cn(
              'flex shrink-0 items-center gap-2 whitespace-nowrap text-left text-sm transition-colors',
              row ? 'min-h-[44px] rounded-full border px-4' : 'h-9 rounded-md px-3',
              on
                ? cn('font-semibold text-slate-900 dark:text-slate-50', row ? 'border-slate-900 bg-ink-300/60 dark:border-slate-200 dark:bg-ink-700/60' : 'bg-ink-300/60 dark:bg-ink-700/60')
                : cn('font-medium text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800', row && 'border-slate-300 dark:border-slate-700'),
              FOCUS_RING,
            )}
          >
            {key && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: subjectHue(key) }} />}
            {label}
          </button>
        );
      })}
      <div className={row ? 'w-48 shrink-0' : 'mt-2 px-3'}>
        <Select aria-label="Altre materie" value="" onChange={(event) => onChange(event.target.value as Materia)}>
          <option value="" disabled>Altre materie…</option>
          <SubjectOptions />
        </Select>
      </div>
    </div>
  );
}

/** A discussion in the list, as Reddit's: its «utile» count on the left, then the subject, the author and the source, the title, the start of its text, the replies. */
function FeedRow({ item }: { item: CommunityFeedItem }) {
  return (
    <li className="border-b border-slate-200 dark:border-slate-800">
      <Link
        to={`${COMMUNITY_PATH}/${encodeURIComponent(item.id)}`}
        // The title first for a screen reader, then what the row says around it.
        aria-label={`${rowTitle(item)}: ${[item.materia && MATERIA_LABEL[item.materia], item.user.username && `di ${item.user.username}`, `su ${sourceLabel(item)}`, count(item.replyCount, 'risposta', 'risposte'), count(item.voteCount, 'voto utile', 'voti utili'), item.acceptedCommentId && 'risposta accettata'].filter(Boolean).join(', ')}`}
        // Rifinitura 2: a line of an index, as the rest of the site's: no tile, a flat tint under the pointer.
        className={cn('flex gap-4 py-3.5 pr-2 transition-colors duration-(--dur-press) hover:bg-ink-200/60 dark:hover:bg-ink-800/60', FOCUS_RING)}
      >
        <span aria-hidden className="flex w-[3.4rem] shrink-0 flex-col items-center pt-0.5 text-slate-600 dark:text-slate-400">
          <span className="font-serif text-[25px] leading-none text-slate-900 tabular-nums dark:text-slate-50">{item.voteCount}</span>
          <span className="mt-1 text-[11px]">{item.voteCount === 1 ? 'utile' : 'utili'}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-600 dark:text-slate-400">
            {item.materia && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: subjectHue(item.materia) }} />
                {MATERIA_LABEL[item.materia]}
              </span>
            )}
            {item.user.username && <AuthorName name={item.user.username} author={item.user} plain />}
            <span>su {sourceLabel(item)}</span>
          </span>
          <span className="mt-1 block font-serif text-xl/[25px] text-slate-900 dark:text-slate-50">{rowTitle(item)}</span>
          {!item.deleted && item.excerpt && <span className="mt-1 line-clamp-2 block text-sm text-slate-700 dark:text-slate-300">{item.excerpt}</span>}
          <span className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-slate-600 dark:text-slate-400">
            <span>{count(item.replyCount, 'risposta', 'risposte')}</span>
            <span className="sr-only">· {count(item.voteCount, 'voto utile', 'voti utili')}</span>
            {item.acceptedCommentId && <AcceptedMark />}
          </span>
        </span>
      </Link>
    </li>
  );
}

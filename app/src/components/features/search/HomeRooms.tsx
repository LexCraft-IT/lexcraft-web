/**
 * The web's house, its first two rooms (rifinitura 2, R7, G-814): the review of today (Learn) and the discussions
 * (the Forum), above «Letto di recente». The web is the community's and the study's (G-775): these are what it asks
 * of the reader each day; the search stays at a key, in the bar and with ⌘K. Each room reads its own source once, and
 * says plainly when there is nothing yet and how it fills; a room whose source fails says so in one line.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { studiaService } from '../../../services/studiaService';
import { articleDiscussionService } from '../../../services/articleDiscussionService';
import type { CommunityFeedItem } from '../../../types/community';
import type { Progressi } from '../../../types/studia';
import { buttonClassName } from '../../ui/buttonStyles';
import { MATERIA_LABEL } from '../studia/studiaLabels';
import { subjectHue } from '../studia/progress/tokens';
import { COMMUNITY_PATH } from '../bulletin/CommunityThreadView';
import { count, rowTitle, sourceLabel } from '../bulletin/feedLabels';

/** A room: the paper of a tile, a little more air, the title in EB Garamond. */
const ROOM = 'flex min-w-0 flex-col rounded-[18px] border border-ink-300 bg-card px-6 pb-5 pt-[22px] font-sans text-sm/[21px] text-ink-600 shadow-sm max-md:px-[18px] max-md:pb-4 max-md:pt-[18px] dark:border-ink-700 dark:text-ink-400';
const EYEBROW = 'font-sans text-[11px]/4 font-semibold uppercase tracking-[0.08em] text-ink-500 dark:text-ink-400';
const TITLE = 'mb-2 mt-1.5 text-balance font-serif text-[28px]/[1.14] font-medium tracking-[-0.01em] text-ink-900 max-md:text-2xl dark:text-ink-50';
const FOOT = 'mt-auto flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-4 text-[12.5px] text-ink-500 dark:text-ink-400';
const UNDERLINED = 'text-ink-900 underline decoration-ink-300 decoration-1 underline-offset-[3px] hover:decoration-current dark:text-ink-50 dark:decoration-ink-600';
const DAYS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

type Read<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed' };

function useRead<T>(read: () => Promise<T>): Read<T> {
  const [answer, setAnswer] = useState<Read<T>>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    read().then((value) => { if (live) setAnswer({ state: 'ready', value }); }, () => { if (live) setAnswer({ state: 'failed' }); });
    return () => { live = false; };
    // read once, as the room mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return answer;
}

/** The days of this week, Monday first, from the review's last days: done, today, or nothing. */
function weekOf(progress: Progressi): Array<{ day: string; today: boolean; done: boolean }> {
  const last = progress.serie.ultimiGiorni.slice(-7);
  const today = progress.oggi.giorno;
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return DAYS.map((letter, i) => {
    const at = new Date(monday);
    at.setUTCDate(monday.getUTCDate() + i);
    const iso = at.toISOString().slice(0, 10);
    return { day: letter, today: iso === today, done: last.some((d) => d.giorno === iso && d.stato === 'fatto') };
  });
}

function LearnRoom() {
  const read = useRead(() => studiaService.progress());
  const progress = read.state === 'ready' ? read.value : null;
  const due = progress?.oggi.dovute ?? 0;
  const fresh = progress?.oggi.nuove ?? 0;
  const cards = progress ? progress.stati.nuove + progress.stati.apprendimento + progress.stati.consolidate : 0;
  const title = read.state === 'failed' ? 'Il ripasso non si legge ora'
    : !progress ? 'Il ripasso di oggi…'
    : due > 0 ? (due === 1 ? '1 scheda da ripassare oggi' : `${due} schede da ripassare oggi`)
    : fresh > 0 ? (fresh === 1 ? '1 scheda nuova da imparare' : `${fresh} schede nuove da imparare`)
    : cards === 0 ? 'Non hai ancora schede da ripassare.'
    : 'Niente da ripassare oggi.';
  const line = read.state === 'failed' ? 'Riprova più tardi, o apri Learn.'
    : !progress ? ' '
    : due > 0 ? 'Pochi minuti: le schede tornano quando stanno per sfuggirti.'
    : fresh > 0 ? 'Niente da ripassare oggi: si parte dalle nuove.'
    : cards === 0 ? 'Scrivi la prima sotto un articolo, o accendi quelle della comunità: il ripasso parte da lì.'
    : 'Le prossime tornano nei giorni che vengono: le vedi in Learn.';
  const level = progress?.livello;
  return (
    <section aria-label="Learn: il ripasso di oggi" className={ROOM}>
      <p className={EYEBROW}>Learn · il ripasso di oggi</p>
      <h2 className={TITLE}>{title}</h2>
      <p className="text-pretty">{line}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to={due + fresh > 0 ? '/learn/ripasso' : '/learn'} className={buttonClassName('primary', 'lg')}>
          {due > 0 ? 'Ripassa ora' : fresh > 0 ? 'Inizia' : 'Vai a Learn'}
        </Link>
        <Link to="/learn/schede" className={UNDERLINED}>Le mie schede</Link>
      </div>
      {progress && (
        <div className={FOOT}>
          <span className="inline-flex gap-[5px]" aria-label={`La settimana: ${progress.serie.attuale === 1 ? '1 giorno' : `${progress.serie.attuale} giorni`} di ripasso di fila`}>
            {weekOf(progress).map((d, i) => (
              <i
                key={i}
                aria-hidden
                className={cn(
                  'grid size-5 place-items-center rounded-full border text-[11px] font-semibold not-italic',
                  d.done ? 'border-ink-900 bg-ink-900 text-ink-50 dark:border-ink-50 dark:bg-ink-50 dark:text-ink-900' : 'border-ink-300 text-ink-500 dark:border-ink-700 dark:text-ink-400',
                  d.today && !d.done && 'border-ink-900 text-ink-900 outline outline-1 outline-offset-2 outline-ink-900 dark:border-ink-50 dark:text-ink-50 dark:outline-ink-50',
                )}
              >
                {d.day}
              </i>
            ))}
          </span>
          {level && (
            <span className="inline-flex items-center gap-2">
              Livello {level.livello}
              <span aria-hidden className="inline-block h-1 w-24 overflow-hidden rounded-sm bg-ink-200 dark:bg-ink-800">
                <span className="block h-full min-w-[3px] rounded-sm bg-ink-900 dark:bg-ink-50" style={{ width: `${Math.round((level.nelLivello / Math.max(1, level.perIlProssimo)) * 100)}%` }} />
              </span>
            </span>
          )}
          {level && <span className="ml-auto tabular-nums">Ancora {Math.max(0, level.perIlProssimo - level.nelLivello)} XP</span>}
        </div>
      )}
    </section>
  );
}

function DiscussionRow({ item }: { item: CommunityFeedItem }) {
  const materia = item.materia ? MATERIA_LABEL[item.materia] : null;
  return (
    <Link
      to={`${COMMUNITY_PATH}/${encodeURIComponent(item.id)}`}
      className="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-t border-ink-200 py-2.5 first-of-type:border-ink-300 dark:border-ink-800 dark:first-of-type:border-ink-700"
    >
      <b className="col-start-1 line-clamp-1 font-serif text-lg/[23px] font-normal text-ink-900 group-hover:underline group-hover:decoration-ink-300 group-hover:underline-offset-[3px] dark:text-ink-50">{rowTitle(item)}</b>
      <small className="col-start-1 text-[12.5px]/[18px] text-ink-500 dark:text-ink-400">
        {item.materia && <i aria-hidden className="mr-1.5 inline-block size-[7px] rounded-full" style={{ backgroundColor: subjectHue(item.materia) }} />}
        {[materia, `su ${sourceLabel(item)}`].filter(Boolean).join(' · ')}
      </small>
      <span className="col-start-2 row-span-2 row-start-1 self-center whitespace-nowrap text-[12.5px] tabular-nums text-ink-600 dark:text-ink-400">
        {count(item.replyCount, 'risposta', 'risposte')}
      </span>
    </Link>
  );
}

function ForumRoom() {
  const read = useRead(() => articleDiscussionService.feed({ page: 1 }));
  const feed = read.state === 'ready' ? read.value : null;
  const total = feed?.pagination.total ?? 0;
  const title = read.state === 'failed' ? 'Le discussioni non si leggono ora'
    : !feed ? 'Le discussioni…'
    : total === 0 ? 'Ancora nessuna discussione'
    : total === 1 ? '1 discussione su norme e sentenze' : `${total} discussioni su norme e sentenze`;
  return (
    <section aria-label="Forum: le discussioni" className={ROOM}>
      <p className={EYEBROW}>Forum · le discussioni</p>
      <h2 className={TITLE}>{title}</h2>
      {feed && total === 0 && <p className="text-pretty">Nascono sotto un articolo o una sentenza, dal pannello delle glosse.</p>}
      {feed && feed.data.length > 0 && <div className="mt-1">{feed.data.slice(0, 3).map((item) => <DiscussionRow key={item.id} item={item} />)}</div>}
      <div className={FOOT}>
        <Link to={COMMUNITY_PATH} className={UNDERLINED}>Tutte le discussioni</Link>
        <Link to="/forum" className={UNDERLINED}>Dossier pubblici</Link>
        {total > 0 && <span className="ml-auto max-sm:hidden">Nascono sotto un articolo, dalle glosse</span>}
      </div>
    </section>
  );
}

/** The two rooms, side by side from 900 px; each only where its function is on this surface. */
export function HomeRooms({ learn, forum }: { learn: boolean; forum: boolean }) {
  if (!learn && !forum) return null;
  return (
    <div className={cn('mt-7 grid gap-5 max-[900px]:mt-5 max-[900px]:gap-3.5', learn && forum && 'min-[900px]:grid-cols-2')}>
      {learn && <LearnRoom />}
      {forum && <ForumRoom />}
    </div>
  );
}

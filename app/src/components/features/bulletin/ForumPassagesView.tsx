import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { articleDiscussionService } from '../../../services/articleDiscussionService';
import { isOnlineSection } from '../../../services/api';
import type { CommunityFeedItem } from '../../../types/community';
import type { PassageLabel } from '../../../types';
import type { Materia } from '../../../types/studia';
import { PASSAGE_LABELS, PASSAGE_LABEL_NAME } from '../../../utils/passageLabels';
import { FILTER_CHIP_ROW, FilterChip } from '../../ui/FilterChip';
import { Select } from '../../ui/Select';
import { Button } from '../../ui/Button';
import { FOCUS_RING } from '../../../constants/interactions';
import { cn } from '../../../lib/utils';
import { PassageLabelPill } from '../search/PassageLabelPill';
import { AuthorName } from './CommunityThreadView';
import { count, passagePath } from './feedLabels';
import { MATERIA_LABEL } from '../studia/studiaLabels';

/** The courts a passage may come from, as a decision's key begins (the server's `court` filter). */
const COURTS: ReadonlyArray<[string, string]> = [
  ['cassazione:civile', 'Cassazione civile'],
  ['cassazione:penale', 'Cassazione penale'],
  ['corte_costituzionale', 'Corte costituzionale'],
  ['corte_giustizia_ue', 'Corte di giustizia UE'],
  ['tribunale_ue', 'Tribunale UE'],
  ['corte_edu', 'Corte EDU'],
  ['consiglio_di_stato', 'Consiglio di Stato'],
  ['cgars', 'CGARS'],
  ['tar', 'TAR'],
];

type Sort = 'popular' | 'recent';

/**
 * The Forum's «Passaggi delle sentenze» (T212, core spec 2026-12-21-decision-passages-design §3.5): the decisions'
 * passages the community shared, a view on the glosse (`GET /article-discussions/feed?passages=true`), never a store
 * of its own. Filtered by label, court and subject (the page's), the most voted or the latest first; each row opens the
 * decision on its passage. A quotation the server withholds (not found in the decision's current text in the last
 * seven days, D7) reads «Passaggio in verifica»: the server's rule, the same as the reader's panel's.
 */
export function ForumPassagesView({ materia }: { materia: Materia | '' }) {
  const [label, setLabel] = useState<PassageLabel | ''>('');
  const [court, setCourt] = useState('');
  const [sort, setSort] = useState<Sort>('popular');
  const [items, setItems] = useState<CommunityFeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [onlineOnly, setOnlineOnly] = useState(false);
  // Every read is numbered: an answer to a read that a newer one replaced (a filter changed meanwhile) is dropped.
  const latest = useRef(0);

  const load = useCallback(async (next: number) => {
    const asked = ++latest.current;
    setLoading(true);
    setFailed(false);
    try {
      const answer = await articleDiscussionService.feed({
        page: next, passages: true, sort,
        ...(label ? { label } : {}), ...(court ? { court } : {}), ...(materia ? { materia } : {}),
      });
      if (asked !== latest.current) return;
      setItems(prev => (next === 1 ? answer.data : [...prev, ...answer.data.filter(item => !prev.some(p => p.id === item.id))]));
      setPage(answer.pagination.page);
      setPages(answer.pagination.pages);
    } catch (error) {
      if (asked !== latest.current) return;
      if (isOnlineSection(error)) setOnlineOnly(true);
      else setFailed(true);
    } finally {
      if (asked === latest.current) setLoading(false);
    }
  }, [label, court, materia, sort]);

  useEffect(() => { void load(1); }, [load]);

  if (onlineOnly) return null;
  const narrowed = Boolean(label || court || materia);
  return (
    <section aria-labelledby="community-passages-heading">
      <h2 id="community-passages-heading" className="sr-only">Passaggi delle sentenze</h2>
      <div className="mb-4 grid gap-3">
        <div role="group" aria-label="Etichetta" className={FILTER_CHIP_ROW}>
          <FilterChip pressed={label === ''} onClick={() => setLabel('')}>Tutti</FilterChip>
          {PASSAGE_LABELS.map(key => (
            <FilterChip key={key} pressed={label === key} onClick={() => setLabel(key)}>{PASSAGE_LABEL_NAME[key]}</FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-56 max-w-full">
            <Select aria-label="Corte" value={court} onChange={event => setCourt(event.target.value)}>
              <option value="">Tutte le corti</option>
              {COURTS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </Select>
          </div>
          <div role="group" aria-label="Ordine" className="flex items-center">
            {([['popular', 'Più votati'], ['recent', 'Più recenti']] as const).map(([value, name]) => (
              <Button
                key={value}
                type="button"
                variant="quiet"
                aria-pressed={sort === value}
                onClick={() => setSort(value)}
                className="px-1.5 text-slate-500 aria-pressed:text-slate-900 aria-pressed:underline aria-pressed:decoration-1 aria-pressed:underline-offset-4 dark:text-slate-400 dark:aria-pressed:text-white"
              >
                {name}
              </Button>
            ))}
          </div>
        </div>
      </div>
      {loading && items.length === 0 && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Caricamento dei passaggi…</p>}
      {failed && (
        <div role="alert" className="mb-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
          Impossibile caricare i passaggi.{' '}
          <Button type="button" variant="link" onClick={() => void load(items.length ? page + 1 : 1)} className="font-semibold">Riprova</Button>
        </div>
      )}
      {!loading && !failed && items.length === 0 && (
        <div className="py-12 text-center">
          <p className="font-serif text-[22px] text-slate-900 dark:text-slate-50">{narrowed ? 'Nessun passaggio con questi filtri.' : 'Nessun passaggio condiviso ancora.'}</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Si condividono dal testo di una sentenza: seleziona le parole e scegli «Condividi il passaggio».</p>
        </div>
      )}
      {items.length > 0 && (
        <ul aria-labelledby="community-passages-heading" className="border-t border-slate-200 dark:border-slate-800">
          {items.map(item => <PassageRow key={item.id} item={item} />)}
        </ul>
      )}
      {items.length > 0 && page < pages && !failed && (
        <Button type="button" variant="secondary" onClick={() => void load(page + 1)} disabled={loading} className="mt-4 w-full">
          Altri passaggi
        </Button>
      )}
    </section>
  );
}

function PassageRow({ item }: { item: CommunityFeedItem }) {
  const to = passagePath(item);
  const withheld = !item.passage || item.passage.withheld || item.passage.quote === null;
  const quote = withheld ? null : item.passage!.quote;
  const source = item.decisionLabel ?? 'Sentenza';
  const body = (
    <>
      <span aria-hidden className="flex w-[3.4rem] shrink-0 flex-col items-center pt-0.5 text-slate-600 dark:text-slate-400">
        <span className="font-serif text-[25px] leading-none text-slate-900 tabular-nums dark:text-slate-50">{item.voteCount}</span>
        <span className="mt-1 text-[11px]">{item.voteCount === 1 ? 'utile' : 'utili'}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-600 dark:text-slate-400">
          {item.passageLabel && <PassageLabelPill label={item.passageLabel} />}
          <span className="font-semibold text-slate-800 dark:text-slate-200">{source}</span>
          {item.materia && <span>{MATERIA_LABEL[item.materia]}</span>}
          {item.user.username && <AuthorName name={item.user.username} author={item.user} plain />}
        </span>
        {quote !== null ? (
          <span className="mt-1 line-clamp-3 block border-l-2 border-ink-300 pl-3 font-serif text-[17px]/[24px] text-slate-900 dark:border-ink-700 dark:text-slate-50">«{quote}»</span>
        ) : (
          <span className="mt-1 block text-sm italic text-slate-600 dark:text-slate-400">Passaggio in verifica: le parole compaiono quando sono state ritrovate nel testo della sentenza.</span>
        )}
        {!item.deleted && item.excerpt && <span className="mt-1 line-clamp-2 block text-sm text-slate-700 dark:text-slate-300">{item.excerpt}</span>}
        <span className="mt-2 block text-[13px] text-slate-600 dark:text-slate-400">{count(item.replyCount, 'risposta', 'risposte')}</span>
      </span>
    </>
  );
  // The row's whole content for a screen reader, as the discussions' rows say theirs (`FeedRow`).
  const name = [
    `${item.passageLabel ? `${PASSAGE_LABEL_NAME[item.passageLabel]}: ` : ''}${source}`,
    quote !== null ? `«${quote}»` : 'passaggio in verifica',
    !item.deleted && item.excerpt ? item.excerpt : null,
    item.materia ? MATERIA_LABEL[item.materia] : null,
    item.user.username ? `di ${item.user.username}` : null,
    count(item.replyCount, 'risposta', 'risposte'),
    count(item.voteCount, 'voto utile', 'voti utili'),
  ].filter(Boolean).join(', ');
  const row = cn('flex gap-4 py-3.5 pr-2 transition-colors duration-(--dur-press) hover:bg-ink-200/60 dark:hover:bg-ink-800/60', FOCUS_RING);
  return (
    <li className="border-b border-slate-200 dark:border-slate-800">
      {to ? <Link to={to} aria-label={`Apri ${name}`} className={row}>{body}</Link> : <div className={row}>{body}</div>}
    </li>
  );
}

/**
 * The topic search's two lists that are not a court's (collaudo T166, C5; inventory 17: «una sola ricerca per rassegne
 * e tema, con filtro e ordine per anno»): the authorities' measures (`/search_measures`, the Garante and CONSOB) and the
 * Massimario's reviews (`/search_rassegne`). They read the page's one set of filters (`CaseLawFiltersContext`), as the
 * courts' lists do: the years go to the source, the word filter narrows the rows loaded. Each tells the page its count
 * (`onTotal`) for the toggle beside its name. The words travel in a POST's body, never in an address or the console.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../ui/Button';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { searchMeasures } from '../../../services/measureService';
import { searchRassegne } from '../../../services/rassegneService';
import { measureUnreachableMessage } from '../../../utils/measureDisplay';
import { todayInRome } from '../../../utils/dateUtils';
import type { MeasureAuthority, MeasureSearchResult } from '../../../types/measures';
import type { ReadingBackEntry } from '../../../utils/readingBackStack';
import { MeasureResult } from '../measures/AuthoritiesPage';
import { measureDays } from './topicSourceDays';
import { RassegnaPassage } from '../rassegne/RassegnaPassage';
import { failureOf } from '../rassegne/useRassegne';
import type { RassegnaRisultato } from '../rassegne/types';
import { useCaseLawFilters, useReportCaseLawYears } from '../search/caseLaw/caseLawFiltersContext';
import { filterByText } from '../search/caseLaw/caseLawFilter';
import { archiveYears, type YearCount } from '../search/caseLaw/caseLawYears';
import { SourceFailureActions } from './SourceFailureActions';

const QUIET = 'text-sm text-slate-600 dark:text-slate-400';
const LINE = 'text-sm text-slate-700 dark:text-slate-200';
/** The authorities' route stops at the tenth page, as the decisions' does. */
const MAX_PAGE = 10;

const count = (n: number) => n.toLocaleString('it-IT', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);

/** The years the filter keeps, as a source takes them: 1900 to this year (Rome); `outside` when none can match. */
function useYears() {
  const filters = useCaseLawFilters();
  const { dal, al, outside } = archiveYears(filters.range, Number(todayInRome().slice(0, 4)));
  return { filters, dal, al, outside };
}

function Retry({ message, fonte, onRetry }: { message: string; fonte?: string; onRetry: () => void }) {
  return (
    <div role="alert" className={LINE}>
      <p>{message}</p>
      <SourceFailureActions fonte={fonte} onRetry={onRetry} />
    </div>
  );
}

/** What the word filter reads of a measure: its title, kind and extract. */
const measureText = (r: MeasureSearchResult) => [r.titolo, r.tipologia ?? '', r.estratto ?? ''].join(' ');

/**
 * An authority's own list for the topic's words, newest first. The site takes days, so a range of years is sent as its
 * first and last day; the list states no count per year. «Altri risultati» appends the next page, up to the tenth.
 */
export function MeasuresTopicList({ autorita, words, onTotal }: {
  autorita: MeasureAuthority;
  /** The words searched: the topic, or a mask's words to find (an authority's site has no words to exclude). */
  words: string;
  onTotal?: (total: number | null) => void;
}) {
  const years = useYears();
  const { filters } = years;
  const days = measureDays(autorita, years.dal, years.al, todayInRome());
  const outside = years.outside || days.outside;
  const dal = days.dal;
  const al = days.al;
  const [rows, setRows] = useState<MeasureSearchResult[]>([]);
  const [state, setState] = useState<{ pagina: number; totale?: number; more: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // who did not answer: an authority has its own search to open, a failure of ours has none
  const [silent, setSilent] = useState<string | undefined>();
  const [loading, setLoading] = useState(!outside && words.trim() !== '');
  const token = useRef(0);

  // The request only: what it sets, it sets when it answers. The state of «asked» is set by whoever asks (the render's
  // reset below, a button), never synchronously from the effect (react-hooks/set-state-in-effect).
  const fetchPage = useCallback((pagina: number) => {
    const mine = ++token.current;
    searchMeasures({
      autorita, q: words, pagina,
      ...(dal !== undefined ? { dal } : {}),
      ...(al !== undefined ? { al } : {}),
    })
      .then((answer) => {
        if (mine !== token.current) return;
        setLoading(false);
        if (answer.esito !== 'risultati') {
          setSilent(answer.esito === 'fonte_non_raggiungibile' ? answer.fonte : undefined);
          setProblem(answer.esito === 'fonte_non_raggiungibile'
            ? measureUnreachableMessage(answer.fonte, answer.riprova_alle)
            : 'La ricerca non è riuscita: riprova.');
          return;
        }
        setRows((was) => (pagina === 1 ? answer.risultati : [...was, ...answer.risultati]));
        const more = answer.totale !== undefined
          ? pagina * answer.per_pagina < answer.totale
          : answer.risultati.length === answer.per_pagina;
        setState({ pagina, totale: answer.totale, more: more && pagina < MAX_PAGE });
      })
      .catch((error: unknown) => {
        if (mine !== token.current) return;
        // a fixed line: the error may quote the words
        console.error('[tema] authority search: no answer', { error: error instanceof Error ? error.name : 'unknown' });
        setLoading(false);
        setSilent(undefined);
        setProblem(measureUnreachableMessage('rete'));
      });
  }, [autorita, words, dal, al]);
  const load = (pagina: number) => {
    setLoading(true);
    setProblem(null);
    fetchPage(pagina);
  };

  // another request starts again from nothing, derived during render
  const asked = `${autorita}|${words}|${dal ?? ''}|${al ?? ''}|${outside}`;
  const [shownFor, setShownFor] = useState(asked);
  if (shownFor !== asked) {
    setShownFor(asked);
    setRows([]);
    setState(null);
    setProblem(null);
    setLoading(!outside && words.trim() !== '');
  }
  useEffect(() => {
    if (!outside && words.trim()) fetchPage(1);
    const tokens = token;
    return () => { tokens.current++; };
  }, [fetchPage, outside, words]);

  // the toggle's count: the list's own, else what is loaded once the list is whole; none while asked or failed
  const total = outside ? 0 : loading || problem || !state ? null : state.totale ?? (state.more ? null : rows.length);
  useEffect(() => { onTotal?.(total); }, [onTotal, total]);

  const shown = useMemo(() => filterByText(rows, measureText, filters.text), [rows, filters.text]);

  if (outside) return <p className={LINE}>Nessun provvedimento negli anni scelti.</p>;
  return (
    <div className="space-y-2">
      {filters.order === 'asc' && rows.length > 1 && (
        <p className={QUIET}>Il sito dell’autorità elenca dal più recente.</p>
      )}
      {state && (
        <p className={LINE}>
          {rows.length === 0
            ? 'Nessun provvedimento con queste parole.'
            : state.totale !== undefined ? `${count(state.totale)} ${state.totale === 1 ? 'provvedimento' : 'provvedimenti'}` : `${count(rows.length)} provvedimenti caricati`}
        </p>
      )}
      {filters.text.trim() && rows.length > 0 && (
        <p className={QUIET}>{shown.length === 0 ? `Nessuno dei ${rows.length} caricati corrisponde al filtro.` : `${shown.length} di ${rows.length} caricati`}</p>
      )}
      {shown.length > 0 && <ul>{shown.map((r, i) => <MeasureResult key={r.docweb ?? r.pagina ?? i} autorita={autorita} result={r} />)}</ul>}
      {loading && <p role="status" className={QUIET}>Ricerca in corso…</p>}
      {problem && <Retry message={problem} fonte={silent} onRetry={() => load(state ? state.pagina + 1 : 1)} />}
      {!loading && !problem && state?.more && (
        <Button variant="secondary" size="sm" className={TOUCH_TARGET_RESPONSIVE} onClick={() => load(state.pagina + 1)}>Altri risultati</Button>
      )}
    </div>
  );
}

const passageText = (p: RassegnaRisultato) => [p.testo, p.volume.titolo, p.autori.join(' ')].join(' ');

/**
 * The Massimario's reviews holding every word of the topic, in the years kept and in the order chosen (core #915): the
 * page's one year filter, its chips counting the reviews' years beside the courts'. «Altri passi» appends the next page.
 */
export function RassegneTopicList({ words, wordsProblem, besideId, backEntry, onTotal }: {
  /** The words, as the reviews take them (`searchWords`): each must be there. */
  words: string;
  /** Why there are no words to send, when there are none. */
  wordsProblem?: string;
  besideId?: string;
  backEntry?: ReadingBackEntry;
  onTotal?: (total: number | null) => void;
}) {
  const { filters, dal, al, outside } = useYears();
  const [rows, setRows] = useState<RassegnaRisultato[]>([]);
  const [page, setPage] = useState<{ total: number; volumi: number; next: string | null } | null>(null);
  const [years, setYears] = useState<YearCount[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(!outside && words !== '');
  const token = useRef(0);

  // The request only, as the authorities' list: the state of «asked» is set by whoever asks.
  const fetchPage = useCallback((cursor?: string) => {
    const mine = ++token.current;
    searchRassegne({ q: words, anno_dal: dal, anno_al: al, ordine: filters.order, cursor })
      .then((answer) => {
        if (mine !== token.current) return;
        setLoading(false);
        if (!Array.isArray(answer?.items)) {
          setYears([]);
          setFailed(true);
          return;
        }
        setRows((was) => (cursor ? [...was, ...answer.items] : answer.items));
        setPage({ total: answer.total, volumi: answer.volumi, next: answer.next_cursor });
        if (!cursor) setYears((answer.anni ?? []).map(({ anno, passi }) => ({ year: anno, n: passi })));
      })
      .catch((error: unknown) => {
        if (mine !== token.current) return;
        console.error('[tema] reviews search failed', { error: failureOf(error) });
        setLoading(false);
        setFailed(true);
      });
  }, [words, dal, al, filters.order]);
  const load = (cursor?: string) => {
    setLoading(true);
    setFailed(false);
    fetchPage(cursor);
  };

  // another request starts again from nothing, derived during render
  const asked = `${words}|${dal ?? ''}|${al ?? ''}|${filters.order}|${outside}`;
  const [shownFor, setShownFor] = useState(asked);
  if (shownFor !== asked) {
    setShownFor(asked);
    setRows([]);
    setPage(null);
    setYears([]);
    setFailed(false);
    setLoading(!outside && words !== '');
  }
  useEffect(() => {
    if (!outside && words) fetchPage();
    const tokens = token;
    return () => { tokens.current++; };
  }, [fetchPage, outside, words]);

  useReportCaseLawYears('tema-rassegne', years);
  const total = outside ? 0 : loading || failed || !page ? null : page.total;
  useEffect(() => { onTotal?.(total); }, [onTotal, total]);

  const shown = useMemo(() => filterByText(rows, passageText, filters.text), [rows, filters.text]);

  if (!words) return <p className={LINE}>{wordsProblem ?? 'Le rassegne cercano parole di almeno due lettere.'}</p>;
  if (outside) return <p className={LINE}>Nessun passo delle rassegne negli anni scelti.</p>;
  return (
    <div className="space-y-2">
      {page && (
        <p className={LINE}>
          {page.volumi === 0
            ? 'Le rassegne non sono ancora caricate su questa installazione.'
            : page.total === 0 ? 'Nessun passo delle rassegne con tutte queste parole.'
            : `${count(page.total)} ${page.total === 1 ? 'passo' : 'passi'} nelle rassegne del Massimario`}
        </p>
      )}
      {filters.text.trim() && rows.length > 0 && (
        <p className={QUIET}>{shown.length === 0 ? `Nessuno dei ${rows.length} passi caricati corrisponde al filtro.` : `${shown.length} di ${rows.length} passi caricati`}</p>
      )}
      {shown.length > 0 && (
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {shown.map((p) => <RassegnaPassage key={p.id} passo={p} besideId={besideId} backEntry={backEntry} />)}
        </ul>
      )}
      {loading && <p role="status" className={QUIET}>Ricerca in corso…</p>}
      {failed && <Retry message="Le rassegne non rispondono in questo momento." onRetry={() => load(page?.next ?? undefined)} />}
      {!loading && !failed && page?.next && (
        <Button variant="secondary" size="sm" className={TOUCH_TARGET_RESPONSIVE} onClick={() => load(page.next ?? undefined)}>Altri passi</Button>
      )}
    </div>
  );
}

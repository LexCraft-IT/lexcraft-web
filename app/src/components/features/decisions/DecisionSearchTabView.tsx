import { useCallback, useId, useMemo, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { cn } from '../../../lib/utils';
import { FOCUS_RING, TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import type { DecisionSearchQuery } from '../../../types/decisions';
import { MASK_MAX_CHARS, maskHasWords, maskLimitError, readExpertSyntax, writeExpertSyntax, type SearchMask } from '../../../utils/searchMask';
import { searchWords } from '../rassegne/rassegnaFilters';
import { CaseLawControls } from '../search/caseLaw/CaseLawControls';
import { CaseLawFiltersContext } from '../search/caseLaw/caseLawFiltersContext';
import { NO_FILTERS, type CaseLawFilters } from '../search/caseLaw/caseLawFilter';
import { mergeYearCounts, type YearCount } from '../search/caseLaw/caseLawYears';
import { DecisionResultList } from './DecisionResultList';
import { MeasuresTopicList, RassegneTopicList } from './TopicSourceLists';

type CourtId = 'cassazione' | 'corte_costituzionale' | 'giustizia_amministrativa' | 'corte_edu';
type SourceId = CourtId | 'garante_privacy' | 'consob' | 'rassegne';

/**
 * What a topic searches by words (design 2026-12-12-case-law-search §B; collaudo T166, C5: «mancano Corte UE, Corte EDU,
 * autorità»), each its own group (G-736), in this order: the courts, then the authorities (G-735: «come Autorità»), then
 * the Massimario's reviews (inventory 17: one search for the reviews and the topic). `short` is the toggle's name.
 */
const SOURCES: ReadonlyArray<{ id: SourceId; name: string; short: string; limits: string }> = [
  { id: 'cassazione', name: 'Cassazione', short: 'Cassazione', limits: 'archivio pubblico, ultimi cinque anni' },
  { id: 'corte_costituzionale', name: 'Corte costituzionale', short: 'Corte cost.', limits: 'dati aperti, dal 1956' },
  // core #899 (G-737): the portal's own search, the Consiglio di Stato, the C.G.A.R.S. and every TAR
  { id: 'giustizia_amministrativa', name: 'Giustizia amministrativa', short: 'Giust. amm.', limits: 'Consiglio di Stato e TAR, dal portale; non filtra per anni' },
  // core #910: HUDOC's own search, in the Court's two languages
  { id: 'corte_edu', name: 'Corte europea dei diritti dell’uomo', short: 'Corte EDU', limits: 'HUDOC, sentenze in inglese e francese: scrivi le parole in una di queste lingue' },
  { id: 'garante_privacy', name: 'Garante privacy', short: 'Garante', limits: 'provvedimenti dal sito del Garante' },
  { id: 'consob', name: 'CONSOB', short: 'CONSOB', limits: 'Bollettino della CONSOB' },
  { id: 'rassegne', name: 'Rassegne del Massimario', short: 'Rassegne', limits: 'passi con tutte le parole, per anno della rassegna' },
];
const ALL_ON = Object.fromEntries(SOURCES.map((source) => [source.id, true])) as Record<SourceId, boolean>;
const COURT_IDS: ReadonlySet<SourceId> = new Set(['cassazione', 'corte_costituzionale', 'giustizia_amministrativa', 'corte_edu']);

/**
 * A decision search in its window (or the phone's reader): a topic, optionally narrowed to an article, searched in
 * every court that offers a search by words, one group per court (the owners' walkthrough of 12 December 2026: «Solo
 * la Cassazione, ultimi cinque anni» was not enough; G-736 «Raggruppati per corte»). Each court can be switched off.
 * «Maschera» narrows the words as a legal database does (G-738): every word, a phrase, none of these words, in a form
 * or in the expert syntax (`+parola -parola "frase"`), read in the browser into the same three fields. «Solo il tema»
 * drops the article for this copy of the view (the window's query stays as it was opened). A decision opened from a
 * list sits beside this window; a results list is not an article, so there is no way back to give it.
 */
export function DecisionSearchTabView({ tabId, query, hostTitle }: {
  tabId: string;
  query: DecisionSearchQuery;
  /** The host's title bar (a window beside): when it says what the heading would, no heading under it. A window
   *  restored from an older workspace may carry another label («Ricerca per tema»): the heading then stays. */
  hostTitle?: string;
}) {
  const formId = useId();
  const [topicOnly, setTopicOnly] = useState(false);
  const [sources, setSources] = useState<Record<SourceId, boolean>>(ALL_ON);
  // the page's one set of filters (years, word, order), read by every group as the article's panel reads them
  const [filters, setFilters] = useState<CaseLawFilters>(NO_FILTERS);
  const [reported, setReported] = useState<Record<string, YearCount[]>>({});
  const reportYears = useCallback((source: string, years: YearCount[] | null) => {
    setReported((previous) => {
      if (years === null) {
        if (!(source in previous)) return previous;
        const rest = { ...previous };
        delete rest[source];
        return rest;
      }
      return previous[source] === years ? previous : { ...previous, [source]: years };
    });
  }, []);
  const provided = useMemo(() => ({ filters, reportYears }), [filters, reportYears]);
  const yearCounts = useMemo(() => mergeYearCounts(Object.values(reported), filters.order), [reported, filters.order]);
  // each group's count, for its toggle and the page's empty state: null while asked or when it failed
  const [totals, setTotals] = useState<Partial<Record<SourceId, number | null>>>({});
  const totalSetters = useMemo(() => Object.fromEntries(SOURCES.map(({ id }) => [id, (n: number | null) => {
    setTotals((was) => (was[id] === n ? was : { ...was, [id]: n }));
  }])) as Record<SourceId, (n: number | null) => void>, []);
  const [maskOpen, setMaskOpen] = useState(false);
  const [draft, setDraft] = useState<SearchMask>({});
  const [syntax, setSyntax] = useState('');
  const [mask, setMask] = useState<SearchMask | null>(null);
  const [maskError, setMaskError] = useState<string | null>(null);

  const canWiden = Boolean(query.tema && query.norma);
  const heading = query.tema ? `Tema: ${query.tema}` : query.normaLabel ?? 'Sentenze';
  // The words searched: the mask when one is applied, else the window's topic.
  const words: DecisionSearchQuery = mask ? { maschera: mask } : { tema: query.tema };
  const withArticle = !topicOnly && !mask && query.norma ? { norma: query.norma, normaLabel: query.normaLabel } : {};
  // An article narrows the Cassazione's search only: the Corte costituzionale is searched by words.
  const byWords = Boolean(mask || query.tema);
  // The authorities and the reviews take words to find, none to exclude: a mask's «tutte» and «frase»
  const plainWords = mask ? [mask.tutte, mask.frase].filter(Boolean).join(' ') : query.tema ?? '';
  const reviewRead = searchWords(plainWords);
  const reviewWords = reviewRead.kind === 'words' ? reviewRead.q : '';
  const reviewProblem = reviewRead.kind === 'too_many' ? 'Troppe parole per le rassegne: al massimo otto.' : undefined;
  // a mask's excluded words and its phrase's order reach the courts only: said beside the other sources
  const maskLoose = Boolean(mask && (mask.nessuna || mask.frase));
  const shown = SOURCES.filter((source) => sources[source.id] && (source.id === 'cassazione' || byWords));
  const settled = shown.length > 0 && shown.every((source) => typeof totals[source.id] === 'number');
  const nothing = byWords && settled && shown.every((source) => totals[source.id] === 0);
  // the courts' decisions, which the frontispiece counts; the authorities' measures and the reviews' passages are said in their groups
  const shownTotal = shown.filter((source) => COURT_IDS.has(source.id)).reduce((sum, source) => sum + (totals[source.id] ?? 0), 0);
  const unit = (id: SourceId) => (id === 'rassegne' ? 'passi' : COURT_IDS.has(id) ? 'decisioni' : 'provvedimenti');

  const applyForm = (event: FormEvent) => {
    event.preventDefault();
    if (!maskHasWords(draft)) {
      setMaskError('Serve almeno una parola da trovare, non solo parole da escludere.');
      return;
    }
    const limits = maskLimitError(draft);
    if (limits) {
      setMaskError(limits);
      return;
    }
    setMaskError(null);
    setMask({ ...draft });
    setSyntax(writeExpertSyntax(draft));
  };
  const applySyntax = (event: FormEvent) => {
    event.preventDefault();
    const read = readExpertSyntax(syntax);
    if ('error' in read) {
      setMaskError(read.error);
      return;
    }
    setMaskError(null);
    setMask(read.mask);
    setDraft(read.mask);
  };
  const clearMask = () => {
    setMask(null);
    setDraft({});
    setSyntax('');
    setMaskError(null);
  };

  return (
    <div className="space-y-3">
      {/* Rifinitura 2: the page of a theme has a frontispiece, as every page of a source: «Tema» over the words, the
          total under them. The window's bar keeps its own small title (the frame), the page says what it is. */}
      <header className="mb-3.5">
        <p className="font-sans text-[11px]/4 font-semibold uppercase tracking-[0.08em] text-ink-500 dark:text-ink-400">
          {query.tema ? 'Tema' : 'Sentenze'}
        </p>
        <h4 className="mb-[0.5em] text-balance font-serif text-[27px]/[1.16] font-medium tracking-[-0.012em] text-ink-900 sm:text-[34px]/[1.14] dark:text-ink-50">
          {query.tema ?? query.normaLabel ?? 'Sentenze'}
        </h4>
        {hostTitle !== heading && <span className="sr-only">{heading}</span>}
        <p className="-mt-2 font-sans text-[13.5px]/5 text-ink-600 dark:text-ink-400">
          {[
            settled && byWords ? `${shownTotal.toLocaleString('it-IT')} ${shownTotal === 1 ? 'decisione' : 'decisioni'} con queste parole, come sono scritte` : 'Le parole come sono scritte',
            query.tema && !topicOnly && !mask && query.normaLabel ? `e ${query.normaLabel}` : null,
            mask ? `maschera: ${writeExpertSyntax(mask)}` : null,
          ].filter(Boolean).join(' · ')}.
        </p>
      </header>

      {/* C5: the sources as toggles that look like toggles, a tick when on, the count each answered */}
      <div role="group" aria-label="Dove cercare" className="flex flex-wrap items-center gap-1.5">
        {SOURCES.map((source) => {
          const on = sources[source.id];
          const total = totals[source.id];
          return (
            // bare-button: a source's toggle, as the year chips of the same filters (the app has no common chip yet).
            <button
              key={source.id}
              type="button"
              aria-pressed={on}
              title={source.name}
              onClick={() => setSources((was) => ({ ...was, [source.id]: !was[source.id] }))}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
                TOUCH_TARGET_RESPONSIVE, FOCUS_RING,
                on
                  ? 'border-slate-400 bg-card text-slate-900 dark:border-slate-500 dark:text-slate-100'
                  : 'border-dashed border-slate-300 bg-transparent text-slate-500 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-slate-800',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-3.5 place-items-center rounded-sm border',
                  on ? 'border-ink-900 bg-ink-900 text-ink-50 dark:border-ink-100 dark:bg-ink-100 dark:text-ink-900' : 'border-slate-400 dark:border-slate-500',
                )}
              >
                {on && <Check size={10} strokeWidth={3} />}
              </span>
              {source.short}
              {on && typeof total === 'number' && (
                <span className="tabular-nums text-slate-500 dark:text-slate-400">{total.toLocaleString('it-IT')}</span>
              )}
            </button>
          );
        })}
      </div>

      <CaseLawControls filters={filters} onChange={setFilters} counts={yearCounts} />

      <div className="flex flex-wrap items-center gap-2">
        {canWiden && !mask && (
          <Button variant={topicOnly ? 'primary' : 'secondary'} size="sm" aria-pressed={topicOnly} onClick={() => setTopicOnly((v) => !v)}>
            Solo il tema
          </Button>
        )}
        <Button type="button" variant="quiet" size="sm" aria-expanded={maskOpen} aria-controls={maskOpen ? formId : undefined} onClick={() => setMaskOpen((v) => !v)}>
          Maschera di ricerca
        </Button>
        {mask && (
          <Button type="button" variant="quiet" size="sm" onClick={clearMask}>
            Torna al tema
          </Button>
        )}
      </div>

      {maskOpen && (
        <div id={formId} className="space-y-3 rounded-md border border-slate-200 p-3 dark:border-slate-700">
          <form onSubmit={applyForm} className="grid gap-2 sm:grid-cols-3" aria-label="Maschera">
            <Input label="Tutte queste parole" maxLength={MASK_MAX_CHARS} aria-describedby={maskError ? `${formId}-error` : undefined} value={draft.tutte ?? ''} onChange={(e) => setDraft((d) => ({ ...d, tutte: e.target.value }))} />
            <Input label="Questa frase esatta" maxLength={MASK_MAX_CHARS} aria-describedby={maskError ? `${formId}-error` : undefined} value={draft.frase ?? ''} onChange={(e) => setDraft((d) => ({ ...d, frase: e.target.value }))} />
            <Input label="Nessuna di queste parole" maxLength={MASK_MAX_CHARS} aria-describedby={maskError ? `${formId}-error` : undefined} value={draft.nessuna ?? ''} onChange={(e) => setDraft((d) => ({ ...d, nessuna: e.target.value }))} />
            <div className="sm:col-span-3">
              <Button type="submit" size="sm">Cerca con la maschera</Button>
            </div>
          </form>
          <form onSubmit={applySyntax} className="flex flex-wrap items-end gap-2" aria-label="Sintassi per esperti">
            <div className="min-w-0 flex-1">
              <Input
                label="Oppure scrivila: +parola -parola &quot;frase esatta&quot;"
                value={syntax}
                aria-describedby={maskError ? `${formId}-error` : undefined}
                onChange={(e) => setSyntax(e.target.value)}
                spellCheck={false}
              />
            </div>
            <Button type="submit" size="sm" variant="secondary">Cerca</Button>
          </form>
          {maskError && <p id={`${formId}-error`} role="alert" className="text-sm text-red-700 dark:text-red-400">{maskError}</p>}
        </div>
      )}

      {nothing && (
        // C5: an empty search says what to try, not only that it found nothing
        <div role="status" className="rounded-md border border-slate-200 p-3 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200">
          <p className="font-medium">Nessun risultato in nessuna fonte.</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-600 dark:text-slate-300">
            <li>Prova parole più generali o meno parole: ogni parola deve comparire nel testo.</li>
            {(filters.range.from !== undefined || filters.range.to !== undefined) && <li>Togli gli anni, o allargali.</li>}
            <li>Con la maschera di ricerca puoi chiedere una frase esatta o escludere una parola.</li>
            <li>La Corte EDU cerca nei testi in inglese e in francese.</li>
          </ul>
        </div>
      )}

      <CaseLawFiltersContext.Provider value={provided}>
        {shown.map((source) => {
          let list;
          if (COURT_IDS.has(source.id)) {
            // the other courts only by words: an article alone is the Cassazione's search
            const asked: DecisionSearchQuery = source.id === 'cassazione'
              ? { ...words, ...withArticle }
              : { ...words, corte: source.id as CourtId };
            list = <DecisionResultList query={asked} besideId={tabId} yearsSource={`tema-${source.id}`} onTotal={totalSetters[source.id]} yearHeads />;
          } else if (source.id === 'rassegne') {
            list = <RassegneTopicList words={reviewWords} wordsProblem={reviewProblem} besideId={tabId} onTotal={totalSetters.rassegne} />;
          } else {
            list = <MeasuresTopicList autorita={source.id as 'garante_privacy' | 'consob'} words={plainWords} onTotal={totalSetters[source.id]} />;
          }
          return (
            <section key={source.id} aria-labelledby={`${formId}-${source.id}`} className="mt-[18px] space-y-2">
              {/* Rifinitura 2: a group's head, as an index's: the court in small capitals, what it holds beside it. */}
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 border-b border-ink-300 pb-[7px] dark:border-ink-700">
                <h5 id={`${formId}-${source.id}`} className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-900 dark:text-ink-50">
                  {source.name}
                  <span className="font-normal normal-case tracking-normal text-xs text-ink-500 dark:text-ink-400">
                    {' · '}{[typeof totals[source.id] === 'number' ? `${totals[source.id]!.toLocaleString('it-IT')} ${unit(source.id)}` : null, source.limits].filter(Boolean).join(' · ')}
                  </span>
                </h5>
              </div>
              {maskLoose && !COURT_IDS.has(source.id) && (
                <p className="text-xs text-slate-500 dark:text-slate-400">Qui la maschera vale solo per le parole da trovare, in qualunque ordine: le parole escluse non si applicano.</p>
              )}
              {list}
            </section>
          );
        })}
      </CaseLawFiltersContext.Provider>
      {SOURCES.every((source) => !sources[source.id]) && (
        <p className="text-sm text-slate-600 dark:text-slate-300">Scegli almeno una fonte.</p>
      )}
      {byWords && (
        // the Court of Justice has no search by words (design §E): said, so its absence is not read as «nothing found»
        <p className="border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
          Corte di giustizia UE: non si cerca per parole. Scrivi il numero della causa nella ricerca (es. C-311/18), o
          apri un articolo di un atto dell’Unione: la sua giurisprudenza elenca le sentenze che lo citano.
        </p>
      )}
    </div>
  );
}

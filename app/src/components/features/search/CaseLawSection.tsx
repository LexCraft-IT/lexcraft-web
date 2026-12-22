import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { NormaVisitata } from '../../../types';
import { cn } from '../../../lib/utils';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { Button } from '../../ui/Button';
import { Expand } from '../../ui/Expand';
import { citeNorm } from '../../../utils/sources';
import { isEuropeanAct } from '../../../utils/versionDisplay';
import { massimeRole } from '../../../utils/corteCostMassimeCache';
import { searchNorma } from '../../../utils/decisionSearchNorma';
import type { ReadingBackEntry } from '../../../utils/readingBackStack';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { useAppStore } from '../../../store/useAppStore';
import { DecisionResultList } from '../decisions/DecisionResultList';
import { CorteCostMassimeBlock } from '../decisions/CorteCostMassimeBlock';
import { EuCaseLawBlock } from '../decisions/EuCaseLawBlock';
import { RassegnePanel } from '../rassegne/RassegnePanel';
import { CaseLawControls } from './caseLaw/CaseLawControls';
import { CaseLawFiltersContext } from './caseLaw/caseLawFiltersContext';
import { CaseLawReading, type CaseLawReadItem } from './caseLaw/caseLawReader';
import { CaseLawReaderContext } from './caseLaw/caseLawReaderContext';
import { narrowingCount, NO_FILTERS, type CaseLawFilters } from './caseLaw/caseLawFilter';
import { mergeYearCounts, type YearCount } from './caseLaw/caseLawYears';
import { isGenericRubric } from './caseLaw/genericRubrics';
import { caseLawLeftOpen, rememberCaseLawOpen } from './caseLaw/caseLawOpen';

interface CaseLawSectionProps {
  /** Spike (scrivania): drawn in a panel beside the text, behind its tab: no heading of its own, always open,
   *  the sources first and the filters only once a list has rows to narrow. */
  embedded?: boolean;
  norma: NormaVisitata;
  /**
   * The article's subject, its rubric: «Sul tema dell'articolo» adds its decisions to the list, or opens a topic search of
   * the Cassazione with it. No rubric, or a generic one (`GENERIC_RUBRICS`), no link.
   */
  topic?: string | null;
  articleUrn?: string;
  /** The place the article is read in (a practice or one of its windows): a decision opens beside it. */
  tabId?: string;
  /** The way back to the article, recorded when a decision is opened from here. */
  backEntry?: ReadingBackEntry;
  /**
   * Open or closed by the page that draws it (the margin's «Giurisprudenza» opens the index under the text, R4): given,
   * the section follows it and says every change through `onOpenChange`; absent, it keeps its own state.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * «Giurisprudenza» under the article text: the Massimario's reviews (`RassegnePanel`, read from the
 * Python API's own store, with MERL-T on or off), the Corte costituzionale's massime from its open data
 * (`CorteCostMassimeBlock`, the first list, G-847), the decisions of the Cassazione that cite the article (asked as the
 * section opens, G-739), and in the same list the Cassazione's decisions on the article's rubric (it took the place of the Brocardi
 * glossary's «Sentenze su questo tema», D-078). Closed by default; its state is kept
 * per host for the session. An act of the Union gets the Court of Justice's block (`EuCaseLawBlock`, loaded
 * when the section opens) in place of the Cassazione's. One set of controls at its head (the years, the text) narrows every block. Nothing is asked of the Cassazione's archive while the section is closed,
 * and an act of the Union is not offered the archive at all (its search cannot read an EU act;
 * case-law section spec, D2).
 *
 * The archive the reader picks in the list is not remembered: the list learns whether the route
 * can search both archives only from a request sent without one (Task 15), so each opening of
 * the section starts from the route's own choice.
 */
export function CaseLawSection({ norma, topic, articleUrn, tabId, backEntry, embedded = false, open: givenOpen, onOpenChange }: CaseLawSectionProps) {
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [ownOpen, setOpen] = useState(() => caseLawLeftOpen(tabId));
  const open = givenOpen ?? ownOpen;
  // Asked as the section opens (G-739: «Sì, con la cache della sessione»): no «Cerca nell'archivio» to press first.
  const [temaShown, setTemaShown] = useState(false);
  const desktop = useIsDesktop();
  const openTopicSearch = useAppStore((s) => s.openTopicSearch);
  const pushReadingBack = useAppStore((s) => s.pushReadingBack);
  const [filters, setFilters] = useState<CaseLawFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // the years of the rows each block has loaded, for the chips
  const [reported, setReported] = useState<Record<string, YearCount[]>>({});
  // Another article in the same host: its lists start again (keyed by the article), the topic's switch off
  const [shownKey, setShownKey] = useState(articleUrn);
  // Banco: the decision opened in this tab, in place of the list (the list stays mounted, hidden, with its filters).
  const [reading, setReading] = useState<CaseLawReadItem | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasReading = useRef(false);
  const readDecision = useCallback((item: CaseLawReadItem) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setReading(item);
  }, []);
  // Back to the list: the focus returns to the name that was pressed.
  useEffect(() => {
    if (reading === null && wasReading.current) opener.current?.focus({ preventScroll: true });
    wasReading.current = reading !== null;
  }, [reading]);
  if (shownKey !== articleUrn) {
    setShownKey(articleUrn);
    setReading(null);
    setTemaShown(false);
    setFilters(NO_FILTERS);
  }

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
  const counts = useMemo(() => mergeYearCounts(Object.values(reported), filters.order), [reported, filters.order]);
  const active = narrowingCount(filters);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    rememberCaseLawOpen(tabId, next);
    onOpenChange?.(next);
  };

  // A generic rubric («Definizioni», «Oggetto»…) alone would find every act's decisions: no link for it.
  const tema = topic?.trim() && !isGenericRubric(topic) ? topic.trim() : undefined;
  const offersCassazione = !isEuropeanAct(norma.tipo_atto);

  const filtersBlock = (
    <>
            {/* One set of controls for every block; on a phone they sit behind «Filtri» */}
            <div>
              {!desktop && (
                <Button
                  type="button"
                  variant="secondary"
                  aria-expanded={filtersOpen}
                  aria-controls={`${panelId}-filters`}
                  onClick={() => setFiltersOpen((v) => !v)}
                  icon={<SlidersHorizontal size={14} aria-hidden="true" />}
                  className="mb-2"
                >
                  Filtri
                  {active > 0 && <span aria-hidden="true" className="rounded-full bg-primary-600 px-1.5 text-xs text-white">{active}</span>}
                </Button>
              )}
              {/* Always there, so «Filtri» controls an element; on a phone a space that opens under it (`Expand`). */}
              {desktop ? (
                <div id={`${panelId}-filters`}>
                  <CaseLawControls filters={filters} onChange={setFilters} counts={counts} />
                </div>
              ) : (
                <Expand id={`${panelId}-filters`} open={filtersOpen} onClose={() => setFiltersOpen(false)} keepMounted>
                  <CaseLawControls filters={filters} onChange={setFilters} counts={counts} />
                </Expand>
              )}
            </div>
    </>
  );
  const rassegneBlock = (
    <>
            {/* The Massimario's panel is its own heading ("Nelle rassegne della Cassazione", with the
                count) and renders nothing when there are no reviews, so no wrapper of ours names it. */}
            <div>
              <RassegnePanel articleUrn={articleUrn} besideId={tabId} backEntry={backEntry} />
            </div>
    </>
  );
  // The Court's own massime, with their licence line (G-281, G-847): the first list, where the margin's count opens it.
  const corteCostBlock = offersCassazione && articleUrn ? (
    <section aria-labelledby={`${panelId}-corte-cost`} className="space-y-3">
      <h4 id={`${panelId}-corte-cost`} className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        Corte costituzionale: massime
      </h4>
      <CorteCostMassimeBlock
        key={articleUrn}
        articleUrn={articleUrn}
        constitution={massimeRole(norma.tipo_atto) === 'parametro'}
        besideId={tabId}
        backEntry={backEntry}
      />
    </section>
  ) : null;
  const cassazioneBlock = (
    <>
            {offersCassazione && <section aria-labelledby={`${panelId}-cassazione`} className="space-y-3">
              <h4 id={`${panelId}-cassazione`} className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Cassazione: citano l’articolo
              </h4>
              <DecisionResultList
                // a new list for another article: the archive and the mode chosen are the article's, never carried over
                key={articleUrn}
                query={{ norma: searchNorma(norma), normaLabel: citeNorm(norma) }}
                besideId={tabId}
                backEntry={backEntry}
              />
            </section>}
    </>
  );
  // The decisions on the article's subject, in the same list (the owners, 12/12: «ne farei un tutt'uno … cerchi un tema
  // e poi raffini con la parola più specifica»): a switch adds them under the Cassazione's, narrowed by the same years and
  // the same word. A window of their own stays one press away. The Cassazione's archive only, so not for an act of the Union.
  const temaBlock = (
    <>
            {offersCassazione && tema && (
              <section aria-labelledby={`${panelId}-tema`} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 id={`${panelId}-tema`} className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Sul tema dell’articolo
                  </h4>
                  <Button
                    type="button"
                    variant={temaShown ? 'primary' : 'secondary'}
                    size="sm"
                    aria-pressed={temaShown}
                    onClick={() => setTemaShown((v) => !v)}
                  >
                    {temaShown ? 'Mostrate' : 'Mostra anche queste'}
                  </Button>
                </div>
                <p className="break-words text-xs text-slate-600 dark:text-slate-400">
                  Le decisioni della Cassazione su «{tema}», anche se non citano l’articolo.{' '}
                  {/* bare-button: a link-like action in the line, the topic in a window of its own. */}
                  <button
                    type="button"
                    onClick={() => {
                      // the way back to the article first, as a decision's link records it (on a phone the
                      // topic search takes the full-screen reader's place)
                      if (backEntry) pushReadingBack(backEntry);
                      openTopicSearch({ tema }, `Tema: ${tema}`, tabId ? { besideId: tabId } : undefined);
                    }}
                    className="inline text-primary-700 underline underline-offset-4 dark:text-primary-300"
                  >
                    Apri in una finestra
                  </button>
                </p>
                {temaShown && (
                  <DecisionResultList key={articleUrn} query={{ tema }} besideId={tabId} backEntry={backEntry} yearsSource="cassazione-tema" />
                )}
              </section>
            )}
    </>
  );
  const euBlock = (
    <>
            {/* An act of the Union has no Cassazione block; its case law is the Union's courts' */}
            {!offersCassazione && (
              <section aria-labelledby={`${panelId}-eu`} className="space-y-3">
                <h4 id={`${panelId}-eu`} className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Corte di giustizia UE: citano l’articolo
                </h4>
                <EuCaseLawBlock norma={norma} besideId={tabId} backEntry={backEntry} />
              </section>
            )}
    </>
  );

  // Spike (scrivania): in the panel beside the text. The same blocks and the same one set of controls for all of them,
  // drawn by `scrivania.css` as the tab's own bar: one line, no box.
  if (embedded) {
    return (
      <div data-spike-caselaw="" data-open="" data-embedded="">
        <CaseLawReaderContext.Provider value={readDecision}>
          <CaseLawFiltersContext.Provider value={provided}>
            <div data-spike-caselaw-body="" hidden={reading !== null}>
              <div data-spike-caselaw-filters="">{filtersBlock}</div>
              {corteCostBlock && <div data-spike-caselaw-block="corte-cost">{corteCostBlock}</div>}
              <div data-spike-caselaw-block="cassazione">{cassazioneBlock}{euBlock}</div>
              <div data-spike-caselaw-block="tema">{temaBlock}</div>
              <div data-spike-caselaw-block="rassegne">{rassegneBlock}</div>
            </div>
          </CaseLawFiltersContext.Provider>
          {reading && <CaseLawReading item={reading} onBack={() => setReading(null)} />}
        </CaseLawReaderContext.Provider>
      </div>
    );
  }

  return (
    // Opened by the page (the margin's voice), closed it is not drawn: its heading would be a second «Giurisprudenza».
    <div data-spike-caselaw="" data-open={open || undefined} hidden={givenOpen === false} className="mt-8 border-t border-slate-200 pt-4 dark:border-slate-800">
      {/* A section's label, as the rest of the app writes it (R3): plain, `text-sm font-semibold`. */}
      <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {/* bare-button: the section's heading, the accordion's whole row (its name and the chevron at the far end). */}
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={toggle}
          className={cn(
            'flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none ',
            TOUCH_TARGET_RESPONSIVE,
          )}
        >
          <span>Giurisprudenza</span>
          <ChevronDown size={16} className={cn('transition-transform duration-(--dur-pop)', open && 'rotate-180')} />
        </button>
      </h3>

      {/* The section opens in the page under its heading (LC113, `Expand`); the focus stays on the heading. */}
      <Expand id={panelId} open={open} initialFocusRef={toggleRef}>
          <CaseLawFiltersContext.Provider value={provided}>
          <div data-spike-caselaw-body="" className="mt-3 space-y-6">
            {filtersBlock}
            {corteCostBlock}
            {cassazioneBlock}
            {temaBlock}
            {rassegneBlock}
            {euBlock}
          </div>
          </CaseLawFiltersContext.Provider>
      </Expand>
    </div>
  );
}

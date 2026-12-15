import { useVariante } from '../../../spike/variante';
import { ActHeadSlotsContext, type ActHeadSlots } from './actHeadSlots';
import { ActCommandBar } from './ActCommandBar';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, FileDown, FolderMinus, GitBranch, GripVertical, Loader2, MoreHorizontal, Plus, Quote, Trash2 } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { DRAG_ROLE_DESCRIPTION } from './dragAnnouncements';
import { CSS } from '@dnd-kit/utilities';
import { useShallow } from 'zustand/react/shallow';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';
import type { ArticleData, Norma } from '../../../types';
import { MenuButton, type MenuItem } from '../../ui/MenuButton';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { useSimpleReading } from './simpleReading';
import { removePracticeActWithUndo } from './practiceUndo';
import { articleItemIds, removeFromDossierAndTable, useActItemIds } from './inDossier';
import { Z_INDEX } from '../../../constants/zIndex';
import { HIDDEN_SCROLLBAR } from '../../../constants/interactions';
import { RECITALS_LABEL, RecitalsCommand, RecitalsOpener } from '../recitals/RecitalsCommand';
import { hasRecitals } from '../../../utils/sources/recital';
import { TreeViewPanel } from '../search/TreeViewPanel';
import { AnnexSuggestion } from '../search/AnnexSuggestion';
import { ArticleNavigation } from '../workspace/ArticleNavigation';
import { LazyStudyMode as StudyMode } from '../workspace/LazyStudyMode';
import { articleLabel, layoutDossier } from '../dossier/dossierLayout';
import { getRubricText, parseArticleStructure } from '../../../utils/articleStructure';
import { matchesQuery, useFontiTools } from './fontiTools';
import { useActDetails } from '../dossier/useActDetails';
import { PracticeArticleRow } from './PracticeArticleRow';
import { PracticeArticleEntry } from './PracticeIndexEntry';
import type { PracticeLayout } from './PracticeColumn';
import { PRACTICE_VT, practiceTransitionName } from './practiceSwitch';
import { articleChips } from './chipLabels';
import { useAnnexNavigation } from '../../../hooks/useAnnexNavigation';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { useTour } from '../../../hooks/useTour';
import { useReadingAddress } from '../../../hooks/useReadingAddress';
import { articleDeepLinkValue } from '../../../utils/deepLinks';
import { articleNumberId } from '../../../utils/articleParts';
import { actIdentity, formatNormaMeta } from '../../../utils/normaMeta';
import { actHeading } from '../../../utils/sources';
import { READ_ONLY_REASON, describeVersion } from '../../../utils/versionDisplay';
import { filterLoadedIdsForAnnex, getUniqueArticleId } from '../../../utils/articleIds';
import { structureTitle } from '../../../utils/actTree';
import { countArticles, findPracticeArticle, isBoundPractice, practiceArticleKey, type PracticeAct } from '../../../utils/practice';

export interface PracticeActBlockProps {
  practiceId: string;
  act: PracticeAct;
  onViewPdf: (urn: string) => void;
  onCrossReference: (articleNumber: string, normaData: ArticleData['norma_data']) => void;
  /** The phone's section, the overview's panel or the index's entry (U2, `PracticeColumn`). */
  layout: PracticeLayout;
  /** A5: the act is one of the search's tabs, which already name it: its head says only the act's reference. */
  inTabs?: boolean;
}

/**
 * The act's tools (R3): quiet buttons, neutral, the icon and (from `lg`) the word — no colour of their own, as the
 * article's actions; 36 px, on a computer only (a phone has them in «⋯»). The 44 px below `md` is for a narrow window.
 */
// A locked «Studio» keeps the pointer, so its tooltip still says why.
const ACT_TOOL = 'vlx-hover-tile min-w-11 gap-1.5 px-2 md:min-w-0 disabled:pointer-events-auto';
/** The act's «⋯»: `IconButton`'s square on the same quiet look. */
const ACT_MENU = cn(buttonClassName('quiet'), 'vlx-hover-tile min-w-11 px-0 md:min-w-9');

/**
 * One act on the practice's table (spec §3.2), shaped like the dossier's `DossierActBlock`: the
 * heading with its tools (Studio, Struttura, PDF, «⋯»), an index of the act's rows on top, then the
 * rows one under the other. In the overview (U2) it is a panel of the grid, its tools beside its title; in the reading
 * view's index, its heading with «⋯» (the tools inside it, as on a phone) and its articles one entry a line, each
 * opening beside. The structure (LC77) opens in the block, between its heading and its rows: on a computer when the store
 * names this act (`structureWindow.blockId`), on a phone when toggled here or named by the store.
 */
export function PracticeActBlock({ practiceId, act, onViewPdf, onCrossReference, layout, inTabs = false }: PracticeActBlockProps) {
  const {
    toggleActCollapse, revealPracticeArticle, revealPracticeRow, addArticlesToPractice,
    openStructureWindow, closeStructureWindow,
  } = useAppStore(useShallow((s) => ({
    toggleActCollapse: s.toggleActCollapse,
    revealPracticeArticle: s.revealPracticeArticle,
    revealPracticeRow: s.revealPracticeRow,
    addArticlesToPractice: s.addArticlesToPractice,
    openStructureWindow: s.openStructureWindow,
    closeStructureWindow: s.closeStructureWindow,
  })));
  const isStructureWindowOpen = useAppStore((s) => s.structureWindow.blockId === act.id);
  // The act's open rows, oldest first: a reveal moves its row to the end (`revealRow`).
  const prefix = `${practiceId}/${act.id}/`;
  const openKeys = useAppStore(useShallow((s) => Object.keys(s.practiceRows)
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length))));
  const isDesktop = useIsDesktop();
  const { simple, practiceItems, tableName } = useSimpleReading();
  const isIndex = layout === 'index';
  const isPanel = layout === 'overview';
  // Studio, Struttura and PDF as buttons beside the title: the overview's panel; on a phone and in the index they are
  // entries of «⋯».
  // The act's tour, on the practice's first act and once the table's own tour has been seen (when it
  // is done it hands over to this one, `PracticeTable`). Asked once: `tryStartTour` is new each render.
  const isFirstAct = useAppStore((s) => s.practices.find((p) => p.id === practiceId)?.acts[0]?.id === act.id);
  // The table's only act (LC70): nothing to reorder, and folding it would leave its heading alone; as in Lettura
  // semplice, no grip and no fold, whatever its articles. The index keeps its heading as an entry among the others.
  const alone = useAppStore((s) => s.practices.find((p) => p.id === practiceId)?.acts.length === 1) && !isIndex;
  const plain = simple || alone;
  // A dossier's table (LC54): no tour of the practice, and no other practice to move an act to.
  const bound = useAppStore((s) => s.practices.some((p) => p.id === practiceId && isBoundPractice(p)));
  // In a dossier's «Lettura» (LC55): the act's articles in the dossier. With some, «Rimuovi l'atto» becomes «Togli dal
  // dossier» (to the trash, with «Annulla»; the rows stay on the table): a removal from the table alone would come back
  // with the next re-sync.
  const { dossier: hostDossier, ids: dossierIds } = useActItemIds(act);
  const variante = useVariante();
  // A5, step 3 (Guglielmo and Luca, 26-11: «sì mi piace»): in a search's overview the act's head keeps its name and its
  // «⋯»; Modalità studio, Struttura and PDF are entries of that menu, the arrows go down to the chips «Aperti». A
  // dossier's tables keep the commands in the head, as before.
  const toolsShown = isDesktop && !isIndex && !(variante === 'b' && isPanel && !hostDossier);
  // In a dossier's «Fonti» (LC86) a closed row has no text yet: its rubric comes from the act's index, read once per
  // act as the old list read it (`useActDetails`).
  const heldDossier = useAppStore((s) => (hostDossier ? s.dossiers.find((d) => d.id === hostDossier.id) : undefined));
  const dossierItems = heldDossier?.items;
  const dossierBlock = useMemo(() => (dossierItems ? layoutDossier(dossierItems).acts.find((a) => a.key === act.key) : undefined), [dossierItems, act.key]);
  const { rubricaOf, title: actTitle } = useActDetails(dossierBlock);
  // «Fonti»'s filter (LC88): the act by its name shows all its rows; else a row by its number, its rubric or the text of
  // the dossier's notes about it. An act left with no row closes, until the filter changes.
  const tools = useFontiTools();
  const query = tools?.query ?? '';
  // Not memoised: the rubrics arrive after the query, and `rubricaOf` is what says they did.
  const shownArticles = !query || matchesQuery(query, actHeading(act.norma), actTitle) ? act.articles
    : act.articles.filter((article) => {
      const text = article.article_text;
      const rubrica = (text ? getRubricText(text, parseArticleStructure(text)) : null) ?? rubricaOf(article.norma_data);
      const ids = new Set(articleItemIds(heldDossier, article.norma_data));
      const notes = (dossierItems ?? []).filter((i) => i.type === 'note' && i.aboutItemId && ids.has(i.aboutItemId)).map((i) => String(i.data));
      return matchesQuery(query, articleLabel(article.norma_data), article.norma_data.numero_articolo, rubrica, ...notes);
    });
  // The dossier's entries shown: the articles' own, and the notes about them, which open with them.
  const shownIds = shownArticles.flatMap((article) => articleItemIds(heldDossier, article.norma_data));
  const shownNoteIds = (dossierItems ?? []).filter((i) => i.type === 'note' && i.aboutItemId && shownIds.includes(i.aboutItemId)).map((i) => i.id);
  const shownKey = [...shownIds, ...shownNoteIds].join('|');
  const report = tools?.report;
  useEffect(() => { report?.(act.id, shownKey ? shownKey.split('|') : []); }, [report, act.id, shownKey]);
  useEffect(() => () => report?.(act.id, []), [report, act.id]);
  const hiddenByFilter = query !== '' && shownArticles.length === 0;
  // An act in the tabs has no fold of its own (its heading is the tab): a fold kept from before does not hide it.
  // In the tabs, or in «lettura pulita», the act has no fold of its own: a fold kept from before does not hide it.
  const folded = (act.isCollapsed && !inTabs && !(isDesktop && isPanel && !simple && !hostDossier && variante === 'b')) || hiddenByFilter;
  // An act the filter closed opens on its heading as any other: the filter goes, and the act opens.
  const toggleAct = () => {
    if (!hiddenByFilter) {
      toggleActCollapse(practiceId, act.id);
      return;
    }
    tools?.clear();
    if (act.isCollapsed) toggleActCollapse(practiceId, act.id);
  };
  // A separator only under a command: on a computer an act has none above its removal (the tests of 16-11; LC60: the
  // Ricerca's act lost «Sposta in un'altra pratica»).
  const commandsAbove = !toolsShown;
  const theme = useAppStore((s) => s.settings.theme);
  const { tryStartTour, hasSeenTour } = useTour({ theme: theme as 'light' | 'dark' });
  const tourAsked = useRef(false);
  useEffect(() => {
    // Not from the index: its steps point at the panel's tools, its index line and a row's «Apri accanto».
    if (!isFirstAct || isIndex || bound || tourAsked.current || !hasSeenTour('practice')) return;
    tourAsked.current = true;
    tryStartTour('practiceAct');
  });
  const [drawerToggled, setDrawerToggled] = useState(false);
  // On a phone the index is the drawer (§8). «Apri l'indice e sfoglia» points the structure window at
  // the act it drops (§5.1): on a phone that request opens this act's drawer too.
  const drawerOpen = drawerToggled || (!isDesktop && isStructureWindowOpen);
  const structureOpen = isDesktop ? isStructureWindowOpen : drawerOpen;
  const structureId = useId();
  const closeDrawer = () => {
    setDrawerToggled(false);
    if (isStructureWindowOpen) closeStructureWindow();
  };
  // The row Study Mode shows while it is open; null, closed.
  const [studyKey, setStudyKey] = useState<string | null>(null);

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: act.id, attributes: { roleDescription: DRAG_ROLE_DESCRIPTION } });

  const heading = actHeading(act.norma);
  const byKey = useMemo(() => new Map(act.articles.map((a) => [practiceArticleKey(a), a])), [act.articles]);
  // The row the block reads from (Studio, the arrows, the annex): the last one opened, else the first. Only an open one
  // is the index's current chip (LC70): one chip marked, not every open row.
  const activeKey = useMemo(() => {
    for (let i = openKeys.length - 1; i >= 0; i--) {
      if (byKey.has(openKeys[i])) return openKeys[i];
    }
    return null;
  }, [openKeys, byKey]);
  // While filtering, the head names a row the filter shows: the one read if shown, else the first shown, else none.
  const active = activeKey ? byKey.get(activeKey) : undefined;
  const current = query ? (active && shownArticles.includes(active) ? active : shownArticles[0]) : (active || act.articles[0]);
  const studyArticle = (studyKey && byKey.get(studyKey)) || current;
  // The reading's address (F5): the article this act shows, when it is the one act drawn on the search page.
  const addressed = !hostDossier && !bound && !isIndex && (inTabs || alone);
  useReadingAddress(addressed && current ? articleDeepLinkValue(current.norma_data) : null, addressed);
  const oneAtATime = isDesktop && isPanel && !simple && !query && !hostDossier && act.articles.length > 1;
  // Many articles open (Luca 27-11): the chips scroll sideways; the one read is brought into their view, by the row's own
  // scroll (not `scrollIntoView`, which would move the page too).
  const chipsRef = useRef<HTMLUListElement>(null);
  // Said to the stylesheet: each edge fades only while chips are out of view on that side.
  const markFades = useCallback(() => {
    const list = chipsRef.current;
    if (!list) return;
    list.dataset.fadeStart = String(list.scrollLeft > 0);
    list.dataset.fadeEnd = String(list.scrollLeft + list.clientWidth < list.scrollWidth - 1);
  }, []);
  useEffect(() => {
    const list = chipsRef.current;
    if (!list) return undefined;
    markFades();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(markFades);
    observer.observe(list);
    return () => observer.disconnect();
  }, [act.articles.length, markFades]);
  useEffect(() => {
    const list = chipsRef.current;
    const chip = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !chip || list.scrollWidth <= list.clientWidth) return;
    const left = chip.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft || left + chip.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = left - (list.clientWidth - chip.offsetWidth) / 2;
    }
  }, [activeKey]);
  // «Lettura pulita» (Luca 26-11): in a search's overview with variant B, a name is said once — the tab names the act,
  // the chip and the text's own heading name the article —, and the act's arrows read «Vai a…».
  // Luca 27-11: the «lettura semplice» too (one act, one article): one look for every sheet of the search.
  const banco = isDesktop && isPanel && !hostDossier && variante === 'b';
  // The head's places for the open article's bar and row (`actHeadSlots`), in the «lettura pulita» only.
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  const [headStatusSlot, setHeadStatusSlot] = useState<HTMLElement | null>(null);
  const [toolsSlot, setToolsSlot] = useState<HTMLElement | null>(null);
  // The way to the act's recitals, for the entry of «Altre azioni» (`RecitalsOpener` holds it while the act has them).
  const openRecitals = useRef<(() => void) | null>(null);

  // Study Mode's tools write notes keyed by the article, not the version: never on a past text (gotcha 32).
  const isLocked = (article: ArticleData | undefined) =>
    !article || describeVersion(article.validity, article.norma_data).readOnly;
  const studyLocked = isLocked(current);
  // Study Mode steps over, and resolves a number against, the rows it may write on: a past text
  // sorts next to its text in force and would shadow it (gotcha 32).
  const studyRows = useMemo(
    () => act.articles.filter((a) => !describeVersion(a.validity, a.norma_data).readOnly),
    [act.articles],
  );
  // The heading's height, for the open rows' reading toolbars to pin under it (from `md`; a long title wraps it).
  const headerRef = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  useEffect(() => {
    const node = headerRef.current;
    if (!node) return undefined;
    const measure = () => setHeaderHeight(node.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // A loaded article lands in this act and its row opens (spec §6.4).
  const landInAct = useCallback((norma: Norma, loaded: ArticleData[]) => {
    addArticlesToPractice(practiceId, norma, loaded, { reveal: 'first' });
  }, [addArticlesToPractice, practiceId]);
  const {
    treeData, treeMetadata, rubriche, abrogati, rubricheParts, currentAnnex, allArticleIds,
    loadingArticle, fetchTree, handleAnnexSelect, handleLoadArticle, loadedArticleIds,
  } = useAnnexNavigation({ norma: act.norma, articles: act.articles, addArticles: landInAct, activeArticle: current });

  // An index pick, an arrow, Study Mode: a row already holding the article is revealed, and only an
  // article not on the table is fetched (T2). `targetAnnex` null = the body, undefined = the current annex.
  const openArticle = (articleNumber: string, targetAnnex?: string | null) => {
    const annex = targetAnnex !== undefined ? targetAnnex : currentAnnex;
    if (revealPracticeArticle(practiceId, act.id, annex ? `all${annex}:${articleNumber}` : articleNumber)) return;
    handleLoadArticle(articleNumber, targetAnnex);
  };

  const toggleStructure = () => {
    if (isDesktop) {
      if (isStructureWindowOpen) closeStructureWindow();
      else openStructureWindow(act.id);
    } else if (drawerOpen) {
      closeDrawer();
    } else {
      setDrawerToggled(true);
    }
    if (!treeData) fetchTree();
  };

  const openStudy = (article: ArticleData | undefined) => {
    if (!isLocked(article)) setStudyKey(practiceArticleKey(article as ArticleData));
  };

  const annexes = treeMetadata?.annexes && treeMetadata.annexes.length > 1 ? treeMetadata.annexes : null;
  const showNavigation = (allArticleIds && allArticleIds.length > 1) || act.articles.length > 1;
  // Where the selector stands (LC70, Luca): with one article at the end of its status line, the rule under both; with
  // more, on a computer, at the right of the act's heading; on a phone with more, first in the index's line.
  const navigation = (className: string, jumpLabel?: string, framed?: boolean) => (
    <ArticleNavigation
      className={className}
      jumpLabel={jumpLabel}
      framed={framed}
      index={framed && act.norma.urn ? { open: structureOpen, id: structureId, onToggle: toggleStructure } : undefined}
      allArticleIds={allArticleIds}
      loadedArticleIds={filterLoadedIdsForAnnex(loadedArticleIds, currentAnnex)}
      activeArticleId={current ? articleNumberId(current.norma_data) || null : null}
      loadingArticleId={loadingArticle}
      onNavigate={(number) => {
        revealPracticeArticle(practiceId, act.id, currentAnnex ? `all${currentAnnex}:${number}` : number);
      }}
      onLoadArticle={(number) => openArticle(number)}
    />
  );
  const loadingStatus = loadingArticle && (
    <span role="status" aria-live="polite" className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
      <Loader2 size={12} aria-hidden className="animate-spin text-primary-600 dark:text-primary-400" />
      Caricamento…
    </span>
  );
  // Spike (scrivania), variant B: the selector in the act's heading with one article too (the bar shares the reader's
  // width with the panel beside the text); the loading stays at the end of the status line.
  const navInHead = showNavigation && toolsShown && (!simple || variante === 'b');
  const statusEnd = simple && !banco && ((showNavigation && !navInHead) || loadingArticle)
    ? <>{loadingStatus}{showNavigation && !navInHead && navigation('-mr-3 shrink-0 md:-mr-1')}</>
    : undefined;

  // The articles' bar (the chips «Aperti», the loading, the arrows): under the head, or in it for an act in the tabs.
  const barInner = (
    <>
              {showNavigation && !navInHead && navigation(banco ? 'shrink-0' : '-ml-3 shrink-0 md:-ml-1', undefined, banco)}
              {/* A compact index, with more than one article: one alone says nothing it does not say below (R3). */}
              {/* Not in a dossier's «Fonti» (LC86): its rows are right below, the chips would repeat them. */}
              {/* In «lettura pulita» the chips are there with one article too (Luca 27-11): every act's line reads the same. */}
              {/* No «Aperti» in the «lettura pulita» (Luca 28-11): the articles are gone through with the stepper and chosen
                  in the structure its number opens, where the open ones are marked. */}
              {oneAtATime && !banco && <span data-banco-label="" className="shrink-0 text-xs text-slate-500 dark:text-slate-400">Aperti</span>}
              {act.articles.length > 1 && !hostDossier && (
                <ul ref={chipsRef} onScroll={markFades} aria-label={`Articoli sul tavolo di ${heading}`} className={cn('practice-act-index flex min-w-0 flex-1 items-center gap-1 overflow-x-auto md:flex-wrap md:overflow-visible', HIDDEN_SCROLLBAR)}>
                  {articleChips(act.articles).map(({ key, label, full }) => {
                    return (
                      <li key={key} className="shrink-0">
                        {/* bare-button: a chip of the act's index, the current one marked (`aria-current`). */}
                        <button
                          type="button"
                          onClick={() => revealPracticeRow(practiceId, act.id, key)}
                          aria-current={key === activeKey ? 'true' : undefined}
                          aria-label={full}
                          title={full}
                          className={cn(
                            'min-h-[44px] rounded-md px-2 font-medium transition-colors md:min-h-0 md:py-0.5',
                            // 14 px in a dossier's «Lettura» (LC55); the Corpus keeps its 12.
                            hostDossier ? 'text-sm' : 'text-xs',
                            // Inset: the row scrolls sideways on a phone and would clip a ring drawn outside the chip.
                            'focus-visible:outline-none ',
                            key === activeKey
                              ? 'bg-slate-200/70 text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                          )}
                        >
                          {label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {loadingStatus}
              {/* The act's article stepper after the chips: one outlined box, ‹ Art. N › (Luca 27-11: «Vai a…» did not read as one). */}
              {/* The open article's tools, drawn here by its bar (`actHeadSlots`), before the stepper: one line (Luca 28-11). */}
              {/* No switch for the panel: on the web it is always beside the text (Luca 28-11). */}
    </>
  );
  // A5, «lettura pulita»: an act in the tabs has one line over its text — its reference, the chips, «Vai a…», «⋯».
  const structurePanel = (
    <TreeViewPanel
        id={structureId}
        isOpen={structureOpen}
        onClose={isDesktop ? closeStructureWindow : closeDrawer}
        treeData={treeData || []}
        urn={act.norma.urn || ''}
        title={structureTitle(heading)}
        quiet={banco}
        loadedArticles={loadedArticleIds}
        activeArticle={current ? getUniqueArticleId(current) : undefined}
        onArticleSelect={(articleNumber, targetAnnex) => openArticle(articleNumber, targetAnnex)}
        annexes={treeMetadata?.annexes}
        currentAnnex={currentAnnex}
        rubriche={rubriche}
        abrogati={abrogati}
        rubricheParts={rubricheParts}
    />
  );
  // «Lettura pulita» (Luca 28-11): the one row of commands over the text, in the act's place of a head — the stepper, the open
  // articles' chips, the article's tools (drawn here by its bar), the PDF and the removal — and under it the structure. The
  // open article's column hosts it as its first line (`actHeadSlots`), so the panel's tabs start at its height.
  const [hostedBar, setHostedBar] = useState(false);
  // The act's heading line (F11, collaudo T166: on a computer the «lettura pulita» had no estremi and no version, a phone
  // had both): the act's estremi, unless the tab's name says them already, and the open article's version, drawn here
  // by its bar (`headStatus`) while the panel is beside the text.
  // Estremi say a date or a number; a bare «c.c.» (a code whose decree the source did not name) adds nothing to the tab.
  const identityText = actIdentity(act.norma);
  const identity = /\d/.test(identityText) && identityText !== heading ? identityText : '';
  // No estremi and no version (a bare code, the panel closed): the line is hidden, not 4 px of nothing.
  const actHeadLine = banco && (
    <div data-act-head-line="" className="flex min-w-0 flex-wrap items-center gap-x-2 pt-1 text-sm text-slate-600 dark:text-slate-400 [&:not(:has(>[title])):has(>[data-head-line-status]:empty)]:hidden">
      {identity && <span className="min-w-0 truncate" title={identity}>{identity}</span>}
      {/* The dot only between two things: not while the version's place is empty (a text with no version, the panel closed). */}
      {identity && <span aria-hidden className="text-slate-400 dark:text-slate-600 [&:has(+[data-head-line-status]:empty)]:hidden">·</span>}
      <span ref={setHeadStatusSlot} data-head-line-status="" className="-m-[3px] flex min-w-0 items-center p-[3px]" />
    </div>
  );
  const bancoBar = banco && (
    <ActCommandBar
      setStatusSlot={setStatusSlot}
      head={actHeadLine}
      setToolsSlot={setToolsSlot}
      structure={structurePanel}
    >
      {barInner}
    </ActCommandBar>
  );
  // The act's own commands (R5, G-812): out of the bar, entries of the open article's «Altre azioni» after its own.
  const actItems: MenuItem[] = [
    ...(hasRecitals(act.norma) ? [{ label: RECITALS_LABEL, icon: Quote, onSelect: () => openRecitals.current?.(), separatorBefore: true }] : []),
    ...(act.norma.urn ? [{ label: 'Esporta PDF della norma', icon: FileDown, onSelect: () => onViewPdf(act.norma.urn as string), separatorBefore: !hasRecitals(act.norma) }] : []),
    { label: "Rimuovi l'atto", icon: Trash2, danger: true, separatorBefore: !hasRecitals(act.norma) && !act.norma.urn, onSelect: () => removePracticeActWithUndo(practiceId, act.id) },
  ];

  // Not memoised: `bancoBar` is a new element every render, so a memo would be new every render too.
  const headSlots: ActHeadSlots | null = banco
    ? { status: statusSlot, headStatus: headStatusSlot, tools: toolsSlot, actItems, bar: hostedBar ? bancoBar : null, hostBar: setHostedBar }
    : null;
  return (
    <ActHeadSlotsContext.Provider value={headSlots}>
    {banco && <RecitalsOpener act={act.norma} openRef={openRecitals} />}
    <section
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
        // Read by an open row's reading toolbar (`--reading-toolbar-top`) and by the rows' scroll margin;
        // 0 on a phone, where the heading scrolls with the block, and in the index, which pins nothing.
        ['--practice-head' as string]: `${isDesktop && !isIndex ? headerHeight : 0}px`,
        // The panel and the index's entry are one piece of the passage between the views (L-62).
        ...(layout !== 'phone' ? { ['--vlx-vt' as string]: practiceTransitionName('practice-act', act.id) } : {}),
      }}
      aria-label={heading}
      data-layout={layout}
      // Found by the passage between the views (`practiceSwitch`) to give its heading the focus.
      data-act-id={act.id}
      // A section of the page (R3: one level of paper, the practice's): its title and a hairline. In the overview's grid
      // a panel (U2): a hairline box on the page's own ground, no shadow.
      className={cn('practice-act', isPanel && 'rounded-lg border border-slate-200 px-3 pb-2 dark:border-slate-800', layout !== 'phone' && PRACTICE_VT)}
    >
      {/* The sticky-row convention: opaque — the page's own ground —, over the rows it heads (and over an open
          row's sticky toolbar, which slides up under it as the row ends). */}
      {/* «Lettura pulita» (Luca 28-11): no head line of its own; its commands are the one row over the text (`bancoBar`). */}
      {!banco && <header
        ref={headerRef}
        // Pinned at the top of its column from `md`: the find window opens under it (`ReadingRow`).
        data-pinned-head
        className={cn(
          // One row: on a phone the title (wrapping) and «⋯», which holds Studio, Struttura and PDF (R3: the text
          // first; four 44 px buttons took a row of their own), from `md` the tools beside it. Sticky from `md`
          // only: on a phone, with an open row's toolbar pinned under it, the two took half the screen. In the index
          // it pins nothing: the acts are a few lines each, and their headings would stack.
          'practice-act-head relative flex items-start gap-1 border-slate-200 bg-slate-50 py-1 md:items-center md:gap-2 dark:border-slate-800 dark:bg-slate-950',
          // Lettura semplice (LC70): the one rule is under the status line and the selector, not here.
          !simple && 'border-b',
          isIndex ? 'md:py-1' : cn('md:sticky md:top-0 md:py-2', Z_INDEX.stickyHead),
        )}
      >
        {/* bare-button: the act's grip, dnd-kit's handle (its attributes and listeners), 44 px to grab. */}
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Sposta ${heading}`}
          // Lettura semplice (LC28): one act, nothing to reorder.
          // 44 px to grab on a computer too (LC86); its reach goes into the panel's margin, the grip where it was.
          className={cn(plain || inTabs ? 'hidden' : 'hidden md:flex', 'min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-300 hover:text-slate-500 md:-my-2 md:-ml-3 md:-mr-2 focus-visible:outline-none dark:text-slate-600')}
        >
          <GripVertical size={18} aria-hidden />
        </button>
        {/* In the overview the title gives way and the tools follow it, not the row's far end (U2). */}
        <div className={cn('min-w-0 flex-1 py-1', isPanel && 'md:flex-initial')}>
          {/* One act (LC68): the table's name, small, over the act's title; the act's head is the only one. */}
          {!isIndex && tableName}
          {/* The accordion pattern: the heading holds the toggle, its name is the act's own words. */}
          <h3 className="min-w-0">
            <div
              role="button"
              tabIndex={0}
              aria-expanded={!folded}
              onClick={toggleAct}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleAct();
                }
              }}
              // The act's title, in the reader's serif (R3): 22 px; 17 px in the index, a heading among its entries.
              className={cn(
                'flex min-h-[44px] min-w-0 cursor-pointer items-center gap-2 rounded-md font-serif font-medium leading-tight text-slate-900 md:min-h-0 dark:text-slate-50 focus-visible:outline-none ',
                isIndex ? 'text-[17px]' : 'text-[22px]',
              )}
            >
              {!plain && (
                <ChevronDown
                  size={16}
                  aria-hidden
                  className={cn('flex-shrink-0 text-slate-400 transition-transform', folded && '-rotate-90')}
                />
              )}
              {/* A cut act name says nothing: on a phone it wraps; on a computer, cut beside the tools or in the index, its
                  tooltip says it whole. */}
              <span title={isDesktop ? heading : undefined} className="min-w-0 break-words md:truncate">{heading}</span>
            </div>
          </h3>
          {/* On a phone only what the count does not say: the act's articles are its rows and its index, just below. The
              index says neither: its entries are the articles. */}
          {!isIndex && (
            <p className={cn(plain || inTabs ? 'ml-0' : 'ml-6', 'truncate text-sm text-slate-600 dark:text-slate-400', !formatNormaMeta(act.norma) && 'hidden md:block')}>
              {formatNormaMeta(act.norma, countArticles(act.articles))}
            </p>
          )}
        </div>
        {/* `mt-1` on a phone: «⋯» level with the title's 44 px line, not with the column's top; `-mr-3`: its 44 px reach
            into the page's margin, as every icon on the column's right edge (R3b). */}
        <div className={cn('-mr-3 mt-1 flex flex-shrink-0 items-center gap-1 md:mr-0 md:mt-0', !isPanel && 'ml-auto')}>
          {/* The tools in the overview; on a phone and in the index they are entries of «⋯» (below), not drawn at all. */}
          {navInHead && navigation('shrink-0')}
          {toolsShown && <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="quiet"
              onClick={() => openStudy(current)}
              disabled={studyLocked}
              title={current && studyLocked ? `Modalità studio: ${READ_ONLY_REASON}` : 'Modalità studio'}
              aria-label="Modalità studio"
              icon={<BookOpen size={16} aria-hidden />}
              className={cn(ACT_TOOL, 'practice-act-study')}
            >
              <span className="hidden lg:inline">Studio</span>
            </Button>
            {act.norma.urn && (
              <>
                <Button
                  type="button"
                  variant="quiet"
                  onClick={toggleStructure}
                  aria-label="Struttura della norma"
                  // It opens a space (the index): expanded, not pressed (R3b).
                  aria-expanded={structureOpen}
                  aria-controls={structureId}
                  icon={<GitBranch size={16} aria-hidden />}
                  className={cn(ACT_TOOL, 'practice-act-structure aria-expanded:bg-ink-300/70 aria-expanded:text-slate-900 dark:aria-expanded:bg-ink-700/60 dark:aria-expanded:text-white')}
                >
                  {/* Its name, loading or not (LC86): the tree's arrival shows in the space it opens. */}
                  <span className="hidden lg:inline">Struttura</span>
                </Button>
                <Button
                  type="button"
                  variant="quiet"
                  onClick={() => onViewPdf(act.norma.urn as string)}
                  aria-label="Esporta PDF della norma"
                  icon={<FileDown size={16} aria-hidden />}
                  className={ACT_TOOL}
                >
                  <span className="hidden lg:inline">PDF</span>
                </Button>
              </>
            )}
            <RecitalsCommand act={act.norma} className={ACT_TOOL} />
          </div>}
          {!toolsShown && <RecitalsCommand act={act.norma} compact={isDesktop ? 'sm' : 'lg'} className="shrink-0" />}
          <MenuButton
            label={`Azioni su ${heading}`}
            triggerClassName={ACT_MENU}
            items={[
              ...(toolsShown ? [] : [
                {
                  label: 'Modalità studio',
                  icon: BookOpen,
                  onSelect: () => openStudy(current),
                  disabled: studyLocked,
                  description: current && studyLocked ? READ_ONLY_REASON : undefined,
                },
                ...(act.norma.urn ? [
                  // In the «lettura pulita» the structure is a button of the head (Luca 28-11), not an entry here.
                  { label: 'Struttura della norma', icon: GitBranch, onSelect: toggleStructure },
                  { label: 'Esporta PDF della norma', icon: FileDown, onSelect: () => onViewPdf(act.norma.urn as string) },
                ] : []),
              ]),
              hostDossier && dossierIds.length > 0
                ? {
                  label: 'Togli dalla pratica', icon: FolderMinus, danger: true, separatorBefore: commandsAbove,
                  onSelect: () => removeFromDossierAndTable(hostDossier.id, dossierIds, dossierIds.length === 1
                    ? 'Articolo tolto dalla pratica' : `${dossierIds.length} articoli tolti dalla pratica`, hostDossier.onTrashChanged),
                }
                : { label: "Rimuovi l'atto", icon: Trash2, danger: true, separatorBefore: commandsAbove, onSelect: () => removePracticeActWithUndo(practiceId, act.id) },
              ...practiceItems,
            ]}
          >
            <MoreHorizontal size={18} aria-hidden />
          </MenuButton>
        </div>
      </header>}

      {!hostedBar && bancoBar}

      {/* The index (LC77): in the card, under its heading, pushing the rows down; it does not close on a pick. Outside
          the folded part: a folded act still opens its structure. */}
      {!banco && structurePanel}

      {!folded && isIndex && (
        <div className="py-1">
          {shownArticles.length > 0 && (
            <ul aria-label={`Articoli sul tavolo di ${heading}`} className="space-y-0.5">
              {shownArticles.map((article) => (
                <PracticeArticleEntry key={practiceArticleKey(article)} practiceId={practiceId} actId={act.id} article={article} />
              ))}
            </ul>
          )}
          {loadingArticle && (
            <span role="status" aria-live="polite" className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <Loader2 size={12} aria-hidden className="animate-spin text-primary-600 dark:text-primary-400" />
              Caricamento…
            </span>
          )}
          {act.articles.length === 0 && !loadingArticle && act.norma.urn && (
            <Button type="button" variant="quiet" onClick={toggleStructure} icon={<Plus size={13} aria-hidden />} className="gap-1.5 px-2">
              Scegli un articolo dalla struttura
            </Button>
          )}
        </div>
      )}

      {!folded && !isIndex && (
        <div className="py-1">
          {/* The index on top (D3): one chip per row, then the act's arrows. */}
          {/* Lettura semplice (LC70): no line of its own; the selector and the loading are in the status line. */}
          {!simple && !banco && ((act.articles.length > 1 && !hostDossier) || loadingArticle || (showNavigation && !navInHead)) && (
            // On a phone one row: the chips scroll sideways beside the arrows (R3: two rows of chips came before the text).
            // The arrows first, the left arrow's glyph on the text's edge (LC68: no empty half row before them).
            <div data-banco-bar="" className="flex items-center gap-x-3 gap-y-1 py-1 md:flex-wrap md:py-1.5">
              {barInner}
            </div>
          )}

          {act.articles.length === 0 && !loadingArticle && (
            <div className="flex flex-col items-center gap-1 px-6 py-8 text-center text-slate-600 dark:text-slate-400">
              <p className="text-sm font-medium">Scegli un articolo dall'indice</p>
              {act.norma.urn && (
                <Button type="button" variant="quiet" onClick={toggleStructure} icon={<Plus size={13} aria-hidden />} className="mt-1 gap-1.5 px-2">
                  Apri la struttura
                </Button>
              )}
            </div>
          )}

          {/* A5 (Luca 26-11): in a search's overview, an act with several articles reads one at a time, the one chosen in
              the chips above (the last opened); the others wait in the chips, not stacked under it. */}
          {shownArticles.filter((article) => !oneAtATime || article === current).map((article) => {
            const key = practiceArticleKey(article);
            const { numero_articolo: numero, allegato } = article.norma_data;
            return (
              <PracticeArticleRow
                key={key}
                practiceId={practiceId}
                actId={act.id}
                article={article}
                onCrossReference={onCrossReference}
                onOpenStudyMode={() => openStudy(article)}
                statusEnd={statusEnd}
                rubrica={rubricaOf(article.norma_data)}
                solo={banco}
                annexSuggestion={annexes && openKeys.includes(key) ? (
                  <AnnexSuggestion
                    className="mb-3"
                    articleNumber={numero}
                    currentAnnex={allegato || null}
                    annexes={annexes}
                    onSwitchAnnex={async (annexNumber): Promise<string | null> => {
                      // Already on the table: reveal it, no request (T2).
                      const wanted = annexNumber ? `all${annexNumber}:${numero}` : numero;
                      if (revealPracticeArticle(practiceId, act.id, wanted)) return numero;
                      const found = await handleAnnexSelect(annexNumber, numero);
                      if (found) revealPracticeArticle(practiceId, act.id, annexNumber ? `all${annexNumber}:${found}` : found);
                      return found;
                    }}
                  />
                ) : undefined}
              />
            );
          })}
        </div>
      )}

      {/* Mounted only with an article in hand: StudyMode dereferences it, and an act opened from the
          index has none until the first pick. */}
      {studyArticle && (
        <StudyMode
          isOpen={studyKey !== null}
          onClose={() => setStudyKey(null)}
          article={studyArticle}
          articles={studyRows}
          onNavigate={(articleId) => {
            const hit = findPracticeArticle({ ...act, articles: studyRows }, articleId);
            if (hit) setStudyKey(practiceArticleKey(hit));
          }}
          normaLabel={heading}
          allArticleIds={allArticleIds}
          onLoadArticle={(number) => openArticle(number)}
        />
      )}
    </section>
    </ActHeadSlotsContext.Provider>
  );
}

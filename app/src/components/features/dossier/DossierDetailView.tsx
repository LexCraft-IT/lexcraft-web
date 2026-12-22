import { lazy, Suspense, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { loadAssistantFeatures } from '../../../store/assistantProposals';
import { CurrentDossierContext } from './currentDossier';
import {
  Trash2,
  Download,
  Search,
  Edit2,
  Share2,
  FileJson,
  TreeDeciduous,
  Star,
  StickyNote,
  Plus,
  History,
  ArrowLeftRight,
  MoreHorizontal,
  ChevronDown,
  CalendarPlus,
  Upload,
} from 'lucide-react';
import { AttributionChip } from '../bulletin/AttributionChip';
import { useNavigate } from 'react-router-dom';
import { appStore, useAppStore } from '../../../store/useAppStore';
import { EmptyState } from '../../ui/EmptyState';
import type { Dossier, DossierItem, DossierKind } from '../../../types';
import {
  formatTimestampLong, encodeDossierShare, shareableDossier,
} from './dossierUtils';
import { countsLine, layoutDossier } from './dossierLayout';
import { DossierMeasuresSection } from './DossierMeasuresSection';
import { provvedimentoCitationOf } from '../../../utils/measureItem';
import { deleteDossierWithUndo } from './deleteDossierWithUndo';
import { showUndoToast } from '../../../hooks/useUndoableAction';
import { removeItemsWithUndo } from './removeItemsWithUndo';
import { DossierNotesSection } from './DossierNotesSection';
import { buildPdfBlocks, countMarksUnavailable, countUnavailable, loadDossierDecisions, loadDossierTexts, pdfCountsLine, writeDossierPdf } from './dossierPdf';
import { loadPdfMarks } from './dossierPdfMarks';
import { DossierPdfDialog, type DossierPdfOptions } from './DossierPdfDialog';
import { lastActTitle, resolveBlockUrn } from './useActDetails';
import { fetchActRubriche } from '../../../utils/actStructureCache';
import { MenuButton } from '../../ui/MenuButton';
import { IconButton } from '../../ui/IconButton';
import { Tooltip } from '../../ui/Tooltip';
import { panelEntrance, PANEL_ENTRANCE_TIMING } from '../../ui/segmentedTabsMotion';
import { DossierRecentlyRemoved } from './DossierRecentlyRemoved';
import { DossierAttiPanel } from '../atti/DossierAttiPanel';
import { DossierReadingView } from './DossierReadingView';
import { FontiToolbar } from './FontiToolbar';
import { FontiToolsContext, matchesQuery, type FontiTools } from '../practice/fontiTools';
import { removeFromDossierAndTable } from '../practice/inDossier';
import { DossierTasksPanel } from '../planner/DossierTasksPanel';
import { DeadlineCard } from '../../../features/deadlines/DeadlineCard';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { PageTabs } from '../../ui/PageTabs';
import { useInDesktopApp } from '../../../hooks/useInDesktopApp';
import { useChosenTabInView } from '../../ui/useChosenTabInView';
import { scrollParentOf } from '../practice/practiceView';
import { DossierChronology } from './DossierChronology';
import type { ChronologyEntry } from './chronology';

const VIEW_PANEL = 'dossier-view';
type DossierView = 'fonti' | 'atti' | 'compiti' | 'cronologia' | WorkSection;
import type { useTrash } from './useTrash';
import { EditDossierPanel } from './EditDossierPanel';
import { DossierVersionsCompare } from './DossierVersionsCompare';
import { kindLabel } from './dossierKinds';
import { DossierForumActions } from './DossierForumActions';
import { PublishDossierDialog } from './PublishDossierDialog';
import { TreeNavigatorModal } from './TreeNavigatorModal';
import { AddNoteModal } from './AddNoteModal';
import { saveBlob } from '../../../utils/saveBlob';
import { dossierService, type DossierSnapshotApi } from '../../../services/dossierService';
import { tagLabel } from '../../../utils/tagLabel';
import { cn } from '../../../lib/utils';
import { PageFrame } from '../../layout/PageFrame';
import { sectionOfDossierKind } from '../../../features/sections/useSection';
import { HEADER_BUTTON, HEADER_ICON_BUTTON } from './dossierStyles';
import { QUADRO_HEADING } from '../work/workStyles';
import { buttonClassName } from '../../ui/buttonStyles';
import { PILL_RADIUS } from '../../ui/controlStyles';
import { TaskDialog } from '../planner/TaskDialog';
import { Button } from '../../ui/Button';
import { BackLink } from '../../ui/BackLink';
import { WORK_FOLDED_VIEWS, WORK_SECTIONS, workSectionOf, type WorkSection } from '../work/workLabels';
import { WriteError } from '../work/WorkRegisterParts';
import { useDossierWork } from '../work/useDossierWork';
import { useDossierWords } from '../../../hooks/useDossierWords';

// Work's pieces of the page (the desktop app's): loaded only once there is a practice to draw, so the web never fetches them.
const PracticeHead = lazy(() => import('../work/PracticeHead').then(m => ({ default: m.PracticeHead })));
const PracticeEyebrow = lazy(() => import('../work/PracticeHead').then(m => ({ default: m.PracticeEyebrow })));
const WorkPracticeSection = lazy(() => import('../work/WorkPracticePage').then(m => ({ default: m.WorkPracticeSection })));

type ToastType = 'success' | 'error' | 'info';

interface Props {
  dossier: Dossier;
  onBack: () => void;
  showToast: (message: string, type?: ToastType) => void;
  /** The page's trash: this dossier's entries show at the bottom. */
  trash?: ReturnType<typeof useTrash>;
}

/** Above this many articles an import from the act's index waits for the notification's «Annulla» (K1a). */
const BULK_IMPORT_WAIT = 100;

export function DossierDetailView({ dossier, onBack, showToast, trash }: Props) {
  // A dossier di studio on the web, a practice in the app (`constants/dossierWords.ts`).
  const words = useDossierWords();
  const {
    dossiers,
    updateDossier,
    toggleDossierPin,
    moveToDossier,
    addToDossier,
    addNoteToDossier,
    refreshDossier,
  } = useAppStore();
  const navigate = useNavigate();
  // With windows beside the table the page takes the full frame: they keep a readable width each and share what is
  // there (the frame's 66 rem held two of them to half a window at 1920 px).
  const windowsBeside = useAppStore((state) => state.practices.some((practice) => practice.dossierId === dossier.id && practice.beside.length > 0));
  // The dossier's Work practice, where Work is and the dossier has one (else null: the page is the dossier's alone).
  const work = useDossierWork(dossier.id);

  // The view shown (LC21): the sources, or the dossier's tasks.
  // `?vista=atti`: the way back from an act lands on the dossier's acts.
  const viewTop = useRef<HTMLDivElement>(null);
  /** A new view starts under the tabs: scrolled past them, the scroller goes back to where they stick; above, it stays. */
  const chooseView = (next: DossierView) => {
    const mark = viewTop.current;
    const scroller = mark ? scrollParentOf(mark) : null;
    const stuckAt = mark && scroller ? mark.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop : null;
    setView(next);
    if (scroller && stuckAt !== null && scroller.scrollTop > stuckAt) scroller.scrollTop = stuckAt;
  };
  // `?vista=atti` opens on the acts; `?vista=lettura` (LC54), the reading, is «Fonti» now (LC86); `?vista=compiti`, and
  // Work's sections (`quadro`, `procedimenti`), are where the old practice's address leads; `?vista=diario` (the diary is
  // in «Cronologia» since W2) is read as «Cronologia». With no `vista` the page opens on its first tab: «Quadro» in the
  // desktop app, where a dossier is a practice (R9), «Fonti» on the web.
  const inApp = useInDesktopApp();
  // Null until a tab is chosen or the address names one: the first tab is worked out at each render, so the surface's
  // answer arriving after the first draw still opens a practice on «Quadro».
  const [chosenView, setView] = useState<DossierView | null>(() => {
    const vista = new URLSearchParams(window.location.search).get('vista');
    if (vista === null) return null;
    if (vista === 'diario') return WORK_FOLDED_VIEWS.diario;
    // `?vista=tempo|addebiti`, the two tabs «Contabilità» took in (T169), open it; `?vista=parti` opens «Quadro» (R9).
    return vista === 'atti' || vista === 'compiti' || vista === 'cronologia' ? vista : workSectionOf(vista) ?? 'fonti';
  });
  const askedView: DossierView = chosenView ?? (inApp ? 'quadro' : 'fonti');
  // W2: with a practice the dossier's «Compiti» are in «Quadro», not a tab: asked for (an old address), «Quadro» is
  // shown, and waited for while the practice is read, as Work's sections are; with none, «Compiti» as before.
  const asked: DossierView = askedView === 'compiti' && (work.card || work.pending) ? WORK_FOLDED_VIEWS.compiti : askedView;
  // A section of Work waits for its practice (and shows no tab where there is none). While the practice is still being
  // read the page stays on the section the address asked for, empty, so it opens already there — never «Fonti» first
  // and then a change; once the read says there is no practice, «Fonti» (or «Compiti», when that was asked).
  const workSection = WORK_SECTIONS.find((section) => section.id === asked)?.id;
  const studio = dossier.kind === 'studio';
  const view: DossierView =
    workSection && !work.card && !work.pending ? (askedView === 'compiti' ? 'compiti' : 'fonti')
    // A study dossier has no «Cronologia» (an address left from a practice: `DossierPage` keeps the query).
    : asked === 'cronologia' && studio ? 'fonti'
    : asked;
  // The tabs, in their order (one list for the row and the entrance's direction). R9, G-792: a practice has seven, in
  // the order of the work — «Quadro» (its terms, tasks and parties), «Procedimenti», «Atti» (the product), «Documenti»
  // (the material), «Fonti», «Diario» (its diary, then the dated facts of its sources), «Contabilità»; a dossier with
  // no practice has its own four.
  // While the practice is read the row is the practice's where one is expected — a section of Work was asked, or the
  // page is in the desktop app, where a dossier is a practice —, so the dossier's four tabs are never drawn first.
  const workTabs = !!work.card || (work.pending && (!!workSection || inApp));
  // In the desktop app, while the practice is read the head keeps its place empty: never the dossier's line of facts and
  // its row of buttons first and the practice's head after. On the web the dossier's head is drawn at once.
  const awaitingPractice = inApp && !work.card && work.pending;
  const chronologyTab: DossierView[] = studio ? [] : ['cronologia'];
  const tabOrder: ReadonlyArray<DossierView> = workTabs
    ? ['quadro', 'procedimenti', 'atti', 'documenti', 'fonti', ...chronologyTab, 'contabilita']
    : ['fonti', 'atti', 'compiti', ...chronologyTab];
  // Work's tabs come once its card is read: the chosen one is looked for again then.
  const tabStrip = useChosenTabInView<HTMLDivElement>(`${view}|${work.card ? 'work' : ''}`);
  // The panel's entrance at each change of tab: the one `SegmentedTabs` plays (`panelEntrance`), the way the choice moved.
  // The panels stay mounted and hidden, so the animation starts as the shown one stops being `hidden`; none on the first drawing.
  const [shownView, setShownView] = useState({ value: view, direction: 0, changed: false });
  if (shownView.value !== view) {
    setShownView({ value: view, direction: Math.sign(tabOrder.indexOf(view) - tabOrder.indexOf(shownView.value)), changed: true });
  }
  const entrance = (id: DossierView) => (id === view ? panelEntrance(shownView.direction, shownView.changed) : '');
  const entranceStyle = shownView.changed ? PANEL_ENTRANCE_TIMING : undefined;
  const [attiCount, setAttiCount] = useState<number | null>(null);
  // «Cronologia»'s «Apri nella pratica» (LC137): the entry to bring into view once «Fonti» is shown.
  const [openEntry, setOpenEntry] = useState<ChronologyEntry | null>(null);
  const [editing, setEditing] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [selecting, setSelecting] = useState(false);
  // undefined = closed; null = open on a blank form; an act = open on that act's index.
  const [treeNavigatorAct, setTreeNavigatorAct] = useState<{ tipo_atto: string; numero_atto: string; data: string } | null | undefined>(undefined);
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  // The note being written: about the dossier (no article), or about one article.
  const [noteTarget, setNoteTarget] = useState<{ aboutItemId?: string; heading: string } | null>(null);
  const [snapshots, setSnapshots] = useState<DossierSnapshotApi[]>([]);
  const [snapshotBusy, setSnapshotBusy] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ done: number; total: number } | null>(null);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // «Aggiungi» → «Udienza o termine», with a practice: the Agenda's own window open on an event, this practice chosen.
  const [addingImpegno, setAddingImpegno] = useState(false);

  // D7b: the flag again as the page mounts (it may have been switched since the app started); no polling.
  useEffect(() => { void loadAssistantFeatures(); }, []);

  // Hydrate the snapshot list, or the "• N snapshot" counter reads 0 after a
  // reload even when rows exist. Logged on failure, never hidden (gotcha 18).
  useEffect(() => {
    let cancelled = false;
    dossierService.getSnapshots(dossier.id)
      .then(list => { if (!cancelled) setSnapshots(list); })
      .catch(err => console.error('Failed to load dossier snapshots:', err));
    return () => { cancelled = true; };
  }, [dossier.id]);

  const fullLayout = useMemo(() => layoutDossier(dossier.items), [dossier.items]);
  // What it holds, in one line, as the list's card says it (S7c).
  const dossierCounts = countsLine(dossier.items);

  // A note is its own row in «Fonti»; a note about an article is read in the article's row, a decision in its own.
  useEffect(() => {
    if (view !== 'fonti' || !openEntry) return;
    // Two queries: jsdom's selector engine misses the second half of the list.
    const rows = (id: string) => document.querySelector<HTMLElement>(`[data-dossier-entry="${CSS.escape(id)}"]`)
      ?? document.querySelector<HTMLElement>(`[data-dossier-entries~="${CSS.escape(id)}"]`);
    const own = rows(openEntry.id);
    const row = own ?? (openEntry.aboutItemId ? rows(openEntry.aboutItemId) : null);
    setOpenEntry(null);
    if (!row) return;
    // A note about an article is read in the article's open row: opened as any row opens (`setRowOpen`).
    if (!own && row.dataset.practiceRow) appStore.getState().setRowOpen(row.dataset.practiceRow, true);
    row.scrollIntoView({ block: 'start' });
    // The row's toggle, else the row itself: never its first button, which on a note is «Rimuovi nota».
    const target = row.querySelector<HTMLElement>('[aria-expanded]') ?? row;
    if (target === row && !row.hasAttribute('tabindex')) row.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, [view, openEntry]);

  // «Fonti»'s filter and selection (LC88), handed to the reading's rows through `FontiToolsContext`.
  const query = itemSearchQuery.trim().toLowerCase();
  const shownNotes = useMemo(
    () => fullLayout.notes.filter((note) => matchesQuery(query, note.data)),
    [fullLayout.notes, query],
  );
  const shownMeasures = useMemo(
    () => fullLayout.measures.filter((item) => matchesQuery(query, provvedimentoCitationOf(item.data))),
    [fullLayout.measures, query],
  );
  // One rule for every count (LC88): the dossier's entries, as the tab «Fonti» and the header count them; «N di M» is
  // the entries the filter shows of all of them. A row only on the table («Non nella pratica») counts for nothing.
  const [shownByGroup, setShownByGroup] = useState<Record<string, string[]>>({});
  const reportRows = useCallback((group: string, ids: string[]) => setShownByGroup((prev) => (
    (prev[group] ?? []).join('|') === ids.join('|') ? prev : { ...prev, [group]: ids }
  )), []);
  const shownRows = new Set([...Object.values(shownByGroup).flat(), ...shownNotes.map((n) => n.id), ...shownMeasures.map((m) => m.id)])
    .size;
  const totalRows = dossier.items.length;
  const clearFilter = useCallback(() => setItemSearchQuery(''), []);
  const filterRef = useRef<HTMLInputElement>(null);
  const toggleSelection = useCallback((ids: string[]) => setSelectedItems((prev) => {
    const next = new Set(prev);
    if (ids.every((id) => next.has(id))) ids.forEach((id) => next.delete(id));
    else ids.forEach((id) => next.add(id));
    return next;
  }), []);
  const fontiTools = useMemo<FontiTools>(() => ({
    query, selecting, selected: selectedItems, toggle: toggleSelection, report: reportRows, clear: clearFilter,
  }), [query, selecting, selectedItems, toggleSelection, reportRows, clearFilter]);
  // A gesture that reveals a row (a cited norm, a reference, the act's arrows or structure) must find it drawn: the
  // filter that would hide it is emptied, as the old list's search was.
  useEffect(() => appStore.subscribe((state, prev) => {
    const reveal = state.pendingReveal;
    if (!reveal || reveal === prev.pendingReveal) return;
    if (state.practices.some((p) => p.id === reveal.practiceId && p.dossierId === dossier.id)) setItemSearchQuery('');
  }), [dossier.id]);
  const stopSelecting = () => {
    setSelecting(false);
    setSelectedItems(new Set());
  };

  const clearSelection = () => setSelectedItems(new Set());

  // Removing goes to the trash for 30 days, with «Annulla» for 5 s (question 181); the page's trash is
  // read again so «Rimossi di recente» and «Cestino» count it.
  const trashChanged = trash ? () => void trash.reload() : undefined;

  const handleRemoveSingle = (item: DossierItem) => {
    removeItemsWithUndo(dossier.id, [item.id], 'Elemento rimosso', trashChanged);
  };

  // No confirmation: the entries go to the trash and the notification's «Annulla» puts them back (K1a).
  const deleteSelection = () => {
    if (selectedItems.size === 0) return;
    const ids = dossier.items.filter((i) => selectedItems.has(i.id)).map((i) => i.id);
    clearSelection();
    if (ids.length === 0) return;
    // Their rows leave the table too once «Annulla» is out of time (LC88).
    removeFromDossierAndTable(dossier.id, ids, ids.length === 1 ? 'Elemento rimosso' : `${ids.length} elementi rimossi`, trashChanged);
  };

  const handleMoveToDossier = (targetDossierId: string) => {
    const ids = dossier.items.filter((i) => selectedItems.has(i.id)).map((i) => i.id);
    if (ids.length === 0) return;
    const target = dossiers.find((d) => d.id === targetDossierId);
    moveToDossier(dossier.id, targetDossierId, ids);
    clearSelection();
    showToast(`${ids.length === 1 ? '1 elemento spostato' : `${ids.length} elementi spostati`} in «${target?.title ?? words.another}»`, 'success');
  };

  const exportDossierJSON = () => {
    const data = JSON.stringify(shareableDossier(dossier), null, 2);
    saveBlob(new Blob([data], { type: 'application/json' }), `${dossier.title.replace(/[^a-z0-9]/gi, '_')}.json`);
  };

  const copyShareLink = async () => {
    let shareUrl: string;
    try {
      shareUrl = `${window.location.origin}/dossier?import=${encodeDossierShare(dossier)}`;
    } catch (e) {
      console.error('Failed to build share link:', e);
      showToast(`Impossibile creare il link di condivisione di ${words.this}. Puoi esportar${words.it} in JSON.`, 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link di condivisione copiato negli appunti', 'success');
    } catch {
      showToast('Impossibile copiare il link', 'error');
    }
  };

  // Every note of a dossier takes the notes route, the one Claude's notes take too.
  const handleAddNote = async (text: string): Promise<boolean> => {
    if (!noteTarget) return false;
    const saved = await addNoteToDossier(dossier.id, text, noteTarget.aboutItemId);
    if (saved) showToast(noteTarget.aboutItemId ? "Nota aggiunta all'articolo" : `Nota aggiunta ${words.toThe}`, 'success');
    return saved;
  };

  const handleTreeImport = (
    articles: { numero: string; urn?: string }[],
    normInfo: { tipo_atto: string; data: string; numero_atto: string },
  ) => {
    // Many articles at once («seleziona tutti» on a code is most often a slip, and floods the dossier): no question
    // first, but nothing written until the notification's time is out — «Annulla» leaves the dossier as it was (K1a).
    if (articles.length > BULK_IMPORT_WAIT) {
      // Nothing is written yet: leaving the page (or reloading it) would lose the import, so the browser asks first.
      // The notification's time stops while the tab is hidden, so the import waits for the user to come back.
      const warn = (event: BeforeUnloadEvent) => event.preventDefault();
      window.addEventListener('beforeunload', warn);
      void showUndoToast({ action: () => undefined, undo: () => {}, message: `${articles.length} articoli verranno importati ${words.inThe}` }).then((stands) => {
        window.removeEventListener('beforeunload', warn);
        if (!stands) return;
        // The dossier deleted meanwhile (it is in the trash): nothing to write into.
        if (!appStore.getState().dossiers.some((d) => d.id === dossier.id)) {
          appStore.getState().pushSyncError(`Nessun articolo importato: ${words.gone(dossier.title)}.`);
          return;
        }
        importArticles(articles, normInfo);
      });
      return;
    }
    importArticles(articles, normInfo);
  };

  const importArticles = (
    articles: { numero: string; urn?: string }[],
    normInfo: { tipo_atto: string; data: string; numero_atto: string },
  ) => {
    articles.forEach((art) => {
      addToDossier(dossier.id, {
        tipo_atto: normInfo.tipo_atto,
        data: normInfo.data,
        numero_atto: normInfo.numero_atto,
        numero_articolo: art.numero,
        urn: art.urn,
      }, 'norma');
    });
    if (articles.length > 0) {
      showToast(
        articles.length === 1
          ? `1 articolo importato ${words.inThe}`
          : `${articles.length} articoli importati ${words.inThe}`,
        'success',
      );
    }
  };

  // The PDF as the page is: notes, then each act once with its articles and
  // every text, fetched like the reader's (spec §9), then the chosen decisions. Titles come from the
  // session cache the act blocks already filled. `options` is what the export dialog asked for.
  const handleExportPdf = async ({ excerpts, decisionIds }: DossierPdfOptions) => {
    if (pdfProgress) return;
    setPdfProgress({ done: 0, total: 0 });
    try {
      const chosen = new Set(decisionIds);
      // Texts and decisions load side by side; one count covers both for the dialog.
      const counts = { texts: { done: 0, total: 0 }, decisions: { done: 0, total: 0 } };
      const report = () => setPdfProgress({
        done: counts.texts.done + counts.decisions.done,
        total: counts.texts.total + counts.decisions.total,
      });
      const [texts, decisions, marks] = await Promise.all([
        loadDossierTexts(dossier.items, (done, total) => { counts.texts = { done, total }; report(); }),
        loadDossierDecisions(dossier.items, chosen, (done, total) => { counts.decisions = { done, total }; report(); }),
        loadPdfMarks(dossier.items, { articles: excerpts, decisionIds: chosen }),
      ]);
      const titles = new Map<string, string | null>();
      await Promise.all(fullLayout.acts.map(async (block) => {
        if (block.isCode) return;
        // The same act as the block on screen, resolved when no item has a URN.
        const answer = await resolveBlockUrn(block)
          .then((urn) => fetchActRubriche(urn))
          .catch((err: unknown) => {
            console.error('PDF: act title unavailable for', block.heading, err);
            return null;
          });
        // A source that fails now keeps the title the block shows.
        titles.set(block.key, answer?.title?.trim() || lastActTitle(block.key));
      }));
      const blocks = buildPdfBlocks(dossier.items, texts, titles, { excerpts, marks, decisions });

      const doc = await writeDossierPdf(
        { title: dossier.title, description: dossier.description, tags: dossier.tags, countsLine: pdfCountsLine(dossier.items, chosen), exportedOn: new Date().toLocaleDateString('it-IT') },
        blocks,
      );
      doc.save(`${dossier.title.replace(/[^a-z0-9]/gi, '_')}.pdf`);
      setPdfDialogOpen(false);
      const missing = countUnavailable(blocks);
      const unmarked = countMarksUnavailable(blocks);
      const gaps = [
        ...(missing > 0 ? [missing === 1 ? '1 testo non disponibile' : `${missing} testi non disponibili`] : []),
        ...(unmarked > 0 ? [unmarked === 1 ? 'evidenziazioni e note di 1 testo non disponibili' : `evidenziazioni e note di ${unmarked} testi non disponibili`] : []),
      ];
      if (gaps.length > 0) showToast(`PDF salvato: ${gaps.join('; ')}`, 'info');
    } catch (err) {
      console.error('Failed to export the dossier PDF:', err);
      showToast(`Impossibile creare il PDF ${words.of}`, 'error');
    } finally {
      setPdfProgress(null);
    }
  };

  const handleCreateSnapshot = async () => {
    setSnapshotBusy(true);
    try {
      const snapshot = await dossierService.createSnapshot(dossier.id, `Verifica ${new Date().toLocaleDateString('it-IT')}`);
      setSnapshots(previous => [snapshot, ...previous.filter(item => item.id !== snapshot.id)]);
      showToast(snapshot.unchanged ? 'Nessuna modifica: snapshot già aggiornato' : `Snapshot v${snapshot.version} salvato`, 'success');
    } catch {
      showToast(`Impossibile salvare lo snapshot ${words.of}`, 'error');
    } finally {
      setSnapshotBusy(false);
    }
  };

  const handleUpdateDossier = (title: string, description: string, tags: string[], kind: DossierKind) => {
    updateDossier(dossier.id, { title, description, tags, kind });
  };

  // The header's actions in one row (D3), with `Button`'s heights (LC106). A label never wraps inside its
  // button (D3b): when the window is narrow the row wraps, as a row. Only on the buttons: their menus wrap their items.
  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      <MenuButton
        label="Aggiungi"
        align="left"
        triggerClassName={HEADER_BUTTON}
        items={[
          { label: 'Articoli da una norma', icon: TreeDeciduous, onSelect: () => setTreeNavigatorAct(null) },
          { label: 'Nota', icon: StickyNote, onSelect: () => setNoteTarget({ heading: `Aggiungi una nota ${words.toThe}` }) },
          { label: 'Cerca un articolo', icon: Search, onSelect: () => navigate('/') },
        ]}
      >
        <Plus size={16} aria-hidden />
        <span className="hidden sm:inline">Aggiungi</span>
      </MenuButton>
      <MenuButton
        label="Esporta"
        align="left"
        triggerClassName={HEADER_BUTTON}
        items={[
          { label: 'PDF', icon: Download, onSelect: () => setPdfDialogOpen(true), disabled: !!pdfProgress },
          { label: 'Copia link di condivisione', icon: Share2, onSelect: () => void copyShareLink() },
          { label: 'JSON', icon: FileJson, onSelect: exportDossierJSON },
          { label: snapshotBusy ? 'Salvo lo snapshot…' : 'Salva snapshot', icon: History, onSelect: () => void handleCreateSnapshot(), disabled: snapshotBusy },
        ]}
      >
        <Download size={16} aria-hidden />
        <span className="hidden sm:inline">Esporta</span>
      </MenuButton>
      <DossierForumActions dossier={dossier} showToast={showToast} buttonClassName={HEADER_BUTTON} onPublish={() => setPublishing(true)} publishOpen={publishing} />
      {/* Four icon buttons in place of «⋯» (Luca, 4 Dec): few commands never hide behind a menu. */}
      <Tooltip content="Modifica">
        <IconButton variant="secondary" aria-label="Modifica" icon={<Edit2 aria-hidden />} onClick={() => setEditing(true)} className={HEADER_ICON_BUTTON} />
      </Tooltip>
      {/* Comparing is not exporting (LC121, the consultant on #678): with the dossier's own actions. */}
      <Tooltip content="Confronta versioni">
        <IconButton variant="secondary" aria-label="Confronta versioni" icon={<ArrowLeftRight aria-hidden />} onClick={() => setComparing(true)} className={HEADER_ICON_BUTTON} />
      </Tooltip>
      <Tooltip content="Preferiti">
        <IconButton
          variant="secondary"
          aria-label="Preferiti"
          aria-pressed={!!dossier.isPinned}
          icon={<Star aria-hidden className={dossier.isPinned ? 'fill-current' : undefined} />}
          onClick={() => toggleDossierPin(dossier.id)}
          className={HEADER_ICON_BUTTON}
        />
      </Tooltip>
      {/* With a Work practice the dossier is not deleted (the core answers 409): the trash takes the practice's place. */}
      <Tooltip content="Sposta nel cestino">
        <IconButton
          variant="secondary"
          aria-label="Sposta nel cestino"
          icon={<Trash2 aria-hidden />}
          disabled={work.card ? work.trashBusy : false}
          className={cn(HEADER_ICON_BUTTON, 'text-red-700 dark:text-red-400')}
          onClick={() => {
            if (work.card) { void work.trash(); return; }
            // No confirmation: the dossier goes to the trash and the notification's «Annulla» restores it (K1a).
            deleteDossierWithUndo(dossier, trashChanged);
            onBack();
          }}
        />
      </Tooltip>
    </div>
  );

  // R9: a practice's head has one full button, «Aggiungi», and the rest in «Altre azioni» — seven controls in a row said
  // nothing of which is the main one. The Forum's state menu shows beside them only once the practice is published.
  const practiceActions = work.card && (
    <>
      {dossier.published && (
        <DossierForumActions dossier={dossier} showToast={showToast} buttonClassName={HEADER_BUTTON} onPublish={() => setPublishing(true)} publishOpen={publishing} />
      )}
      <MenuButton
        label="Aggiungi"
        align="right"
        triggerClassName={cn(buttonClassName('primary'), 'min-w-11 whitespace-nowrap')}
        items={[
          // G-806: a task is added from the Quadro's quick field alone; what is added here is an event.
          { label: 'Udienza o termine', icon: CalendarPlus, onSelect: () => setAddingImpegno(true) },
          { label: 'Articoli da una norma', icon: TreeDeciduous, separatorBefore: true, onSelect: () => setTreeNavigatorAct(null) },
          { label: 'Nota', icon: StickyNote, onSelect: () => setNoteTarget({ heading: `Aggiungi una nota ${words.toThe}` }) },
          { label: 'Cerca un articolo', icon: Search, onSelect: () => navigate('/') },
        ]}
      >
        <Plus size={16} aria-hidden />
        Aggiungi
        <ChevronDown size={14} aria-hidden />
      </MenuButton>
      <MenuButton
        label={`Altre azioni ${words.on}`}
        align="right"
        triggerClassName={HEADER_ICON_BUTTON}
        items={[
          { label: 'Modifica', icon: Edit2, onSelect: () => setEditing(true) },
          { label: dossier.isPinned ? 'Togli dai preferiti' : 'Aggiungi ai preferiti', icon: Star, onSelect: () => toggleDossierPin(dossier.id) },
          { label: 'Confronta versioni', icon: ArrowLeftRight, onSelect: () => setComparing(true) },
          { label: 'Esporta in PDF', icon: Download, separatorBefore: true, onSelect: () => setPdfDialogOpen(true), disabled: !!pdfProgress },
          { label: 'Copia link di condivisione', icon: Share2, onSelect: () => void copyShareLink() },
          { label: 'Esporta in JSON', icon: FileJson, onSelect: exportDossierJSON },
          { label: snapshotBusy ? 'Salvo lo snapshot…' : 'Salva snapshot', icon: History, onSelect: () => void handleCreateSnapshot(), disabled: snapshotBusy },
          ...(dossier.published ? [] : [{
            label: 'Pubblica nel Forum', icon: Upload, onSelect: () => setPublishing(true),
            disabled: dossier.forumBlocked === true || dossier.items.length === 0,
          }]),
          // With a Work practice the dossier is not deleted (the core answers 409): the trash takes the practice.
          { label: 'Sposta nel cestino', icon: Trash2, danger: true, separatorBefore: true, disabled: work.trashBusy, onSelect: () => void work.trash() },
        ]}
      >
        <MoreHorizontal size={18} aria-hidden />
      </MenuButton>
    </>
  );

  // The dossier's tasks and its «Termini»: a tab of their own, or inside «Quadro» with a practice.
  const dossierTasks = (
    <>
      <DossierTasksPanel dossierId={dossier.id} quadro={!!work.card} />
      {dossier.kind !== 'studio' && <DeadlineCard dossierId={dossier.id} />}
    </>
  );

  const tagList = dossier.tags && dossier.tags.length > 0 && (
    <ul aria-label="Etichette" className="flex flex-wrap gap-1.5">
      {dossier.tags.map((tag) => (
        <li key={tag} className={cn(PILL_RADIUS, 'bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300')}>
          {tagLabel(tag)}
        </li>
      ))}
    </ul>
  );

  const emptyDossier = (
    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg border-2 border-dashed border-slate-200 dark:border-slate-700">
      <EmptyState
        variant="dossier"
        title={words.empty}
        description="Aggiungi articoli dai risultati di ricerca o importa da una norma."
        action={
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button icon={<Search size={18} aria-hidden />} onClick={() => navigate('/')}>Cerca articoli</Button>
            <Button variant="secondary" icon={<TreeDeciduous size={18} aria-hidden />} onClick={() => setTreeNavigatorAct(null)}>
              Importa da norma
            </Button>
          </div>
        }
      />
    </div>
  );
  const recentlyRemoved = trash && (
    <DossierRecentlyRemoved
      entries={(trash.entries ?? []).filter((e) => e.kind === 'DOSSIER_ITEMS' && e.dossierId === dossier.id)}
      dossiers={dossiers}
      onRestore={trash.restore}
      onPurge={trash.purge}
      showToast={showToast}
    />
  );

  return (
    // The dossier its entries' readers ask the server about (D7b's proposals).
    <CurrentDossierContext.Provider value={dossier.id}>
    <div>
      {/* The way back (S7c), over the frame, below lg; from lg the top bar's path is the way back (LC21). No entrance: a
          page opened tens of times a day does not slide in. */}
      <BackLink onBack={onBack} className="mb-2 lg:hidden" />

      {/* In the sections' frame (W2, S7c): the dossier's name as the title, in the reader's serif and with no icon,
          wrapping at the column's width; its section's phrase over it; the description under it; then the tags, the
          line of the facts, and the actions as one row under them, at every width — beside it, a long name was
          squeezed into a narrow column (seen at 1366 px). */}
      <PageFrame
        width={windowsBeside ? 'full' : 'work'}
        // A name of one long word (a file's, an address) wraps too, as a task's title does: never a page wider than a phone.
        title={work.card ? (
          // R9: over the name, the practice's code and state in a label's small capitals; the breadcrumb ends with code and name.
          <span className="block [overflow-wrap:anywhere]" data-bar-leaf={`${work.card.practice.code} ${dossier.title}`}>
            <Suspense fallback={null}>
              <PracticeEyebrow card={work.card}>
                {dossier.isPinned && (
                  <span className="inline-flex items-center gap-1 normal-case tracking-normal text-amber-800 dark:text-amber-300">
                    <Star size={12} aria-hidden className="fill-current" /> Tra i preferiti
                  </span>
                )}
              </PracticeEyebrow>
            </Suspense>
            {dossier.title}
          </span>
        ) : <span className="[overflow-wrap:anywhere]">{dossier.title}</span>}
        kicker={sectionOfDossierKind(dossier.kind)}
        line={dossier.description || undefined}
        action={practiceActions || undefined}
      >
        <div>
        {work.card ? (
          // R9: the practice in four boxes — client, authority, R.G., next term — in the place of a line of facts.
          <div className="mb-6 grid gap-3">
            <Suspense fallback={<div aria-hidden className="h-32" />}><PracticeHead card={work.card} /></Suspense>
            <WriteError message={work.trashError} />
            {tagList}
            {dossier.sourceSuggestionId && <AttributionChip author={dossier.originalAuthor} />}
            {addingImpegno && (
              <TaskDialog section="work" startKind="event" defaults={{ dossierId: dossier.id }} practice={work.card.practice.code} onClose={() => setAddingImpegno(false)} />
            )}
          </div>
        ) : awaitingPractice ? (
          <div aria-hidden data-practice-head-pending className="mb-6 h-32" />
        ) : (
        <div className="-mt-3 mb-6 space-y-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          {tagList}
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-slate-600 dark:text-slate-400">
            {dossier.isPinned && (
              <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300">
                <Star size={14} aria-hidden className="fill-current" /> Tra i preferiti
                <span aria-hidden className="text-slate-400">·</span>
              </span>
            )}
            <span>{dossier.kind === 'studio' ? `${words.studyKind} · ${words.created}` : `${kindLabel(dossier.kind)} · creata`} il {formatTimestampLong(dossier.createdAt)} · {dossierCounts}{snapshots.length > 0 ? ` · ${snapshots.length} snapshot` : ''}</span>
            {dossier.sourceSuggestionId && <AttributionChip author={dossier.originalAuthor} />}
          </p>
          <div className="pt-2">{actions}</div>
        </div>
        )}

        {/* «Modifica» opens here, under the header, in the page (LC107, L-73). */}
        <EditDossierPanel dossier={editing ? dossier : null} onClose={() => setEditing(false)} onSave={handleUpdateDossier} className="mb-6" />
        {/* LC125: what the header's «Aggiungi», «Esporta» and «Pubblica nel Forum» ask, in the page under it, as «Modifica»
            (L-73). The empty dossier's «Importa da norma» opens the same space. */}
        <TreeNavigatorModal
          open={treeNavigatorAct !== undefined}
          initialAct={treeNavigatorAct ?? undefined}
          onClose={() => setTreeNavigatorAct(undefined)}
          onImport={handleTreeImport}
          className="mb-6"
        />
        <AddNoteModal
          open={noteTarget !== null}
          heading={noteTarget?.heading}
          confirmLabel={noteTarget?.aboutItemId ? "Aggiungi all'articolo" : words.add}
          onClose={() => setNoteTarget(null)}
          onSave={handleAddNote}
          className="mb-6"
        />
        <DossierPdfDialog
          isOpen={pdfDialogOpen}
          onClose={() => setPdfDialogOpen(false)}
          decisions={fullLayout.decisions}
          progress={pdfProgress}
          onExport={(options) => void handleExportPdf(options)}
          className="mb-6"
        />
        <PublishDossierDialog
          open={publishing}
          dossier={dossier}
          otherDossiers={dossiers}
          onClose={() => setPublishing(false)}
          onPublished={(message) => {
            setPublishing(false);
            showToast(message, 'success');
            void refreshDossier(dossier.id);
          }}
          onAlreadyPublished={() => void refreshDossier(dossier.id)}
          className="mb-6"
        />
        {/* LC121: two snapshots compared, in the page under the header, as «Modifica» (L-73). */}
        <DossierVersionsCompare dossierId={dossier.id} open={comparing} refreshKey={snapshots[0]?.id} onClose={() => setComparing(false)} className="mb-6" />

        {/* LC21: the dossier's views as tabs, as the prototype: «Fonti» (its norms, decisions and notes), «Atti» (Luca, 15-11) and «Compiti».
            Both stay mounted, the other hidden, so a selection or a task being written survives the switch. */}
        {/* LC27 (Luca, 15 Nov): the tabs stay at the top while the view scrolls, and a change of view starts the new
            one right under them, in place — no jump to the page's top, no scrolling to it. */}
        <div ref={viewTop} aria-hidden />
        {/* In «Fonti» the act's own head sticks at the top while reading (#529, Papiniano): the tabs scroll away there,
            or the two sticky heads overlap and the tabs vanish under it. */}
        <div ref={tabStrip} className={cn('-mx-2 mb-6 px-2 py-2', view !== 'fonti' && 'sticky-veil sticky top-0 z-10')}>
        {workTabs ? (
          // R9: a practice's seven tabs, words on a line with a rule under the chosen one (`PageTabs`); each says how
          // many things it holds where that is a number worth reading.
          <PageTabs
            tabs={tabOrder.map((id) => {
              if (id === 'fonti') return { id, label: 'Fonti', count: dossier.items.length };
              if (id === 'cronologia') return { id, label: 'Diario' };
              if (id === 'procedimenti') return { id, label: 'Procedimenti', count: work.card?.proceedings.length };
              if (id === 'atti') return { id, label: 'Atti', count: attiCount };
              if (id === 'documenti') return { id, label: 'Documenti', count: work.documents };
              return { id, label: WORK_SECTIONS.find((section) => section.id === id)?.label ?? id };
            })}
            value={view}
            onChange={chooseView}
            label={`Sezioni ${words.of}`}
            panelId={VIEW_PANEL}
          />
        ) : (
        <SegmentedTabs
          tabs={tabOrder.map((id) => {
            if (id === 'fonti') return { id, label: 'Fonti', extra: <span className="relative text-xs tabular-nums text-slate-500 dark:text-slate-400">{dossier.items.length}</span> };
            if (id === 'atti') return { id, label: 'Atti', extra: attiCount === null ? undefined : <span className="relative text-xs tabular-nums text-slate-500 dark:text-slate-400">{attiCount}</span> };
            if (id === 'compiti') return { id, label: 'Compiti' };
            // LC137: the facts by date, in a pratica di lavoro only (as its deadlines).
            return { id, label: 'Cronologia' };
          })}
          value={view}
          onChange={chooseView}
          label={`Viste ${words.of}`}
          panelId={VIEW_PANEL}
          className="w-fit max-w-full overflow-x-auto"
          // The tabs whole on a 390 px phone (LC54): less padding below `sm`.
          tabClassName="gap-1.5 px-2.5 font-sans sm:gap-2 sm:px-4"
          // LC113 (the consultant on #640 and #660): segments of 44 px on a phone (the track 48) and 32 in a track of 36 from md, 4 px corners, as Learn's period (#657).
          size="sm"
        />
        )}
        </div>
        <div id={VIEW_PANEL} role="tabpanel" aria-labelledby={`${VIEW_PANEL}-tab-${view}`} className="-mx-2 min-h-[calc(100dvh-8rem)] overflow-x-clip px-2">
        {/* «Quadro» stays mounted once the practice is read, hidden under another tab: the dossier's tasks are in it
            (W2, R9), and a task being written survives a change of tab. */}
        {work.card && (
          <div hidden={view !== 'quadro'} className={entrance('quadro')} style={entranceStyle}>
            <Suspense fallback={null}>
              <WorkPracticeSection card={work.card} section="quadro" onSection={chooseView} tasks={dossierTasks} />
            </Suspense>
          </div>
        )}
        {work.card && workSection && workSection !== 'quadro' && (
          <div key={workSection} className={entrance(workSection)} style={entranceStyle}>
            <Suspense fallback={null}><WorkPracticeSection card={work.card} section={workSection} /></Suspense>
          </div>
        )}
        {/* Without a practice the dossier's tasks and «Termini» are their own tab. Kept mounted. */}
        {/* Not while a practice is read in the app: the panel would mount here and again inside the Quadro. */}
        {!work.card && !awaitingPractice && (
          <div hidden={view !== 'compiti'} className={entrance('compiti')} style={entranceStyle}>
            {dossierTasks}
          </div>
        )}
        {dossier.kind !== 'studio' && (
          <div hidden={view !== 'cronologia'} className={entrance('cronologia')} style={entranceStyle}>
            {/* With a practice, its diary first (W2): what was done and decided, then the dated facts of its sources. */}
            {work.card && view === 'cronologia' && (
              <div className="mb-8"><Suspense fallback={null}><WorkPracticeSection card={work.card} section="diario" /></Suspense></div>
            )}
            {work.card && <h2 className={cn(QUADRO_HEADING, 'mb-3')}>Le date delle fonti e delle note</h2>}
            <DossierChronology
              items={dossier.items}
              onOpen={(entry) => {
                setItemSearchQuery('');
                chooseView('fonti');
                setOpenEntry(entry);
              }}
            />
          </div>
        )}
        {/* The dossier's acts, a tab with or without a practice (G-792: the acts are the product, the documents the
            material). Kept mounted, so its count is on the tab. */}
        <div hidden={view !== 'atti'} className={entrance('atti')} style={entranceStyle}>
          <DossierAttiPanel dossierId={dossier.id} onCount={setAttiCount} />
        </div>
        {/* «Fonti» (LC86): the reading — each act a block, each article a closed row that opens in place —, then the
            dossier's own notes, then what was removed lately. Kept mounted while another tab is shown: its open rows
            and its reading stay as they were. */}
        <div
          hidden={view !== 'fonti'}
          className={entrance('fonti')}
          style={entranceStyle}
          // Esc ends the selection, wherever the focus is in «Fonti», unless something in it took the key first.
          onKeyDown={(e) => { if (e.key === 'Escape' && selecting && !e.defaultPrevented) stopSelecting(); }}
        >
          {dossier.items.length === 0 ? emptyDossier : (
            <FontiToolsContext.Provider value={fontiTools}>
              <FontiToolbar
                dossierId={dossier.id}
                active={view === 'fonti'}
                query={itemSearchQuery}
                onQuery={setItemSearchQuery}
                shown={shownRows}
                total={totalRows}
                selecting={selecting}
                onSelecting={(on) => (on ? setSelecting(true) : stopSelecting())}
                selectedCount={dossier.items.filter((i) => selectedItems.has(i.id)).length}
                onMove={handleMoveToDossier}
                onRemove={deleteSelection}
                inputRef={filterRef}
              />
              <div className="space-y-6">
                <DossierReadingView dossier={dossier} showToast={showToast} onTrashChanged={trashChanged} />
                <DossierMeasuresSection measures={shownMeasures} onRemove={handleRemoveSingle} />
                <DossierNotesSection notes={shownNotes} onRemove={handleRemoveSingle} />
              </div>
            </FontiToolsContext.Provider>
          )}
          {trash && recentlyRemoved}
        </div>
        </div>

        </div>
      </PageFrame>
    </div>
    </CurrentDossierContext.Provider>
  );
}

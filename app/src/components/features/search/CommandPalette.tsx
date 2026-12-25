import { useEffect, useEffectEvent, type CSSProperties, useLayoutEffect, useState, useSyncExternalStore, useCallback, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type Ref } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { Command, useCommandState } from 'cmdk';
import { createPortal } from 'react-dom';
import { PaletteEntry } from './PaletteEntry';
import { ENTRY_ROW, articleEntryParts } from './paletteEntryParts';
import { useArticlePeek } from './useArticlePeek';
import { OwnNoteEntry } from '../ownNotes/OwnNoteEntry';
import { ALL_NOTES, NOTES_UNREADABLE } from '../ownNotes/ownNoteWords';
import { useOwnNotesFor } from '../ownNotes/useOwnNotesFor';
import type { OwnNote } from '../../../services/ownNotesService';
import { readOwnNoteTarget } from '../../../utils/ownNoteTarget';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, ChevronDown, Clock, ChevronRight, FileText, Gavel, Landmark, Library, List, Search, Settings2, SlidersHorizontal, StickyNote, Tag, X, Zap } from 'lucide-react';
import type { SearchParams, CustomAlias, SearchFilters } from '../../../types';
import { cn } from '../../../lib/utils';
import { SEARCH_BLUR, SEARCH_CLOSE, SEARCH_CLOSE_STILL, SEARCH_OPEN, SEARCH_OPEN_STILL, dur, ease } from '../../../lib/motion';
import { parseItalianDate } from '../../../utils/dateUtils';
import { useAppStore } from '../../../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useTour } from '../../../hooks/useTour';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { isNumberedActType } from '../../../utils/sources/numberedActTypes';
import { useAliasCatalog, foldAlias } from '../../../hooks/useAliasCatalog';
import { FOCUS_RING } from '../../../constants/interactions';
import { activeFiltersLabel, countActiveFilters, defaultSearchFilters } from '../../../utils/searchFilters';
import { ISLAND_FIELD_FOCUS, ISLAND_LENS, ISLAND_PLACEHOLDER, ISLAND_SHAPE, ISLAND_SURFACE, ISLAND_TEXT, ISLAND_WORDS, SEARCH_FIELD_FORM_ID, SEARCH_ISLAND_ID, returnWordsToSearchField } from '../../../utils/searchFieldControl';
import { citationSearchParams, useSearchQuery } from '../../../hooks/useSearchQuery';
import { measureReferenceLabel } from '../../../utils/measureDisplay';
import { referencePath } from '../../../utils/measureLabels';
import { formatParsedCitation, isSearchReady, type ParsedCitation } from '../../../utils/citationParser';
import { formatDecisionShort } from '../../../utils/decisionLinks';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { isTopmostDialog, openDialog } from '../../ui/dialogStack';
import { IslandSurface } from '../../ui/IslandSurface';
import { Expand } from '../../ui/Expand';
import { useRassegneForTopic } from '../rassegne/useRassegneForTopic';
import { rememberSearch } from '../rassegne/searchMemory';
import { provenance } from '../rassegne/rassegnaFilters';
import { filterPaletteActs, paletteActName, queryMatches, matchRanges } from './paletteActs';
import { useOpenSettings } from '../settings/settingsRoute';
import { focusLanding } from '../../../utils/focusPage';
import { whenIdle } from '../../../lib/idle';
import { useShownHere } from '../../../hooks/useSurface';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSearch: (params: SearchParams) => void;
  /**
   * Open an act's index without picking an article — the "browse a code"
   * path. Skips the article step entirely.
   */
  onBrowseStructure?: (params: SearchParams) => void;
  /** Called once a decision or a topic was put in the practices: the host shows the search page, which
   *  alone draws them. */
  onShowSearch?: () => void;
  /** Open the page «Rassegne» on the search just remembered (`rememberSearch`), with the passage chosen, if any, by id. */
  onOpenRassegne?: (passo?: string) => void;
  /** Open the page «Cronologia» (L-87). */
  onOpenHistory?: () => void;
  /** Open one of the reader's own notes where it is (G-877); absent, ⌘K does not look in them. */
  onOpenNote?: (note: OwnNote) => void;
  /** Open the Cronologia on all of them. */
  onOpenNotes?: () => void;
  /** Open a measure of an authority at its page (`/provvedimenti/…`): the Garante privacy's and CONSOB's. */
  onOpenMeasure?: (path: string) => void;
}

type PaletteStep = 'select_act' | 'input_article' | 'input_details';

const STEP_ORDER: Record<PaletteStep, number> = { select_act: 0, input_details: 1, input_article: 2 };

/** How many favourites and aliases «A portata di mano» shows before the box is typed in. */
const AT_HAND_ROWS = 6;

/** Case-insensitive, for the reason given on `paletteActName`: an act named
 *  by the server ("regolamento ue") must reach the same branch as the same act
 *  picked from the list ("Regolamento UE"), or the palette skips the step that
 *  collects its number and date. */
function requiresDetails(actValue: string): boolean {
  return isNumberedActType(actValue);
}

// One row of the lists: 44 px, a colour change when chosen, never a lift (UI conventions).
const ROW = 'relative isolate flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-ink-800 dark:text-ink-100';
const ROW_ICON = 'shrink-0 text-ink-500 dark:text-ink-400';
const SUBTLE = 'text-ink-600 dark:text-ink-400';
// A group's heading, drawn by cmdk (`heading`), which also names the group for a screen reader.
// A section label, not a row (Luca 3-12): small capitals' worth of caps, wide tracking, muted warm ink, more air above than below, never selected.
const GROUP_WITH_HEADING = '[&_[cmdk-group-heading]]:select-none [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-4 [&_[cmdk-group-heading]]:font-sans [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.06em] [&_[cmdk-group-heading]]:text-ink-500 dark:[&_[cmdk-group-heading]]:text-ink-400';
/** A group's label enters the opening's cascade with its place (`island-motion.css`): `--cascade` on the group, read by its heading. */
const atCascade = (n: number | undefined) => (n === undefined ? {} : ({ 'data-cascade-group': '', style: { '--cascade': n } as CSSProperties }));
// Pietra's type (LC81): a serif title at 18 px and weight 400, as its headings; a group's name 12 px, weight 600.
const COLUMN_TITLE = 'px-3 pt-3 font-serif text-lg font-normal text-ink-900 dark:text-ink-50';
const QUIET_LINE = 'px-3 py-2 text-sm text-ink-600 dark:text-ink-400';

/**
 * The keys cmdk takes for its list wherever they are pressed inside it: Enter (it picks the chosen row
 * and prevents the key), the arrows, Home and End. A control of the palette that is not the box keeps
 * them, or Enter on «Filtri avanzati» would open the first act and the arrows of «Fonte» would move the
 * list.
 */
const LIST_KEYS = new Set(['Enter', 'ArrowUp', 'ArrowDown', 'Home', 'End']);
function keepKeys(event: ReactKeyboardEvent) {
  if (LIST_KEYS.has(event.key) && !(event.target as HTMLElement).hasAttribute('cmdk-input')) event.stopPropagation();
}

/** The island and its band, one gesture: `SEARCH_OPEN` and `SEARCH_CLOSE` for both (LC132, the frequency rule). */
/** The cascade's rows: the first eight acts, 30 ms apart (`island-motion.css`); the rest show at once. */
const CASCADE_ROWS = 8;
/** The last row's start (7 × 30 ms) and its 240 ms, and the words' 90 + 380 ms, with a margin. */
const CASCADE_WINDOW_MS = 520;
function cascadeSlot(groups: { acts: unknown[] }[], g: number, a: number): number | undefined {
  const n = groups.slice(0, g).reduce((sum, group) => sum + group.acts.length, 0) + a;
  return n < CASCADE_ROWS ? n : undefined;
}
/** On a computer a column scrolls in the column scrollbar (`ScrollArea`, L-94); on a phone it is the page's own scroll. */
function Column({ desktop, className, children }: { desktop: boolean; className?: string; children: ReactNode }) {
  return desktop
    ? <ScrollArea className={cn('min-h-0', className)} viewClassName="relative overscroll-contain pb-2" label="Scorrimento dell'elenco" reserve>{children}</ScrollArea>
    : <motion.div layoutScroll className={cn('relative pb-2', className)}>{children}</motion.div>;
}
const SEARCH_TIMING = { open: SEARCH_OPEN, close: SEARCH_CLOSE, still: { open: SEARCH_OPEN_STILL, close: SEARCH_CLOSE_STILL } };

/**
 * The tint under the row the keyboard (or the pointer) has chosen: it is where the key is, in the same frame, with no
 * slide (LC129: a motion on every arrow delayed the reading).
 */
function RowHighlight({ value }: { value: string }) {
  const chosen = useCommandState((state) => state.value?.toLowerCase() === value.toLowerCase());
  if (!chosen) return null;
  // A stone tile, as the sidebar's active row (LC32: no edge bar beside it, the anti-slop review).
  return <span aria-hidden className="absolute inset-0 -z-10 rounded-md bg-ink-200 dark:bg-ink-700" />;
}

/**
 * A row of the menu (R2). While the box filters, the list changes at once: no row slides to its place, none fades in
 * or out (LC129: they moved at every letter, while one types and reads).
 */
/** How the palette reads the words: by itself, or as one kind only (the selector, G-734). */
type PaletteKind = 'auto' | 'norma' | 'sentenza' | 'tema';
const KIND_LABELS: ReadonlyArray<readonly [Exclude<PaletteKind, 'auto'>, string]> = [['norma', 'Norma'], ['sentenza', 'Sentenza'], ['tema', 'Tema']];
const NO_PALETTE_CHOICES: never[] = [];
/** How the rows of the reader's own notes begin (their cmdk value). */
const NOTE_ROW = 'nota mia ';
const NOTE_HOVER = 'hover:bg-ink-200/50 dark:hover:bg-ink-700/50';
const NO_ROW = ['nessuna riga', 'nessuna riga scelta'];
/** «Sentenza» pressed: the courts in place of the acts, each writing its head in the field (G-734, G-735). */
const PALETTE_COURTS: ReadonlyArray<{ heading: string; courts: ReadonlyArray<readonly [string, string]> }> = [
  { heading: 'Corti supreme', courts: [['Cassazione civile', 'Cass. civ. '], ['Cassazione penale', 'Cass. pen. '], ['Corte costituzionale', 'Corte cost. ']] },
  { heading: 'Giustizia amministrativa', courts: [['Consiglio di Stato', 'Cons. Stato '], ['C.G.A.R.S.', 'CGARS '], ['TAR', 'TAR ']] },
  { heading: 'Corti europee', courts: [['Corte di giustizia UE', 'CGUE, C-'], ['Tribunale UE', 'Trib. UE, T-']] },
  // «Sotto «Sentenza», come «Autorità»» (G-735): the independent authorities' measures, read by the same box.
  { heading: 'Autorità', courts: [['Garante privacy', 'Garante privacy, provv. n. '], ['Consob', 'Consob, delibera n. ']] },
];
const DECISION_MISSING = 'Non riconosco una sentenza: scrivi la corte, il numero e l’anno, es. Cass. civ. 10787/2024, Corte cost. n. 42/2026; o un provvedimento, es. Garante privacy, provv. n. 112/2023, delibera Consob n. 23623.';

/** A key, drawn as one. */
function Key({ children }: { children: ReactNode }) {
  return <kbd className="inline-block min-w-[18px] rounded border border-ink-300 px-1 text-center font-sans text-[11px]/4 font-semibold text-ink-600 dark:border-ink-700 dark:text-ink-400">{children}</kbd>;
}

/** An entry that knows whether it is the chosen row (its ↵), as the tint does: cmdk's own state, no prop to thread. */
function ChosenEntry({ value, children }: { value: string; children: (chosen: boolean) => ReactNode }) {
  const chosen = useCommandState((state) => state.value?.toLowerCase() === value.toLowerCase());
  return <>{children(chosen)}</>;
}

/** An act of the Union: its case law is on the article's page, not in the Cassazione's search by norm. */
const EU_ACT = /\b(ue|cee|ce|euratom)\b|trattato|carta dei diritti/i;

function PaletteRow({ ref, value, onSelect, unmarked = false, className, cascade, label, children }: {
  ref?: Ref<HTMLDivElement>;
  /** The row's name for a screen reader, where its cells would read run together («Norma art. 2043 c.c. …»). */
  label?: string;
  /** The row's place in the opening's cascade (`island-motion.css`); absent: it shows at once. */
  cascade?: number;
  value: string;
  onSelect: () => void;
  /** The pointer over it does not make it the chosen row: Enter stays where it was. A press opens it all the same. */
  unmarked?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Command.Item
      ref={ref}
      value={value}
      onSelect={onSelect}
      onPointerMoveCapture={unmarked ? (event) => event.stopPropagation() : undefined}
      aria-label={label}
      className={cn(ROW, className)}
      data-cascade={cascade === undefined ? undefined : ''}
      style={cascade === undefined ? undefined : ({ '--cascade': cascade } as CSSProperties)}
    >
      <RowHighlight value={value} />
      {children}
    </Command.Item>
  );
}

/** A row's words with the letters the box matched drawn in the app's ink (R2). */
function Matched({ text, query }: { text: string; query: string }) {
  const ranges = matchRanges(text, query);
  if (ranges.length === 0) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([start, end]) => {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(<span key={start} className="font-semibold text-toga-700 dark:text-toga-300">{text.slice(start, end)}</span>);
    at = end;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

/** The visual viewport's height (a phone's keyboard shortens it, `100dvh` does not on iOS); null where it is unknown. */
const subscribeViewport = (change: () => void) => {
  window.visualViewport?.addEventListener('resize', change);
  return () => window.visualViewport?.removeEventListener('resize', change);
};
const viewportHeight = () => window.visualViewport?.height ?? null;
/** Closed, or on a computer: nothing watched. */
const subscribeNothing = () => () => {};
const noHeight = () => null;

/** What a topic's row, line and status say (C6): the topic window searches every court that reads words, not one. */
/** Where a topic is searched, as its page says it (`DecisionSearchTabView`'s sources). */
/** The words that find the doors of «Fonti» (G-790), and each row's cmdk value. */
const RASSEGNE_DOOR_WORDS = 'massimario rassegne';
const MEASURES_DOOR_WORDS = 'prassi autorità autorita provvedimenti';
/** «Prassi e autorità»'s page (`App.tsx`). */
const MEASURES_PAGE = '/provvedimenti';

const TOPIC_SOURCES = 'Le parole come sono scritte: Cassazione, Corte costituzionale, giustizia amministrativa, Corte EDU, Garante, CONSOB e rassegne del Massimario';
const topicSearchLabel = (topic: string) => `Cerca «${topic}» nella giurisprudenza di tutte le corti`;

/** A court named with no citation the palette can open («corte costituzionale», «sent n. 42 Corte cost.»). */
const COURT_ONLY_HINT = 'Per aprire una sentenza scrivi la corte, il numero e l’anno: es. Corte cost. n. 42/2026, Cass. civ. 10787/2024.';

/** A judgment of the European Court of Human Rights cited by its parties («CEDU Contrada c. Italia»): the core finds it by its application. */
const EDU_APPLICATION_HINT = 'Corte EDU: indica il numero di ricorso (es. ric. n. 66655/13).';

export function CommandPalette({ isOpen, onClose, onSearch, onBrowseStructure, onShowSearch, onOpenRassegne, onOpenHistory, onOpenNote, onOpenNotes, onOpenMeasure }: CommandPaletteProps) {
  const {
    quickNorms, selectQuickNorm, settings,
    customAliases, trackAliasUsage, openDecision, openTopicSearch, takeCommandPaletteQuery, commandPaletteQuery
  } = useAppStore(useShallow(s => ({
    quickNorms: s.quickNorms,
    selectQuickNorm: s.selectQuickNorm,
    settings: s.settings,
    customAliases: s.customAliases,
    trackAliasUsage: s.trackAliasUsage,
    openDecision: s.openDecision,
    openTopicSearch: s.openTopicSearch,
    takeCommandPaletteQuery: s.takeCommandPaletteQuery,
    commandPaletteQuery: s.commandPaletteQuery,
  })));
  const openSettings = useOpenSettings();
  // The box is focused as the palette opens; the first-open tour (driver.js, started 300 ms later)
  // can take that focus, so when the tour ends the box gets it back. Only if the box is still there:
  // the ref is empty once the palette has closed or moved on to another step.
  const boxRef = useRef<HTMLInputElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  // LC81: how the focus came, for the field's frame (`ISLAND_FIELD_FOCUS`), the pill's rule: 1 px from a pointer, 2 px
  // from the keyboard. Read by a listener on the whole page because a text field always matches `:focus-visible`, a
  // tap's focus included (the pill, a button, does not): CSS alone cannot tell the two apart. Tab, a shortcut (⌘K), an arrow, or Enter or Space on a control count as the keyboard; the words
  // typed in the field, an on-screen keyboard's included, do not.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const onPointer = () => setKeyboard(false);
    const onKey = (event: KeyboardEvent) => {
      const onControl = !(event.target instanceof HTMLInputElement) && (event.key === 'Enter' || event.key === ' ');
      if (event.key === 'Tab' || event.metaKey || event.ctrlKey || event.key.startsWith('Arrow') || onControl) setKeyboard(true);
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, []);
  const { tryStartTour } = useTour({
    theme: settings.theme as 'light' | 'dark',
    onComplete: (tour) => {
      if (tour === 'commandPalette') setTimeout(() => boxRef.current?.focus(), 0);
    },
  });
  const [step, setStep] = useState<PaletteStep>('select_act');
  const [selectedAct, setSelectedAct] = useState('');
  // Empty, its placeholder saying what it takes: a «1» standing there took Backspace's first press (Bill).
  const [article, setArticle] = useState('');
  const [actNumber, setActNumber] = useState('');
  const [actDate, setActDate] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  // Enter pressed while the server was still naming the act: the words it was pressed on (the field's rule, R2).
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  // The arrows moved the chosen row since the words last changed: Enter is then cmdk's, for the row chosen.
  const [moved, setMoved] = useState(false);
  // The same, as cmdk chooses a row in the event itself, before the next render.
  const movedNow = useRef(false);
  const setMovedTo = (value: boolean) => { movedNow.current = value; setMoved(value); };
  // A choice made in this opening: closed after it, the search page's field is emptied; closed without one (Esc, a
  // click outside, ✕), the words go back to it — one field (R2).
  const [chose, setChose] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>(defaultSearchFilters);
  const isDesktop = useIsDesktop();
  const still = Boolean(useReducedMotion());
  // LC133: the band's rows drawn ahead, hidden and inert, once the page is idle: the first ⌘K paid their mount (~90 ms).
  // Its reads stay on `isOpen` (`useAliasCatalog`, `useRassegneForTopic`): nothing is fetched for the hidden band.
  const [prepared, setPrepared] = useState(false);
  // The opening's flourish (`island-motion.css`) lives for its first 400 ms only: later rows, as one types, never replay it.
  const [opening, setOpening] = useState(false);
  useLayoutEffect(() => {
    if (!isOpen || still) return;
    setOpening(true);
    const t = setTimeout(() => setOpening(false), CASCADE_WINDOW_MS);
    return () => { clearTimeout(t); setOpening(false); };
  }, [isOpen, still]);
  useEffect(() => whenIdle(() => setPrepared(true)), []);
  // Opened before the page was idle: kept from then on, so the flag never changes while the band closes.
  if (isOpen && !prepared) setPrepared(true);

  // Which way the step moved, for its slide: forward slides in from the right, back from the left.
  // Adjusted during render (own state, no effect). A step changed while the palette is closed (the reset)
  // does not slide the next opening.
  const [shownStep, setShownStep] = useState<PaletteStep>(step);
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  if (step !== shownStep) {
    setShownStep(step);
    setDirection(isOpen ? (STEP_ORDER[step] > STEP_ORDER[shownStep] ? 1 : -1) : 0);
  } else if (!isOpen && direction !== 0) {
    setDirection(0);
  }

  // A citation handed over as the palette opens goes into the box (a decision that was not found).
  // Adjusted during render (own state, no effect); the store's copy is then taken in an effect.
  const [handedOver, setHandedOver] = useState<string | null>(null);
  if (isOpen && commandPaletteQuery !== null && commandPaletteQuery !== handedOver) {
    setHandedOver(commandPaletteQuery);
    setInputValue(commandPaletteQuery);
  } else if (commandPaletteQuery === null && handedOver !== null) {
    setHandedOver(null);
  }
  useEffect(() => {
    if (isOpen && commandPaletteQuery !== null) takeCommandPaletteQuery();
  }, [isOpen, commandPaletteQuery, takeCommandPaletteQuery]);

  // The palette's tour on its first opening — an empty one: opened with words or a key typed on the search page's
  // field (R2), the tour would take the focus and the letters that follow.
  const startTourIfEmpty = useEffectEvent(() => {
    if (!inputValue.trim()) tryStartTour('commandPalette');
  });
  useEffect(() => {
    if (isOpen) startTourIfEmpty();
  }, [isOpen]);

  // Sorted custom aliases for display (by usage, then alphabetically)
  const sortedAliases = useMemo(() => {
    return [...customAliases].sort((a, b) =>
      b.usageCount - a.usageCount || a.trigger.localeCompare(b.trigger)
    );
  }, [customAliases]);
  const hasAliases = sortedAliases.length > 0;

  // The aliases we ship. Shown next to the user's own so it is visible what
  // already exists and what still has to be invented — asked for directly:
  // "così che l'utente sappia cosa ha e cosa deve inserire da solo".
  const { catalog } = useAliasCatalog(isOpen);

  const presetEntries = useMemo(() => {
    const mine = new Set(customAliases.map(a => foldAlias(a.trigger)));
    return Object.entries(catalog.presets)
      // 21 of the 80 presets only rename an act type — "codice appalti" IS the
      // "Codice dei contratti pubblici" row that already sits in the list of acts,
      // so listing them duplicated the act list without adding anything. The
      // 59 kept here carry a number and a date ("gdpr" -> Reg. UE 679/2016),
      // which is work the list cannot save you.
      .filter(([, preset]) => Boolean(preset.act_number))
      // A custom alias with the same trigger wins at resolution time, so
      // showing the preset too would advertise a shortcut that no longer runs.
      .filter(([trigger]) => !mine.has(foldAlias(trigger)))
      // Shortest first: an alias earns its keep by being shorter than the name
      // it replaces.
      .sort(([a], [b]) => a.length - b.length || a.localeCompare(b));
  }, [catalog.presets, customAliases]);

  // Four, not three: the three shortest are all Testi Unici (tub, tuf, tus) and
  // read as cryptic on their own. The fourth is gdpr, which makes the whole
  // line legible at a glance.
  const presetHint = useMemo(
    () => presetEntries.slice(0, 4).map(([trigger]) => trigger).join(', '),
    [presetEntries]
  );

  // What the box names (a decision, a norm, a topic): one reading, shared with the search page's field.
  const reading = useSearchQuery(inputValue);
  // The selector «Norma / Sentenza / Tema» (the owners' walkthrough of 12 December 2026, G-734: «Automatico, bloccato
  // quando lo premi»): by itself the palette reads the words as before and shows which reading won; a kind pressed is
  // the only reading of the words until the palette closes, so a decision never slips into a topic search.
  const [kind, setKind] = useState<PaletteKind>('auto');
  const typedWords = inputValue.trim();
  const decisionRef = kind === 'norma' || kind === 'tema' ? null : reading.decisionRef;
  // A measure of an authority sits under «Sentenza» too (G-735): read where a decision is.
  const measureRef = kind === 'norma' || kind === 'tema' ? null : reading.measureRef;
  const asNorm = kind === 'auto' || kind === 'norma';
  const parsedCitation = asNorm ? reading.parsedCitation : null;
  const citationReady = asNorm && reading.citationReady;
  const citationPreview = reading.citationPreview;
  const resolvingRemotely = asNorm && reading.resolvingRemotely;
  const refusal = asNorm ? reading.refusal : null;
  const notice = asNorm ? reading.notice : null;
  const choices = asNorm ? reading.choices : NO_PALETTE_CHOICES;
  const topic = kind === 'tema' ? (typedWords.length >= 3 && /[\p{L}\p{N}]/u.test(typedWords) ? typedWords : null) : kind === 'auto' ? reading.topic : null;
  const courtOnly = (kind === 'auto' || kind === 'sentenza') && reading.courtOnly;
  const eduNeedsApplication = (kind === 'auto' || kind === 'sentenza') && reading.eduNeedsApplication;
  // A decision asked for and not read: what to write, never a topic.
  const decisionMissing = kind === 'sentenza' && typedWords.length >= 3 && !decisionRef && !measureRef && !courtOnly && !eduNeedsApplication;
  // In «Automatico», the reading that won: the selector shows it pressed, not locked.
  const won: PaletteKind | null = decisionRef || measureRef ? 'sentenza'
    : parsedCitation || choices.length > 0 || refusal || resolvingRemotely ? 'norma'
    : topic ? 'tema' : null;

  // The box filters every list while it is typed (`paletteActs.ts`: each typed word begins a word of the
  // row). cmdk's own filter is off: it reorders the rows by score, across the two columns.
  const typed = inputValue.trim();
  const actGroups = useMemo(() => filterPaletteActs(inputValue), [inputValue]);
  const visibleQuickNorms = typed
    ? quickNorms.filter((qn) => queryMatches(inputValue, qn.label, qn.searchParams.act_type))
    : quickNorms.slice(0, AT_HAND_ROWS);
  const visibleAliases = typed
    ? sortedAliases.filter((a) => queryMatches(inputValue, a.trigger, a.expandTo))
    : sortedAliases.slice(0, AT_HAND_ROWS);
  // Nothing at rest: the alias heading's line says they exist; that is the whole point of not drawing them.
  // They appear once the user types, so the full set stays reachable without weighing on the idle palette.
  const visiblePresets = typed
    ? presetEntries.filter(([trigger, preset]) => queryMatches(inputValue, trigger, preset.act_type))
    : [];
  // The door to the manager, found by typing «alias» too.
  const showAliasDoor = !typed || queryMatches(inputValue, 'alias gestisci crea scorciatoie');
  // The way to the Cronologia (L-87), found by typing «cronologia» too.
  // Where each function lives (`config/surfaces.ts`): the Cronologia's door only where it has a place.
  const shownHere = useShownHere();
  const showHistoryDoor = !!onOpenHistory && shownHere('history') && (!typed || queryMatches(inputValue, 'cronologia letto di recente'));
  // The doors to the reviews of the Massimario and to «Prassi e autorità» (G-790, Guglielmo 14/12): they have no entry in
  // the bar, so they open from here, at rest and by typing their names. Not by «garante» or «consob», which start a
  // measure's citation.
  const showRassegneDoor = !!onOpenRassegne && (!typed || queryMatches(inputValue, RASSEGNE_DOOR_WORDS));
  const showMeasuresDoor = !!onOpenMeasure && (!typed || queryMatches(inputValue, MEASURES_DOOR_WORDS));

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        setStep('select_act');
        setSelectedAct('');
        setArticle('');
        setActNumber('');
        setActDate('');
        setInputValue('');
        setWaitingFor(null);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // On the dialogs' stack while open: opened over one (⌘K over the comparison), it keeps Tab and Esc, which that dialog's
  // trap would otherwise take back, its box being portalled to the body, outside the dialog. Its own focus is floating-ui's.
  const [stackToken] = useState(() => Symbol('palette'));
  useEffect(() => (isOpen ? openDialog(stackToken) : undefined), [isOpen, stackToken]);

  // Handle Escape key. Only while open: a closed palette that took every Escape and called
  // `preventDefault` on it would hide it from whoever honours `defaultPrevented` (the rail's overlay). Only while it is the
  // top-most dialog: one opened over it takes its own Esc.
  useEffect(() => {
    if (!isOpen) return undefined;
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopmostDialog(stackToken)) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [isOpen, onClose, stackToken]);

  /** A choice made: the menu closes and the field is left empty. */
  const done = useCallback(() => {
    setChose(true);
    onClose();
  }, [onClose]);

  const handleSelectAct = useCallback((actValue: string) => {
    setSelectedAct(actValue);
    setInputValue('');

    if (requiresDetails(actValue)) {
      setStep('input_details');
    } else {
      setStep('input_article');
    }
  }, []);

  const handleSelectQuickNorm = useCallback((id: string) => {
    const qn = selectQuickNorm(id);
    if (qn) {
      onSearch(qn.searchParams);
      done();
    }
  }, [selectQuickNorm, onSearch, done]);

  // The quick norms and the aliases are parts of Impostazioni (LC84): the palette closes and the page opens there.
  const handleOpenQuickNormsManager = useCallback(() => {
    done();
    openSettings('norme-rapide');
  }, [done, openSettings]);

  const handleOpenHistory = useCallback(() => {
    done();
    onOpenHistory?.();
  }, [done, onOpenHistory]);

  // The reader's own notes that hold the words typed (G-877): under what the box reads, never in Enter's way.
  const ownNotes = useOwnNotesFor(isOpen && onOpenNote && step === 'select_act' ? typedWords : null);
  const handleOpenNote = (note: OwnNote) => {
    done();
    onOpenNote?.(note);
  };
  const handleOpenNotes = () => {
    done();
    onOpenNotes?.();
  };

  const handleOpenRassegnePage = useCallback(() => {
    done();
    onOpenRassegne?.();
  }, [done, onOpenRassegne]);

  const handleOpenMeasuresPage = useCallback(() => {
    done();
    onOpenMeasure?.(MEASURES_PAGE);
  }, [done, onOpenMeasure]);

  const handleOpenAliasManager = useCallback(() => {
    done();
    openSettings('alias');
  }, [done, openSettings]);

  const handleSelectAlias = useCallback((alias: CustomAlias) => {
    trackAliasUsage(alias.id);

    if (alias.searchParams) {
      // Reference alias: execute search directly
      onSearch({
        act_type: alias.searchParams.act_type || '',
        act_number: alias.searchParams.act_number || '',
        date: alias.searchParams.date ? parseItalianDate(alias.searchParams.date) : '',
        article: alias.searchParams.article || '1',
        version: 'vigente',
        version_date: '',
        filters,
      });
      done();
    }
  }, [trackAliasUsage, onSearch, done, filters]);

  const handleSelectPreset = useCallback((trigger: string) => {
    const preset = catalog.presets[trigger];
    if (!preset) return;

    // A preset names an act, never an article, so it seeds the form rather
    // than running a search — same branch a picked act type takes.
    setSelectedAct(preset.act_type);
    setActNumber(preset.act_number ?? '');
    setActDate(preset.date ?? '');
    setInputValue('');
    setStep(
      requiresDetails(preset.act_type) && !(preset.act_number && preset.date)
        ? 'input_details'
        : 'input_article'
    );
  }, [catalog.presets]);

  const handleSearchTopic = useCallback(() => {
    if (!topic) return;
    openTopicSearch({ tema: topic }, `Tema: ${topic}`);
    done();
    onShowSearch?.();
  }, [topic, openTopicSearch, done, onShowSearch]);

  // The reviews' passages on the topic (U3), under the decisions' row: asked only while the first step is shown.
  const rassegne = useRassegneForTopic(isOpen && step === 'select_act' ? topic : null);
  const rassegnePage = rassegne && rassegne.answer !== 'error' && rassegne.answer.volumi > 0 && rassegne.answer.total > 0 ? rassegne.answer : null;
  const handleOpenRassegne = (passo?: string) => {
    if (!rassegne || !rassegnePage || !topic) return;
    // The page reads the search from memory: the words never go in an address nor in the history's state.
    rememberSearch({
      text: topic, q: rassegne.q, archivio: null, total: rassegnePage.total,
      archivi: rassegnePage.archivi, items: rassegnePage.items, next: rassegnePage.next_cursor,
    });
    done();
    onOpenRassegne?.(passo);
  };

  const handleOpenDecision = useCallback(() => {
    if (!decisionRef) return;
    openDecision(decisionRef, { fromLink: true });
    done();
    onShowSearch?.();
  }, [decisionRef, openDecision, done, onShowSearch]);

  // A measure read in the box opens at its page, which resolves it at the source (a reference may lack the day).
  const handleOpenMeasure = useCallback(() => {
    if (!measureRef) return;
    done();
    onOpenMeasure?.(referencePath(measureRef));
  }, [measureRef, done, onOpenMeasure]);

  // A norm read in the box, or one of the acts an ambiguous name could mean: searched when ready, completed otherwise.
  const searchCitation = useCallback((parsedCitation: ParsedCitation) => {
    // Track alias usage if citation was resolved from an alias
    if (parsedCitation.fromAlias && parsedCitation.aliasId) {
      trackAliasUsage(parsedCitation.aliasId);
    }

    if (isSearchReady(parsedCitation)) {
      onSearch(citationSearchParams(parsedCitation, { filters }));
      done();
    } else if (parsedCitation.act_type) {
      setSelectedAct(parsedCitation.act_type);
      if (parsedCitation.article) setArticle(parsedCitation.article);
      if (parsedCitation.act_number) setActNumber(parsedCitation.act_number);
      if (parsedCitation.date) setActDate(parsedCitation.date);
      setInputValue('');

      if (requiresDetails(parsedCitation.act_type)) {
        if (parsedCitation.act_number && parsedCitation.date) {
          setStep('input_article');
        } else {
          setStep('input_details');
        }
      } else {
        setStep('input_article');
      }
    }
  }, [onSearch, done, filters, trackAliasUsage]);
  const handleCitationSearch = useCallback(() => {
    if (parsedCitation) searchCitation(parsedCitation);
  }, [parsedCitation, searchCitation]);

  // The answer Enter was waiting for has come: run it, once.
  const runWhenAnswered = useEffectEvent(() => {
    setWaitingFor(null);
    if (decisionRef) handleOpenDecision();
    else if (measureRef) handleOpenMeasure();
    // A reading with a notice is not run unseen: the wait ends on the line, a second Enter opens it (G-577).
    else if (parsedCitation && notice) return;
    else if (parsedCitation) handleCitationSearch();
    else if (topic) handleSearchTopic();
  });
  useEffect(() => {
    // Not once closed: Esc during the wait drops it (the reset clears it 200 ms later).
    if (isOpen && waitingFor !== null && waitingFor === inputValue && !resolvingRemotely) runWhenAnswered();
  }, [isOpen, waitingFor, inputValue, resolvingRemotely]);
  const waiting = waitingFor !== null && waitingFor === inputValue;

  /** One step back: the article to the details (when the act has them) or to the act, the details to the act. */
  const stepBack = useCallback(() => {
    if (step === 'input_article' && requiresDetails(selectedAct)) setStep('input_details');
    else if (step !== 'select_act') setStep('select_act');
  }, [step, selectedAct]);
  /** Backspace on an empty field goes back a step, as in the field's crumb (R2). */
  const backOnEmpty = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    // A held key does not run through the steps: it empties the field and stops there.
    if (event.key === 'Backspace' && event.currentTarget.value === '' && !event.repeat) {
      event.preventDefault();
      stepBack();
    }
  };

  const handleSubmitArticle = useCallback(() => {
    if (!selectedAct || !article) return;

    onSearch({
      act_type: selectedAct,
      article,
      act_number: actNumber || '',
      date: actDate ? parseItalianDate(actDate) : '',
      version: 'vigente',
      version_date: '',
      filters,
    });
    done();
  }, [selectedAct, article, actNumber, actDate, onSearch, done, filters]);

  const handleSubmitDetails = useCallback(() => {
    if (!selectedAct || !actNumber || !actDate) return;
    setStep('input_article');
  }, [selectedAct, actNumber, actDate]);

  /**
   * Leave by the other door: open the act's index instead of an article.
   * Available from the article step, which is where the act (and its details,
   * when required) is already known.
   */
  const handleBrowse = useCallback(() => {
    if (!selectedAct || !onBrowseStructure) return;

    onBrowseStructure({
      act_type: selectedAct,
      article: '',
      act_number: actNumber || '',
      date: actDate ? parseItalianDate(actDate) : '',
      version: 'vigente',
      version_date: '',
      filters,
    });

    done();
  }, [selectedAct, actNumber, actDate, filters, onBrowseStructure, done]);

  /** The act as a lawyer names it (`paletteActName`: case-insensitive, the raw value when unknown). */
  const selectedActLabel = useMemo(() => paletteActName(selectedAct), [selectedAct]);
  /** The crumb in the field, and its name: the act, with its number and year on the article's step. */
  const crumbText = `${selectedActLabel}${step === 'input_article' && actNumber ? ` ${actNumber}${actDate ? `/${actDate.slice(-4)}` : ''}` : ''}`;

  // L-75 (Luca, 17 Nov: «Sì, come proponi»): nothing over the page. The field grows out of what opened it, in the bar
  // that holds it, by the island (`IslandSurface`, LC69/LC81); the lists are a band under the bars, in the page's flow,
  // that pushes the page down (`Expand`). What it grows from: the top bar's pill (or, on the search page from lg, its
  // compact field), the phone's pill, the search page's own field below lg. With nothing (a lesson, full screen below
  // lg) the field is the band's first row and the band only grows.
  const sourceNow = (): HTMLElement | null => {
    const field = document.getElementById(SEARCH_FIELD_FORM_ID);
    const island = isDesktop && field?.isConnected && field.hasAttribute('data-compact') ? field : document.getElementById(SEARCH_ISLAND_ID);
    if (island?.isConnected) return island;
    return field?.isConnected ? field : null;
  };
  // A phone: the band as tall as what the keyboard leaves under the bar.
  const watchViewport = isOpen && !isDesktop;
  const shownHeight = useSyncExternalStore(
    watchViewport ? subscribeViewport : subscribeNothing,
    watchViewport ? viewportHeight : noHeight,
    noHeight,
  );
  // What had the focus as the palette opened (the field, a button elsewhere): it gets it back.
  // Taken during render as the palette opens (own state, no effect), before the box takes the focus.
  const [wasOpen, setWasOpen] = useState(false);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  // Where it opened, kept while it closes: what the field grows from, and the bar's slot it grows in (none: the band's
  // first row). Read as it opens, as the opener is.
  const [chosenRow, setChosenRow] = useState('');
  const [place, setPlace] = useState<{ source: HTMLElement | null; slot: HTMLElement | null }>({ source: null, slot: null });
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null);
      // The row chosen in the last opening is not this one's: cmdk lives on between openings now (L-75), so its choice is
      // ours, and empty again, and cmdk chooses the first row.
      setChosenRow('');
      const source = sourceNow();
      setPlace({ source, slot: source?.closest('[data-palette-bar]')?.querySelector<HTMLElement>('[data-palette-slot]') ?? null });
      setChose(false);
      // Opened again before the reset after a close (200 ms): it starts at its first step all the same, with no
      // words but those handed over.
      setStep('select_act');
      setSelectedAct('');
      setArticle('');
      setActNumber('');
      setActDate('');
      setWaitingFor(null);
      setMoved(false);
      if (commandPaletteQuery === null) setInputValue('');
      setKind('auto');
    }
  }
  // The field in the bar, drawn while open and while it goes back into the pill.
  const [fieldOut, setFieldOut] = useState(isOpen);
  if (isOpen && !fieldOut) setFieldOut(true);
  const inBar = place.slot !== null;
  const overBar = place.slot?.closest('[data-palette-bar="over"]') != null;

  // The bar it grew in gone while open (the page changed under it, /sentenze → /): the field moves to the new bar's slot.
  // After every render on purpose: the bar goes in a commit of the page, not of this menu; only a detached slot sets.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!isOpen || !place.slot || place.slot.isConnected) return;
    const source = sourceNow();
    setPlace({ source, slot: source?.closest('[data-palette-bar]')?.querySelector<HTMLElement>('[data-palette-slot]') ?? null });
  });

  const bandRef = useRef<HTMLDivElement>(null);
  const fieldBoxRef = useRef<HTMLDivElement>(null);
  // Opened, cmdk's choice is the first row. Its rows mounting chose it; drawn ahead (LC133) none mounts, so it is set here.
  useLayoutEffect(() => {
    if (!isOpen) return;
    movedNow.current = false;
    const first = bandRef.current?.querySelector('[cmdk-item]:not([aria-disabled="true"])')?.getAttribute('data-value');
    if (first) setChosenRow(first);
  }, [isOpen]);
  // The field names the chosen row to a screen reader (LC133): cmdk sets `aria-activedescendant` only from its arrows, never
  // from a controlled value (ours), so the first row and the row after a reopening went unsaid. Its rows redraw on their
  // own, after this menu's render: their mark is watched.
  useEffect(() => {
    const band = bandRef.current;
    if (!isOpen || !band) return undefined;
    const name = () => {
      const id = band.querySelector('[cmdk-item][data-selected="true"]')?.id;
      if (id) boxRef.current?.setAttribute('aria-activedescendant', id);
      else boxRef.current?.removeAttribute('aria-activedescendant');
    };
    name();
    const watch = new MutationObserver(name);
    watch.observe(band, { subtree: true, attributes: true, attributeFilter: ['data-selected'] });
    return () => watch.disconnect();
  }, [isOpen]);
  // A click outside the field and the band closes it, as the veil's did; the page under takes the click as well. So does
  // the focus going out to the page, by Tab (Papiniano, #599): the same «outside».
  useEffect(() => {
    if (!isOpen) return undefined;
    const outside = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      // By the DOM, not the refs: a field drawn anew (a step, a new bar) takes the focus before its ref is set.
      if (target.closest('#command-menu-root, [data-palette-slot]') || place.source?.contains(target)) return;
      // A dialog opened over it is its own.
      if (target.closest('[aria-modal="true"]')) return;
      onClose();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [isOpen, onClose, place.source]);

  // Closed: the focus goes back to what opened it (the pill, the field), if it was in the field or the band.
  const openNow = useRef(isOpen);
  // The address as it opened: a choice that changed it leads to another page, whose title is still to come.
  const openedAt = useRef('');
  useLayoutEffect(() => {
    const was = openNow.current;
    openNow.current = isOpen;
    if (isOpen) openedAt.current = `${window.location.pathname}${window.location.search}`;
    if (isOpen || !was) return;
    const active = document.activeElement;
    const ours = !active || active === document.body || bandRef.current?.contains(active) || fieldBoxRef.current?.contains(active);
    if (!ours) return;
    // A choice made: the focus goes where it led, not back to the pill (Papiniano, #599: it fell to the body).
    if (!chose) {
      // Opened by ⌘K from the page (the body had the focus), it goes back to the search pill it grew from (#559).
      const pill = place.source?.matches('button') ? place.source : place.source?.querySelector<HTMLElement>('button') ?? null;
      const back = opener && opener !== document.body && opener.isConnected ? opener : pill?.isConnected ? pill : null;
      if (back) back.focus({ preventScroll: true });
      // No choice and no opener to go back to: never moved to the page (LC94), only out of the band as it folds.
      else if (active instanceof HTMLElement && bandRef.current?.contains(active)) active.blur();
      return;
    }
    if (active instanceof HTMLElement) active.blur();
    return focusLanding(`${window.location.pathname}${window.location.search}` !== openedAt.current);
    // Once per closing; the opener is the one taken as it opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Closed: its words go back to the search page's field when no choice was made (R2: one field), the field is
  // emptied after a choice. Only on a closing, not on the first draw.
  const wordsNow = useRef('');
  const stepNow = useRef<PaletteStep>(step);
  const choseNow = useRef(chose);
  useEffect(() => {
    wordsNow.current = inputValue;
    stepNow.current = step;
    choseNow.current = chose;
  });
  const closedOnce = useRef(isOpen);
  useEffect(() => {
    if (isOpen) {
      closedOnce.current = true;
      return;
    }
    if (!closedOnce.current) return;
    closedOnce.current = false;
    returnWordsToSearchField(!choseNow.current && stepNow.current === 'select_act' ? wordsNow.current.trim() : '');
  }, [isOpen]);

  // The step's content slides in from the side it moved to; the first step of an opening does not move.
  const stepMotion = direction === 0
    ? { initial: false as const }
    : {
        initial: still ? { opacity: 0 } : { opacity: 0, x: direction * 12 },
        animate: still ? { opacity: 1 } : { opacity: 1, x: 0 },
        transition: { duration: dur.pop, ease: ease.out },
      };

  const activeFilters = countActiveFilters(filters);

  // ── The field: the one strong thing of the panel ────────────────────────────────────────────────
  const waitingLine = { icon: Search, tone: 'animate-pulse text-ink-500 dark:text-ink-400', text: 'Cerco l’atto… la ricerca parte appena lo trovo', action: '' };
  const preview = decisionRef
    ? { icon: Gavel, tone: 'text-emerald-700 dark:text-emerald-400', text: `Sentenza → ${formatDecisionShort(decisionRef)}`, action: 'Invio apre' }
    : measureRef
      ? { icon: Landmark, tone: 'text-emerald-700 dark:text-emerald-400', text: `Provvedimento → ${measureReferenceLabel(measureRef)}`, action: 'Invio apre' }
    : waiting ? waitingLine
    : parsedCitation && citationPreview
      ? {
          icon: parsedCitation.fromAlias ? Tag : FileText,
          tone: parsedCitation.fromAlias
            ? 'text-toga-700 dark:text-toga-300'
            : citationReady ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400',
          text: `${parsedCitation.fromAlias ? 'tramite alias → ' : ''}${citationPreview}`,
          action: citationReady ? 'Invio cerca' : 'Invio completa',
        }
      : resolvingRemotely
        ? { ...waitingLine, text: 'Cerco l’atto…' }
        : topic
          ? { icon: Gavel, tone: 'text-emerald-700 dark:text-emerald-400', text: topicSearchLabel(topic), action: 'Invio cerca' }
          : null;

  // The selector (G-734): one pressed at a time; pressed again, back to «Automatico». In «Automatico» the reading that
  // won is marked, not pressed. ⌥1, ⌥2, ⌥3 from the field press them.
  const pressKind = (next: Exclude<PaletteKind, 'auto'>) => {
    setKind((was) => (was === next ? 'auto' : next));
    setWaitingFor(null);
    boxRef.current?.focus();
  };
  // Rifinitura 2 (4.1, C8): a segmented choice, the chosen one a card on the stone; «Automatico» names the reading that
  // won at the row's right end. On a phone the line goes under the choice (F14: «Tema» never clipped).
  const kindSelector = (
    <div role="group" aria-label="Cerca come" className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-ink-200 px-4 py-2.5 font-sans text-[12.5px] text-ink-600 dark:border-ink-800 dark:text-ink-400" onKeyDown={keepKeys}>
      <span className="shrink-0">Cerca come</span>
      <div className="inline-flex shrink-0 gap-0.5 rounded-full bg-ink-200/60 p-0.5 dark:bg-ink-800/60">
        {KIND_LABELS.map(([value, label], i) => {
          const pressed = kind === value;
          const shown = kind === 'auto' && won === value;
          return (
            // bare-button: a segment of the selector, pressed or not.
            <button
              key={value}
              type="button"
              aria-pressed={pressed}
              title={`${label} (⌥${i + 1})${pressed ? ': premi di nuovo per tornare automatico' : ': premi per bloccare la lettura'}`}
              onClick={() => pressKind(value)}
              className={cn(
                'min-h-9 rounded-full px-[11px] text-[12.5px] font-medium leading-none transition-[background-color,color,box-shadow] duration-(--dur-press) md:min-h-[26px]',
                pressed ? 'bg-card font-semibold text-ink-900 shadow-xs dark:text-ink-50'
                  : shown ? 'text-ink-900 ring-1 ring-inset ring-ink-300 dark:text-ink-50 dark:ring-ink-700'
                  : 'text-ink-600 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-50',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      {/* No live region: the palette's status line already says the reading at each change. */}
      <span className="basis-full text-ink-500 md:ml-auto md:basis-auto dark:text-ink-400">
        {kind === 'auto'
          ? (won ? <>Automatico: letta come <b className="font-semibold text-ink-900 dark:text-ink-50">{KIND_LABELS.find(([v]) => v === won)?.[1].toLowerCase()}</b></> : 'Automatico')
          : <>Bloccato su <b className="font-semibold text-ink-900 dark:text-ink-50">{KIND_LABELS.find(([v]) => v === kind)?.[1].toLowerCase()}</b></>}
      </span>
    </div>
  );

  const helpLine = step === 'select_act'
    ? 'Scrivi una citazione: art. 2043 c.c., l. 241/1990, Cass. civ. 10787/2024'
    : step === 'input_details'
      ? "Scrivi il numero e l'anno (o la data) dell'atto: 241 e 1990"
      : "Scrivi il numero dell'articolo: 2043, 1-bis";

  const fieldRow = (
    <div className={cn('flex items-center gap-2', inBar ? 'w-full' : 'px-3 pt-2')} onKeyDown={keepKeys} data-opening={opening ? '' : undefined}>
      <motion.div key={step} {...stepMotion} className="flex min-w-0 flex-1 items-center gap-3">
        {step === 'select_act' && (
          // LC81: the pill it grew from, the same object: its shape, type, lens, ground and edge, and its focus on the
          // frame (`ISLAND_FIELD_FOCUS`). The box inside draws none, or the global `input:focus-visible` ring would
          // stand out around it.
          <div data-island-field="" data-keyboard={keyboard ? '' : undefined} className={cn('flex-1', ISLAND_SHAPE, ISLAND_SURFACE, ISLAND_FIELD_FOCUS)}>
            <Search aria-hidden className={ISLAND_LENS} />
            <Command.Input
              ref={boxRef}
              // Drawn ahead in the hidden band, it takes no focus; opened, `Expand` gives it (LC133).
              autoFocus={isOpen}
              value={inputValue}
              onValueChange={(value) => {
                // A change of the words drops a wait: a new Enter is needed, even back on the same words.
                setWaitingFor(null);
                setMovedTo(false);
                setInputValue(value);
              }}
              enterKeyHint="search"
              aria-describedby="command-palette-help"
              // LC81: the pill's words, so nothing changes as it grows; the examples are on the line under the field.
              placeholder={ISLAND_PLACEHOLDER}
              // The pill's type (16 px at least on a phone: Safari on an iPhone zooms into a field under 16 px).
              className={cn('h-full w-full min-w-0 bg-transparent outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400', ISLAND_TEXT, ISLAND_WORDS)}
              onKeyDown={(e) => {
                // The field's order (R2): a decision, then the server still naming the act (the search runs when it
                // answers), then a norm — unless the arrows chose another row, which Enter then picks.
                if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(e.key)) setMovedTo(true);
                // cmdk's other arrows: they reach the notes too. What Enter does after them on the other rows is as it was.
                if (e.ctrlKey && ['n', 'j', 'p', 'k'].includes(e.key)) movedNow.current = true;
                // ⌥1, ⌥2, ⌥3: the selector (on a Mac ⌥ changes the key, so the code is read).
                // Not with Ctrl or ⌘: on Windows AltGr is Ctrl+Alt and types «~», «#», «²».
                const digit = e.altKey && !e.ctrlKey && !e.metaKey ? ['Digit1', 'Digit2', 'Digit3'].indexOf(e.nativeEvent.code) : -1;
                if (digit >= 0) {
                  e.preventDefault();
                  pressKind(KIND_LABELS[digit][0]);
                  return;
                }
                // An Enter that ends an IME composition chooses the composed word, it searches nothing.
                if (e.key !== 'Enter' || moved || e.nativeEvent.isComposing) return;
                // A note is chosen by a key alone: Enter is then its own.
                if (chosenRow.startsWith(NOTE_ROW)) return;
                if (decisionRef) {
                  e.preventDefault();
                  handleOpenDecision();
                } else if (measureRef) {
                  e.preventDefault();
                  handleOpenMeasure();
                } else if (resolvingRemotely) {
                  e.preventDefault();
                  setWaitingFor(inputValue);
                } else if (parsedCitation) {
                  e.preventDefault();
                  handleCitationSearch();
                }
              }}
            />
          </div>
        )}

        {step !== 'select_act' && (
          // The crumb in the field (R2): the act chosen, which takes you back a step; Backspace on an empty field too.
          <Button
            type="button"
            variant="quiet"
            onClick={stepBack}
            aria-label={`Torna indietro: ${crumbText}`}
            className="max-w-[45%] shrink-0 gap-1 bg-ink-100 px-2 text-ink-800 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-100 dark:hover:bg-ink-700"
          >
            <span className="truncate">{crumbText}</span>
            <ChevronRight size={14} aria-hidden className="shrink-0" />
          </Button>
        )}
        {step === 'input_details' && (
          <div className="flex min-w-0 flex-1 gap-2 py-1">
            <div className="min-w-0 flex-[1.5]">
              <Input
                type="text"
                ref={numberRef}
                aria-label="Numero dell'atto"
                placeholder="Numero, es. 241"
                value={actNumber}
                onChange={(e) => setActNumber(e.target.value)}
                className="px-3"
                autoFocus
                onKeyDown={(e) => (e.key === 'Enter' ? handleSubmitDetails() : backOnEmpty(e))}
              />
            </div>
            <div className="min-w-0 flex-1">
              <Input
              type="text"
              aria-label="Anno o data dell'atto"
              value={actDate}
              onChange={(e) => setActDate(e.target.value)}
              placeholder="Anno o data"
              className="px-3"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmitDetails();
                // Backspace on an empty date goes back to the number first, while it holds one.
                else if (e.key === 'Backspace' && e.currentTarget.value === '' && actNumber && !e.repeat) {
                  e.preventDefault();
                  numberRef.current?.focus();
                } else backOnEmpty(e);
              }}
              />
            </div>
          </div>
        )}

        {step === 'input_article' && (
          <div className="min-w-0 flex-1 py-1">
            <Input
              type="text"
              aria-label="Numero dell'articolo"
              placeholder="Articolo, es. 12"
              value={article}
              onChange={(e) => setArticle(e.target.value)}
              className="px-3"
              autoFocus
              onKeyDown={(e) => (e.key === 'Enter' ? handleSubmitArticle() : backOnEmpty(e))}
            />
          </div>
        )}
      </motion.div>

      {/* «Chiudi», on a phone too: the panel has no other (R2). */}
      <IconButton
        onClick={onClose}
        aria-label="Chiudi"
        icon={<X aria-hidden />}
        // LC81: as tall as the field, a round beside its pill (40 px, 32 from lg), 44 px to the finger.
        className="relative size-10 min-h-0 min-w-0 shrink-0 rounded-full after:absolute after:-inset-0.5 after:content-[''] md:min-h-0 md:min-w-0 lg:size-8"
      />
    </div>
  );

  // The help line, or what the box was read as, 10 px under the field and on the line of its text: the
  // lens's edge (12 px of row, 1 of border, 12 in), then on the first step the lens's 16 px and a gap of 8, to the
  // words' 36 px in (`ISLAND_SHAPE`). The visible line is aria-hidden: the status region says it.
  // The line under the box says what no row says: the wait for the server. A decision, a norm or a topic read in the
  // box is its row, the chosen one, with «↵» — a second line saying the same was one too many (Bill).
  const lineSays = step === 'select_act' && preview && (waiting || resolvingRemotely) ? preview : null;
  const fieldLine = (
    <div aria-hidden className="flex min-h-5 items-center gap-2 pb-3 pl-[25px] pr-4 pt-2.5 text-xs">
      {step === 'select_act' && (
        <span className="flex w-4 shrink-0 justify-center">
          {lineSays && <lineSays.icon size={14} className={lineSays.tone} />}
        </span>
      )}
      {lineSays ? (
        <>
          <span id="command-palette-help" className="sr-only">{helpLine}</span>
          <span className={cn('min-w-0 flex-1 truncate font-medium', lineSays.tone)}>{lineSays.text}</span>
          <span className={cn('shrink-0', SUBTLE)}>{lineSays.action}</span>
        </>
      ) : (
        <span id="command-palette-help" className={SUBTLE}>{helpLine}</span>
      )}
    </div>
  );

  // ── What the box was read as: one strong row, the chosen one, in place of two columns with nothing
  // to choose. Enter in the box runs the same thing.
  const readAs = step !== 'select_act' ? null
    : decisionRef
      ? { kind: 'Sentenza', icon: Gavel, text: formatDecisionShort(decisionRef), action: 'Apri la sentenza', run: handleOpenDecision }
      : measureRef
        ? { kind: 'Provvedimento', icon: Landmark, text: measureReferenceLabel(measureRef), action: 'Apri il provvedimento', run: handleOpenMeasure }
      : parsedCitation && citationPreview
        ? {
            kind: parsedCitation.fromAlias ? 'Alias' : 'Norma',
            icon: parsedCitation.fromAlias ? Tag : FileText,
            text: `${parsedCitation.fromAlias ? 'tramite alias → ' : ''}${citationPreview}`,
            action: citationReady ? "Apri l'articolo" : 'Completa',
            run: handleCitationSearch,
          }
        : null;
  // In the flow, never over it (L-73): the server's notice under the reading; for an ambiguous name («art. 1 tua») a
  // row per act, each opening as it is; for a regional law the API's sentence, with nothing to run (G-577).
  const peekCitation = readAs && !decisionRef && !measureRef && citationReady && parsedCitation ? parsedCitation : null;
  const peek = useArticlePeek(peekCitation);
  const peekParts = articleEntryParts(peek.text, peek.struck);
  // «Le decisioni che citano art. 2043 c.c.»: the question that comes next, one row under the article (rifinitura 2).
  // An Italian norm only: the Union's acts have their case law on the article's page.
  const citingNorm = peekCitation && peekCitation.act_type && peekCitation.article && !EU_ACT.test(peekCitation.act_type)
    ? { tipo_atto: peekCitation.act_type, numero_articolo: peekCitation.article, ...(peekCitation.act_number ? { numero_atto: peekCitation.act_number } : {}), ...(peekCitation.date ? { data: peekCitation.date } : {}) }
    : null;
  const readAsRow = readAs ? (
    <Command.Group className="shrink-0 pt-1">
      {/* Rifinitura 2 (C8): a line of an index, «che cosa è, come si chiama, che cosa dice», then what Enter does. */}
      <PaletteRow value="lettura del campo" onSelect={readAs.run} className={ENTRY_ROW} label={`${readAs.text} · ${readAs.action}`}>
        <ChosenEntry value="lettura del campo">
          {(chosen) => (
            <PaletteEntry
              kind={readAs.kind}
              name={readAs.text}
              rubrica={peekCitation ? peekParts.rubrica : undefined}
              particulars={peekCitation ? peekParts.particulars : undefined}
              passage={peekCitation ? peekParts.passage : undefined}
              action={readAs.action}
              chosen={chosen}
            />
          )}
        </ChosenEntry>
      </PaletteRow>
      {citingNorm && (
        <PaletteRow value="decisioni che citano" label={`Le decisioni che citano ${citationPreview} · Cerca`} onSelect={() => { openTopicSearch({ norma: citingNorm, normaLabel: citationPreview ?? undefined }, `Giurisprudenza: ${citationPreview}`); done(); onShowSearch?.(); }} className={ENTRY_ROW}>
          <ChosenEntry value="decisioni che citano">
            {(chosen) => <PaletteEntry kind="Sentenze" plain name={`Le decisioni che citano ${citationPreview}`} action="Cerca" chosen={chosen} />}
          </ChosenEntry>
        </PaletteRow>
      )}
      {notice && !decisionRef && <p className={QUIET_LINE}>{notice}</p>}
    </Command.Group>
  ) : step !== 'select_act' ? null
    : choices.length > 0 ? (
      <Command.Group className="shrink-0 pt-2" heading="Quale atto?">
        {choices.map(({ citation, display }) => {
          const act = display ?? formatParsedCitation({ ...citation, article: undefined });
          const text = citation.article ? `art. ${citation.article}, ${act}` : act;
          return (
            <PaletteRow key={text} value={`scelta ${text}`} onSelect={() => searchCitation(citation)} className="min-h-10 gap-2.5 text-sm">
              <FileText size={16} aria-hidden className="shrink-0 text-ink-500 dark:text-ink-400" />
              <span className="min-w-0 flex-1 truncate font-medium text-ink-900 dark:text-ink-50">{text}</span>
            </PaletteRow>
          );
        })}
      </Command.Group>
    )
    : refusal ? <p className={cn('shrink-0 pt-2', QUIET_LINE)}>{refusal}</p>
    : null;

  // ── «Scegli l'atto» ─────────────────────────────────────────────────────────────────────────────
  // A decision or a norm read in the box is `readAs`'s row, which takes the columns' place.
  const noActLine = resolvingRemotely
    ? "Cerco l'atto… riconosco i nomi per esteso, non solo le sigle"
    : 'Nessun atto con questo nome';

  // The tour's second step points here (`#command-palette-results`): an id given to `Command.List` is
  // replaced by cmdk's own, so it lives on a container of ours.
  const courtColumn = (
    <div id="command-palette-results">
      <div aria-hidden className={COLUMN_TITLE}>Scegli la corte</div>
      {PALETTE_COURTS.map((group) => (
        <Command.Group key={group.heading} heading={group.heading} className={GROUP_WITH_HEADING}>
          {group.courts.map(([name, head]) => (
            <PaletteRow
              key={name}
              value={`corte ${name}`}
              onSelect={() => {
                setInputValue(head);
                boxRef.current?.focus();
              }}
            >
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span className={cn('shrink-0', SUBTLE)}>{head.trim()}</span>
            </PaletteRow>
          ))}
        </Command.Group>
      ))}
    </div>
  );
  // With words in the box the courts step aside (an Enter would choose the first one): the line says what is missing.
  const actColumn = kind === 'sentenza' ? (typedWords ? null : courtColumn) : (
    <div id="command-palette-results">
      <div aria-hidden className={COLUMN_TITLE} data-cascade="" style={{ '--cascade': 0 } as CSSProperties}>Scegli l'atto</div>
      {actGroups.length === 0 && <p className={QUIET_LINE}>{noActLine}</p>}
      {actGroups.map((group, g) => (
        <Command.Group
          key={group.heading}
          heading={group.heading}
          className={GROUP_WITH_HEADING}
          {...atCascade(cascadeSlot(actGroups, g, 0))}
        >
          <>
            {group.acts.map((act, a) => (
              <PaletteRow
                key={act.value}
                value={`atto ${act.value}`}
                onSelect={() => handleSelectAct(act.value)}
                cascade={cascadeSlot(actGroups, g, a)}
              >
                <span className="min-w-0 flex-1 line-clamp-2">
                  <span className="text-ink-900 dark:text-ink-50"><Matched text={act.name} query={inputValue} /></span>
                  {act.abbreviation && <span className={SUBTLE}> · <Matched text={act.abbreviation} query={inputValue} /></span>}
                </span>
              </PaletteRow>
            ))}
          </>
        </Command.Group>
      ))}
    </div>
  );

  // ── «A portata di mano» ─────────────────────────────────────────────────────────────────────────
  const hiddenQuickNorms = typed ? 0 : quickNorms.length - visibleQuickNorms.length;
  const hiddenAliases = typed ? 0 : sortedAliases.length - visibleAliases.length;
  const atHandColumn = (
    <div>
      <div aria-hidden className={COLUMN_TITLE} data-cascade="" style={{ '--cascade': 0 } as CSSProperties}>A portata di mano</div>

      {(!typed || visibleQuickNorms.length > 0) && (
        <Command.Group
          id="command-palette-quick-norms"
          heading="Preferiti"
          {...atCascade(1)}
          // The heading is 44 px at every width, taller than «Gestisci» (44 on a phone, 36 from md), which sits in it and covers no row.
          className={cn('relative', GROUP_WITH_HEADING, '[&_[cmdk-group-heading]]:flex [&_[cmdk-group-heading]]:min-h-[44px] [&_[cmdk-group-heading]]:items-end')}
        >
          <Button
            type="button"
            variant="link"
            onClick={handleOpenQuickNormsManager}
            onKeyDown={keepKeys}
            className="absolute right-3 top-0 md:top-1"
          >
            Gestisci
          </Button>
          {quickNorms.length === 0 ? (
            <p className={QUIET_LINE}>Nessun preferito: «Aggiungi alle norme rapide», nel menu ⋯ di un articolo, lo porta qui</p>
          ) : (
            <>
              {visibleQuickNorms.map((qn) => (
                <PaletteRow key={qn.id} value={`preferito ${qn.id}`} onSelect={() => handleSelectQuickNorm(qn.id)}>
                  <Zap size={14} aria-hidden className="shrink-0 fill-amber-500 text-amber-600 dark:text-amber-400" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-ink-900 dark:text-ink-50"><Matched text={qn.label} query={inputValue} /></span>
                    <span className={cn('block truncate text-xs', SUBTLE)}>{paletteActName(qn.searchParams.act_type)}</span>
                  </span>
                </PaletteRow>
              ))}
            </>
          )}
          {hiddenQuickNorms > 0 && (
            <PaletteRow value="preferiti tutti" onSelect={handleOpenQuickNormsManager} className="text-toga-700 dark:text-toga-300">
              Tutti i preferiti ({quickNorms.length})
            </PaletteRow>
          )}
        </Command.Group>
      )}

      {(!typed || visibleAliases.length > 0 || showAliasDoor) && (
        <Command.Group heading="I tuoi alias" className={GROUP_WITH_HEADING} {...atCascade(2)}>
          {/* At rest this line is the only trace the presets leave. */}
          {presetEntries.length > 0 && (
            <p className={cn('truncate px-3 pb-1 text-xs', SUBTLE)}>
              +{presetEntries.length} già pronti{presetHint && `: ${presetHint}…`}
            </p>
          )}
          <>
          {visibleAliases.map((alias) => (
            <PaletteRow key={alias.id} value={`alias ${alias.id}`} onSelect={() => handleSelectAlias(alias)}>
              <Tag size={14} aria-hidden className={ROW_ICON} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink-900 dark:text-ink-50"><Matched text={alias.trigger} query={inputValue} /></span>
                <span className={cn('block truncate text-xs', SUBTLE)}>→ {alias.expandTo}</span>
              </span>
            </PaletteRow>
          ))}
          </>
          {/* The door to the manager. Rendered whatever the user owns, on purpose: gated on owning an
              alias, it hid the only way to make the first one. A row of the list, so typing «alias»
              finds it. */}
          {showAliasDoor && (
            <PaletteRow value="alias gestisci crea scorciatoie" onSelect={handleOpenAliasManager} className="text-toga-700 dark:text-toga-300">
              {hasAliases ? <Settings2 size={14} aria-hidden className="shrink-0" /> : null}
              <span className="min-w-0 flex-1 truncate underline-offset-2 hover:underline">
                {hasAliases ? `Gestisci alias${hiddenAliases > 0 ? ` (${sortedAliases.length})` : ''}` : 'Crea un alias'}
              </span>
            </PaletteRow>
          )}
        </Command.Group>
      )}

      {showHistoryDoor && (
        <Command.Group heading="Cronologia" className={GROUP_WITH_HEADING} {...atCascade(3)}>
          <PaletteRow value="cronologia letto di recente" onSelect={handleOpenHistory}>
            <Clock size={14} aria-hidden className={ROW_ICON} />
            <span className="min-w-0 flex-1 truncate">Le norme e le sentenze che hai aperto</span>
          </PaletteRow>
          {onOpenNotes && (
            <PaletteRow value="tutte le note ed evidenziazioni" onSelect={handleOpenNotes}>
              <StickyNote size={14} aria-hidden className={ROW_ICON} />
              <span className="min-w-0 flex-1 truncate">{ALL_NOTES}</span>
            </PaletteRow>
          )}
        </Command.Group>
      )}

      {(showRassegneDoor || showMeasuresDoor) && (
        <Command.Group heading="Fonti" className={GROUP_WITH_HEADING} {...atCascade(4)}>
          {showRassegneDoor && (
            <PaletteRow value={RASSEGNE_DOOR_WORDS} onSelect={handleOpenRassegnePage}>
              <BookOpen size={14} aria-hidden className={ROW_ICON} />
              <span className="min-w-0 flex-1 truncate">Rassegne del Massimario</span>
            </PaletteRow>
          )}
          {showMeasuresDoor && (
            <PaletteRow value={MEASURES_DOOR_WORDS} onSelect={handleOpenMeasuresPage}>
              <Landmark size={14} aria-hidden className={ROW_ICON} />
              <span className="min-w-0 flex-1 truncate">Prassi e autorità</span>
            </PaletteRow>
          )}
        </Command.Group>
      )}

      {/* Presets — only while the user is typing, under their own heading. */}
      {visiblePresets.length > 0 && (
        <Command.Group heading="In dotazione · non devi crearli" className={GROUP_WITH_HEADING}>
          <>
          {visiblePresets.map(([trigger, preset]) => (
            <PaletteRow key={trigger} value={`preset ${trigger}`} onSelect={() => handleSelectPreset(trigger)}>
              <Library size={14} aria-hidden className={ROW_ICON} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink-900 dark:text-ink-50"><Matched text={trigger} query={inputValue} /></span>
                <span className={cn('block truncate text-xs', SUBTLE)}>
                  → {[paletteActName(preset.act_type), preset.act_number && `n. ${preset.act_number}`, preset.date]
                    .filter(Boolean)
                    .join(' ')}
                </span>
              </span>
            </PaletteRow>
          ))}
          </>
        </Command.Group>
      )}
    </div>
  );

  // ── «Le tue note» ───────────────────────────────────────────────────────────────────────────────
  // Three at most, and only when there are: no empty group. While the server still names the act they wait, or they would
  // stand first in the list for a moment.
  const noteRows = ownNotes && ownNotes.answer !== 'error' ? ownNotes.answer : [];
  const notesGroup = !resolvingRemotely && ownNotes && (ownNotes.answer === 'error' || noteRows.length > 0) ? (
    <Command.Group className={cn('shrink-0', GROUP_WITH_HEADING)} heading={<span className="flex items-baseline justify-between gap-3">Le tue note<span className="text-xs font-normal normal-case tracking-normal">le vedi solo tu</span></span>}>
      {ownNotes.answer === 'error' ? (
        <p className={QUIET_LINE} onKeyDown={keepKeys}>
          {NOTES_UNREADABLE} <Button type="button" variant="link" onClick={ownNotes.retry}>Riprova</Button>
        </p>
      ) : (
        <>
          {noteRows.map((note) => {
            const target = readOwnNoteTarget(note.normaKey);
            const entry = <OwnNoteEntry note={note} label={target.label} />;
            return target.kind === 'unknown' ? <div key={note.id} className={cn(ROW, ENTRY_ROW, 'cursor-default')}>{entry}</div> : (
              <PaletteRow key={note.id} value={`${NOTE_ROW}${note.id}`} onSelect={() => handleOpenNote(note)} unmarked className={cn(ENTRY_ROW, NOTE_HOVER)}>
                {entry}
              </PaletteRow>
            );
          })}
          {onOpenNotes && (
            <PaletteRow value={`${NOTE_ROW}tutte`} onSelect={handleOpenNotes} unmarked className={NOTE_HOVER}>
              <span className="underline underline-offset-2">{ALL_NOTES}</span>
            </PaletteRow>
          )}
        </>
      )}
    </Command.Group>
  ) : null;

  // ── The body of each step ───────────────────────────────────────────────────────────────────────
  // «A portata di mano» has rows: something saved at rest, or a match while typing.
  const atHandHasRows = typed
    ? visibleQuickNorms.length > 0 || visibleAliases.length > 0 || showAliasDoor || showHistoryDoor || showRassegneDoor || showMeasuresDoor || visiblePresets.length > 0
    : quickNorms.length > 0 || hasAliases;
  // «Sentenza» locked with words typed: a favourite norm or an alias would be the first row, and Enter would open a norm.
  const atHandShown = !(kind === 'sentenza' && typed);
  const selectBody = (
    <Command.List
      // `min-h-0`: in a panel as tall as its content, up to its maximum, the list may shrink below its rows — the
      // columns then scroll — instead of holding the panel at its full length. A flex column all the way down (a percentage height finds nothing definite in a panel sized by its content).
      className={cn('px-2', isDesktop && 'flex min-h-0 flex-1 flex-col [&>[cmdk-list-sizer]]:flex [&>[cmdk-list-sizer]]:min-h-0 [&>[cmdk-list-sizer]]:flex-1 [&>[cmdk-list-sizer]]:flex-col')}
    >
      {decisionMissing && (
        <Command.Group className="shrink-0 pt-2">
          <p className={QUIET_LINE}>{DECISION_MISSING}</p>
        </Command.Group>
      )}
      {/* A court named with no citation to open: what to add, not a topic search (the owners, 12/12). */}
      {courtOnly && (
        <Command.Group className="shrink-0 pt-2">
          <p className={QUIET_LINE}>{COURT_ONLY_HINT}</p>
        </Command.Group>
      )}
      {/* A case of the Strasbourg Court named by its parties: the core opens it by its application, so ask for that. */}
      {eduNeedsApplication && (
        <Command.Group className="shrink-0 pt-2">
          <p className={QUIET_LINE}>{EDU_APPLICATION_HINT}</p>
        </Command.Group>
      )}
      {/* A topic, not a decision or a norm: its own line, over the two columns */}
      {topic && (
        <Command.Group className="shrink-0 pt-2">
          <PaletteRow value={`cerca-sentenze ${topic}`} onSelect={handleSearchTopic} className={ENTRY_ROW} label={topicSearchLabel(topic)}>
            {/* Rifinitura 2 (C6): the row says where it searches, as the page will */}
            <ChosenEntry value={`cerca-sentenze ${topic}`}>
              {(chosen) => (
                <PaletteEntry
                  kind="Tema"
                  name={`«${topic}»`}
                  particulars={TOPIC_SOURCES}
                  action="Cerca nelle decisioni"
                  chosen={chosen}
                />
              )}
            </ChosenEntry>
          </PaletteRow>
        </Command.Group>
      )}
      {topic && rassegne?.answer === 'error' && (
        <Command.Group heading="Rassegne" className={cn('shrink-0', GROUP_WITH_HEADING)}>
          <p className={QUIET_LINE}>Le rassegne non rispondono al momento.</p>
        </Command.Group>
      )}
      {topic && rassegnePage && (
        <Command.Group heading="Rassegne" className={cn('shrink-0', GROUP_WITH_HEADING)}>
          {rassegnePage.items.slice(0, 3).map((passo) => (
            <PaletteRow key={passo.id} value={`rassegna ${passo.id}`} onSelect={() => handleOpenRassegne(passo.id)}>
              <BookOpen size={14} aria-hidden className={ROW_ICON} />
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate text-xs', SUBTLE)}>{provenance(passo).split(' › ')[0]}</span>
                <span className="line-clamp-2">{passo.testo}</span>
              </span>
            </PaletteRow>
          ))}
          <PaletteRow value="rassegne tutti i passi" onSelect={() => handleOpenRassegne()}>
            <List size={14} aria-hidden className={ROW_ICON} />
            <span className="min-w-0 flex-1 font-medium">Tutti i passi</span>
            <span className={cn('shrink-0 text-xs', SUBTLE)}>{rassegnePage.total.toLocaleString('it-IT')}</span>
          </PaletteRow>
        </Command.Group>
      )}
      {readAsRow ? (
        // The row of what the box reads, with its preview in it (rifinitura 2: no second column beside), then only what
        // still matches (a favourite «Art. 2043 c.c.», an alias, an act), in one column.
        <>
          {readAsRow}
          <Column desktop={isDesktop} className={isDesktop ? 'flex-1' : undefined}>
            {notesGroup}
            {atHandHasRows && atHandShown && atHandColumn}
            {actGroups.length > 0 && actColumn}
          </Column>
        </>
      ) : (
        // The columns stay the same element with the notes and without: drawn anew, they would lose the row chosen.
        <>
        {topic && notesGroup && <Column key="notes" desktop={isDesktop}>{notesGroup}</Column>}
        <div key="columns" className={cn(isDesktop ? 'grid min-h-0 flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-2' : 'flex flex-col',
          // The notes give way first: the columns keep three rows, when they hold any.
          isDesktop && notesGroup && (actGroups.length > 0 || atHandHasRows) && 'min-h-36')}>
          {/* The order drawn is the keyboard's. On a computer the acts come first: the row chosen as the menu
              opens is the first act. On a phone «A portata di mano» comes first when it holds something, so a
              favourite is not under forty acts. */}
          {!isDesktop && atHandHasRows && atHandShown && <Column desktop={isDesktop}>{atHandColumn}</Column>}
          {/* C6: under a topic, a column with only its title («Scegli l'atto · Nessun atto con questo nome», «A portata
              di mano» empty) said nothing: a column is drawn when it holds a row. */}
          {!(topic && actGroups.length === 0) && <Column desktop={isDesktop}>{actColumn}</Column>}
          {(isDesktop || !atHandHasRows) && atHandShown && !(topic && !atHandHasRows) && (
            <Column desktop={isDesktop} className={isDesktop ? 'pl-2' : undefined}>{atHandColumn}</Column>
          )}
        </div>
        {!topic && notesGroup && <Column key="notes" desktop={isDesktop}>{notesGroup}</Column>}
        </>
      )}
    </Command.List>
  );

  const detailsBody = (
    <div className="space-y-3 px-4 py-4" onKeyDown={keepKeys}>
      <p className="text-sm text-ink-700 dark:text-ink-200">
        Stai consultando: <span className="font-medium text-ink-900 dark:text-ink-50">{selectedActLabel}</span>
      </p>
      {step === 'input_article' && actNumber && actDate && (
        <p className={cn('text-xs', SUBTLE)}>{selectedActLabel} n. {actNumber} del {actDate}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="primary"
          onClick={step === 'input_details' ? handleSubmitDetails : handleSubmitArticle}
          disabled={step === 'input_details' ? (!actNumber || !actDate) : !article}
        >
          {step === 'input_details' ? 'Continua' : "Apri l'articolo"}
        </Button>
        {/* The other door: leave with the act's index instead of one article. Offered on the
            article step, where the act (and its details, when required) is already settled. */}
        {step === 'input_article' && onBrowseStructure && (
          <Button type="button" variant="secondary" icon={<List size={16} aria-hidden />} onClick={handleBrowse}>
            Apri l'indice e sfoglia
          </Button>
        )}
      </div>
    </div>
  );

  const body = (
    <motion.div
      key={step}
      {...stepMotion}
      data-opening={opening ? '' : undefined}
      className={cn(isDesktop ? 'flex min-h-0 flex-1 flex-col' : 'flex-1')}
    >
      {step === 'select_act' ? selectBody : detailsBody}
    </motion.div>
  );

  // ── «Filtri avanzati» and the keys ──────────────────────────────────────────────────────────────
  const filtersBlock = (
    <div className="shrink-0 border-t border-ink-200 dark:border-ink-800" onKeyDown={keepKeys}>
      {/* Rifinitura 2 (C8): filters and keys on one line at the foot, the filters' state in words beside them. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1.5 pl-1.5 pr-3 font-sans text-xs">
        {/* bare-button: the filters' disclosure, its state in words beside it. */}
        <button
          type="button"
          onClick={() => setShowAdvancedFilters(value => !value)}
          aria-expanded={showAdvancedFilters}
          aria-controls={showAdvancedFilters ? 'command-palette-filters' : undefined}
          className={cn('inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-ink-900 hover:bg-ink-200/60 md:min-h-8 dark:text-ink-50 dark:hover:bg-ink-800/60', FOCUS_RING, showAdvancedFilters && 'bg-ink-200/90 dark:bg-ink-800/95')}
        >
          <SlidersHorizontal size={16} aria-hidden />
          Filtri avanzati
          <ChevronDown size={14} aria-hidden className={cn('transition-[rotate] duration-(--dur-press) motion-reduce:transition-none', showAdvancedFilters && 'rotate-180')} />
        </button>
        <span className={cn('tabular-nums', activeFilters > 0 ? 'font-medium text-ink-900 dark:text-ink-50' : 'text-ink-500 dark:text-ink-400')}>
          {activeFiltersLabel(filters)}
        </span>
        {isDesktop && (
          <span className="ml-auto inline-flex items-center gap-1 whitespace-pre text-ink-500 dark:text-ink-400">
            <Key>↑</Key><Key>↓</Key> Scorri  <Key>↵</Key> Apri  <Key>Esc</Key> Chiudi
          </span>
        )}
      </div>
      {showAdvancedFilters && (
        <div id="command-palette-filters" className="flex flex-wrap items-end gap-x-4 gap-y-3 px-4 pb-3 text-xs">
          <div className="w-40">
            <Select
              label="Fonte"
              value={filters.source}
              onChange={(event) => setFilters(previous => ({ ...previous, source: event.target.value as SearchFilters['source'] }))}
            >
              <option value="all">Tutte le fonti</option>
              <option value="normattiva">Normattiva</option>
              <option value="eurlex">EUR-Lex</option>
            </Select>
          </div>
          <div className="w-24">
            <Input label="Dall'anno" type="number" inputMode="numeric" placeholder="1990" value={filters.yearFrom ?? ''} onChange={(event) => setFilters(previous => ({ ...previous, yearFrom: event.target.value ? Number(event.target.value) : undefined }))} className="px-3" />
          </div>
          <div className="w-24">
            <Input label="All'anno" type="number" inputMode="numeric" placeholder="2024" value={filters.yearTo ?? ''} onChange={(event) => setFilters(previous => ({ ...previous, yearTo: event.target.value ? Number(event.target.value) : undefined }))} className="px-3" />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-sm text-ink-800 md:min-h-9 dark:text-ink-100">
            {/* bare-input: a checkbox inside its label, the label the 44 px target. */}
            <input type="checkbox" className="size-4 accent-toga-600" checked={filters.onlyHistorical} onChange={(event) => setFilters(previous => ({ ...previous, onlyHistorical: event.target.checked }))} />
            Solo versioni storiche
          </label>
        </div>
      )}
    </div>
  );

  const content = (
    <Command
      id="command-menu-root"
      label="Menu di ricerca"
      shouldFilter={false}
      value={chosenRow}
      onValueChange={(value) => {
        if (!value.startsWith(NOTE_ROW) || movedNow.current) setChosenRow(value);
        // A note never becomes the chosen row by itself. cmdk has already marked it: only a value that changes takes the
        // mark away, so «no row» is written in two ways.
        else setChosenRow((was) => (was === NO_ROW[0] ? NO_ROW[1] : NO_ROW[0]));
      }}
      ref={bandRef}
      // On a computer it holds no room in the page: the sheet and its veil hang from here, over what follows.
      className={cn('shrink-0', isDesktop && 'relative z-40')}
    >
      {/* One live region for the whole life of the palette, its text changing: a region that
          appears already holding its text is often not announced. */}
      <p role="status" className="sr-only">
        {decisionRef
          ? `Sentenza: ${formatDecisionShort(decisionRef)}. Invio per aprire.`
          : measureRef ? `Provvedimento: ${measureReferenceLabel(measureRef)}. Invio per aprire.`
          : waiting ? 'Cerco l’atto… la ricerca parte appena lo trovo.'
          : parsedCitation && citationPreview
            ? `${preview!.text}${preview!.text.endsWith('.') ? '' : '.'} ${citationReady ? 'Premi Invio per cercare.' : 'Premi Invio per completare.'}${notice ? ` ${notice}` : ''}`
            : resolvingRemotely
              ? 'Cerco l’atto…'
              : choices.length > 0 ? `Il nome indica ${choices.length} atti: scegli quale.`
              : refusal ?? (decisionMissing ? DECISION_MISSING : courtOnly ? COURT_ONLY_HINT : eduNeedsApplication ? EDU_APPLICATION_HINT : topic ? `${topicSearchLabel(topic)}.` : '')}
      </p>
      {/* The field in the bar: it grows out of the pill or the field it opens from, and goes back into it (LC69, LC81).
          A portal into the bar's own slot, in the page's flow: React's context and events stay the menu's. */}
      {fieldOut && place.slot && createPortal(
        <IslandSurface
          ref={fieldBoxRef}
          open={isOpen}
          onClosed={() => setFieldOut(false)}
          source={place.source}
          hideSource
          timing={SEARCH_TIMING}
          contentBlur={SEARCH_BLUR}
          surfaceClassName=""
          contentClassName="relative flex min-w-0 items-center"
          className="w-full max-w-3xl"
        >
          {fieldRow}
        </IslandSurface>,
        place.slot,
      )}
      {/* Rifinitura 2 (C8, G-808…G-818): on a computer a sheet over the page, under the bars, on a veil that keeps the
          page in view and closes it at a click; it no longer pushes the page down (it reverses L-75). On a phone the
          band stays in the flow, the page's width, as tall as the screen leaves. */}
      {isDesktop && (
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="veil"
              aria-hidden
              data-palette-veil=""
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: still ? 0 : dur.pop, ease: ease.out }}
              onPointerDown={onClose}
              className="absolute inset-x-0 top-0 h-[100dvh] bg-[color-mix(in_oklab,hsl(var(--background))_55%,transparent)] backdrop-blur-[2px] backdrop-saturate-[0.9]"
            />
          )}
        </AnimatePresence>
      )}
      <Expand open={isOpen} keepMounted={prepared} followContent={false} timing={SEARCH_TIMING} initialFocusRef={boxRef} role="region" aria-label="Menu di ricerca" data-palette-band="" className={isDesktop ? 'pointer-events-none absolute inset-x-0 top-0' : undefined}>
        <div className={cn(isDesktop ? 'px-6 pb-6 pt-2' : 'border-b border-slate-200 dark:border-slate-800', overBar && 'pt-[calc(3.5rem+env(safe-area-inset-top))]')}>
          <div
            style={{ ['--palette-max-h' as string]: isDesktop
              ? 'min(40rem, calc(100dvh - 12rem))'
              : `calc(${shownHeight ? `${shownHeight}px` : '100dvh'} - 3.5rem - env(safe-area-inset-top))` }}
            className={cn('mx-auto flex w-full flex-col', isDesktop
              // the band takes no press around the sheet: there it is the veil's, which closes it
              ? 'pointer-events-auto max-h-[var(--palette-max-h)] max-w-[46rem] overflow-hidden rounded-[18px] border border-ink-300 bg-card shadow-lg dark:border-ink-700'
              : 'h-[var(--palette-max-h)] max-w-3xl')}
          >
            <div className="shrink-0">
              {!inBar && fieldRow}
              {fieldLine}
              {step === 'select_act' && kindSelector}
            </div>
            {isDesktop ? (
              <>
                {body}
                {filtersBlock}
              </>
            ) : (
              // On a phone the field stays at the top and the rest scrolls under it.
              <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
                {body}
                {filtersBlock}
              </div>
            )}
          </div>
        </div>
      </Expand>
    </Command>
  );

  return content;
}

import { useCallback, useState, useRef, useEffect, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { MenuSurface } from '../ui/MenuSurface';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Link2, Unlink, FileText, Bookmark, Download, GraduationCap, Plug, Search, Users, BellRing, Folder, FolderOpen, CalendarCheck, MessagesSquare, Clock, Moon, Sun, Settings, LogOut, Shield, Keyboard, Scale, Network, ScrollText, Bug, Repeat, ChartColumn, Layers, ClipboardCheck, LibraryBig, PanelLeftClose, PanelLeftOpen, PenLine, Route, LayoutDashboard, BookUser, Banknote, ShieldCheck, LockKeyhole, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { isMerltEnabled } from '../../features/merlt/featureFlag';
import { isMerltGraphEnabled } from '../../features/merlt/graph/featureFlag';
import { SectionSwitcher } from '../../features/sections/SectionSwitcher';
import { SectionTabs } from '../../features/sections/SectionTabs';
import { useSection } from '../../features/sections/useSection';
import { homeOn } from '../../features/sections/sections';
import { getOnlineState, openOnWeb, requestOnlineSignIn, signOutOnline } from '../../services/localOnline';
import { PALETTE_SHORTCUT, focusSearchField } from '../../utils/searchFieldControl';
import { useAuth } from '../../hooks/useAuth';
import { useForumNotifications } from '../../hooks/useForumNotifications';
import type { ServiceHealthReading } from '../../hooks/useServiceHealth';
import { ServiceHealthDot, ServiceHealthMenuEntry } from '../ui/ServiceHealthMenuEntry';
import { serviceHealthLabel, serviceHealthNeedsNotice } from '../../utils/serviceHealth';
import { Z_INDEX } from '../../constants/zIndex';
import { REPEAT_CLOSE, REPEAT_OPEN, dur, ease, spring } from '../../lib/motion';
import { BookMark } from '../ui/BookMark';
import { LexCraftLogo } from '../ui/LexCraftLogo';
import type { SidebarLayout } from './sidebarWidth';
import { CountBadge, NavGroup, NavItem, SidebarTooltip } from './SidebarNav';
import { SIDEBAR_SMALL_TEXT, SIDEBAR_TOGGLE_TEXT, useSidebarLabel } from './sidebarText';
import { ForumFollowed, LearnCourses, LearnSimulations, OpenReadings } from './SidebarContents';
import { useReviewLine } from './sidebarReads';
import { plannerStore } from '../features/planner/plannerStore';
import { useAppStore } from '../../store/useAppStore';
import { corpusPractices } from '../../utils/practice';
import { todayCountLabel } from '../features/planner/taskDates';
import { useWorkStatus } from '../features/work/useWorkStatus';
import { useShownHere, useSurface } from '../../hooks/useSurface';
import { APP_DOWNLOAD, useDownloadShownHere } from '../features/download/appDownload';
import { useCoursesSwitch } from '../features/studia/corsi/coursesSwitch';
import { useTracesSwitch } from '../features/studia/tracce/tracesSwitch';

interface SidebarProps {
  theme: string;
  toggleTheme: () => void;
  isOpen: boolean;
  closeMobile: () => void;
  openSettings: () => void;
  openKeyboardShortcuts: () => void;
  /** Opens «Segnala un problema» (LC92, `/impostazioni#segnala`): the bug beside «Impostazioni» and an entry of the
   *  user menu, at every width (the rail has no «Impostazioni» at its foot). Not given, neither. */
  openFeedback?: () => void;
  /** Icons only (the desktop between `lg` and `xl`, or narrowed), icons and words (from `xl`), or the
   *  phone's drawer (icons and words, rows of 44 px). */
  layout?: SidebarLayout;
  /** Narrows or widens the desktop bar; given only where the words fit (`xl`). */
  onToggleWide?: () => void;
  /** `Layout`'s one probe of the services: the user menu's «Stato dei servizi» and the dot on the user button. */
  serviceHealth: ServiceHealthReading;
  /** The logo's sweep is due (once a browser session, `Layout`): it plays as the bar appears. Never in the rail. */
  logoSweep?: boolean;
}

const menuItemClass = "w-full flex items-center gap-3 px-4 py-2.5 min-h-[44px] md:min-h-0 text-sm focus-visible:outline-none focus-visible:bg-slate-100 dark:focus-visible:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer";

/** The unread "a saved norm changed" notifications, as words: the avatar's name and the menu's entry carry them. */
function normaChangesLabel(count: number): string {
  return count === 1 ? '1 norma salvata cambiata' : `${count} norme salvate cambiate`;
}

/** The pages of LexCraft online the app's bar leads to (G-788): Learn and the Forum live on the web. */
const WEB_LINKS: readonly { label: string; path: string; icon: LucideIcon }[] = [
  { label: 'Learn', path: '/learn', icon: GraduationCap },
  { label: 'Forum', path: '/forum', icon: Users },
];

/**
 * The app's link to LexCraft online, as its local server says it (`/local/online`): whether this build has an online
 * origin (`available`: the links to the browser and the account's entry are drawn only then; without one they would lead
 * nowhere) and whether an account is connected. Asked in the app only, and again each time `refresh` is called (the
 * menu's opening: the lawyer may have connected or left from the app's own menu meanwhile).
 */
function useAppOnline(inApp: boolean): { available: boolean; signedIn: boolean; refresh: () => void } {
  const [state, setState] = useState({ available: false, signedIn: false });
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!inApp) return undefined;
    let live = true;
    getOnlineState().then(
      (read) => live && setState({ available: read?.available === true, signedIn: read?.signedIn === true }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [inApp, asked]);
  const refresh = useCallback(() => setAsked((n) => n + 1), []);
  return { available: inApp && state.available, signedIn: inApp && state.signedIn, refresh };
}

/**
 * A link of the app's bar to a page of LexCraft online (G-788, Guglielmo 14/12): Learn and the Forum, at the bar's foot.
 * It asks the app to open the page in the system browser (`openOnWeb`); the window stays where it is. The arrow says it
 * leaves the app, and so does the name.
 */
function WebLink({ label, path, icon: Icon, layout, onOpened }: { label: string; path: string; icon: LucideIcon; layout: SidebarLayout; onOpened: (said: string) => void }) {
  const { shown, hide, handlers } = useSidebarLabel();
  const [el, setEl] = useState<HTMLButtonElement | null>(null);
  const words = layout !== 'rail';
  const name = `${label}, si apre nel browser`;
  return (
    // bare-button: a row of the bar drawn as its entries (icon, word, the arrow out), as the narrow/widen control.
    <button
      ref={setEl}
      type="button"
      aria-label={name}
      onClick={() => {
        hide();
        openOnWeb(path).then(
          () => onOpened(`${label} si apre nel browser.`),
          () => onOpened('Non riesco ad aprire il browser: riprova tra poco.'),
        );
      }}
      {...(words ? {} : handlers)}
      className={cn(
        "flex shrink-0 items-center rounded-full text-sm transition-colors duration-(--dur-pop)",
        words ? cn("w-full gap-3 pl-3 pr-2", layout === 'drawer' ? "h-11" : "h-9") : "h-11 w-11",
        SIDEBAR_TOGGLE_TEXT,
        "hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100",
        "focus-visible:outline-none ",
      )}
    >
      <span className={cn("grid shrink-0 place-items-center", words ? "h-5 w-5" : "h-11 w-11")}><Icon size={words ? 18 : 20} strokeWidth={words ? 1.5 : 1.75} aria-hidden /></span>
      {words && (
        <>
          <span aria-hidden className="min-w-0 flex-1 truncate whitespace-nowrap text-left text-sm font-medium">{label}</span>
          <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden className={cn("shrink-0", SIDEBAR_SMALL_TEXT)} />
        </>
      )}
      <AnimatePresence>
        {!words && shown && <SidebarTooltip anchor={el} label={label} hint="si apre nel browser" onDismiss={hide} />}
      </AnimatePresence>
    </button>
  );
}

/** The desktop's control that narrows the bar to its icons or widens it to its words. */
function WidthToggle({ layout, onToggle }: { layout: SidebarLayout; onToggle: () => void }) {
  const { shown, hide, handlers } = useSidebarLabel();
  const [el, setEl] = useState<HTMLButtonElement | null>(null);
  const wide = layout === 'wide';
  const label = wide ? 'Riduci la barra laterale' : 'Allarga la barra laterale';
  const Icon: LucideIcon = wide ? PanelLeftClose : PanelLeftOpen;
  return (
    <button
      ref={setEl}
      type="button"
      aria-label={label}
      onClick={() => {
        hide();
        onToggle();
      }}
      {...(wide ? {} : handlers)}
      className={cn(
        "flex shrink-0 items-center rounded-full text-sm transition-colors duration-(--dur-pop)",
        wide ? "h-9 pl-3 gap-3" : "h-11",
        SIDEBAR_TOGGLE_TEXT,
        "hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100",
        "focus-visible:outline-none ",
        wide ? "w-full overflow-hidden" : "w-11",
      )}
    >
      <span className={cn("grid shrink-0 place-items-center", wide ? "h-5 w-5" : "h-11 w-11")}><Icon size={wide ? 18 : 20} strokeWidth={wide ? 1.5 : 1.75} aria-hidden /></span>
      {wide && <span aria-hidden className="min-w-0 truncate whitespace-nowrap text-sm font-medium">Riduci</span>}
      <AnimatePresence>
        {!wide && shown && <SidebarTooltip anchor={el} label={label} onDismiss={hide} />}
      </AnimatePresence>
    </button>
  );
}

export function Sidebar({ theme, toggleTheme, isOpen, closeMobile, openSettings, openKeyboardShortcuts, openFeedback, layout = 'rail', onToggleWide, serviceHealth, logoSweep = false }: SidebarProps) {
  const navigate = useNavigate();
  const { user, isAdmin, isValidator, logout } = useAuth();
  const coursesOn = useCoursesSwitch() === 'on';
  const tracesOn = useTracesSwitch() === 'on';
  const { section, active } = useSection();
  const { count: forumNotifications } = useForumNotifications(!!user);
  // Overdue plus today's tasks (`PlannerHost` reads them): beside «Attività», Work's and Learn's each (LC130).
  // Work's gestionale (Pietra 2): its «Quadro» is listed only where the core answers `/api/work/status` (the desktop app).
  const gestionale = useWorkStatus().state === 'present';
  // Where each function lives (`config/surfaces.ts`): the user menu's entries ask it; the entries' links ask it themselves.
  const shown = useShownHere();
  // T198: «Scarica l’app» in the user menu, on the web only and once the surface is known.
  const downloadShown = useDownloadShownHere();
  // The desktop app is Work alone (G-788): no switcher, Learn and the Forum open in the browser from the bar's foot.
  const surface = useSurface() ?? 'web';
  const inApp = surface === 'app';
  const appOnline = useAppOnline(inApp);
  const webLinks = appOnline.available;
  const [webLinkSaid, setWebLinkSaid] = useState('');
  const todayCount = plannerStore((s) => s.todayCount?.work) ?? 0;
  const studyTodayCount = plannerStore((s) => s.todayCount?.learn) ?? 0;
  const forumTodayCount = plannerStore((s) => s.todayCount?.forum) ?? 0;
  // The web bar's contents (T200) are read only where they are in sight: with words (the phone's drawer once open, never
  // the rail) and on the web, known as such (before `/local/online` answers the app looks like the web).
  const contentsLive = useSurface() === 'web' && (layout === 'drawer' ? isOpen : layout !== 'rail');
  // Learn's «Oggi» says how many cards are due, read only in Learn.
  const reviewLine = useReviewLine(contentsLive && section === 'gymnasium', user?.id);
  // Cronologia lives in the user menu (the owner, 13 Oct 2026); the saved norms that changed are
  // counted on the avatar and on their own entry, which leads to the Scrivania where they are listed (L-88).
  const normaChanges = forumNotifications.normaChanges ?? 0;
  const practiceOpen = useAppStore((s) => corpusPractices(s.practices).length > 0);
  // The services pill is gone (S1): a fault shows as a dot on the user button, and its name says it.
  const servicesNotice = serviceHealthNeedsNotice(serviceHealth.snapshot.overall);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState({ bottom: 0, left: 0, maxHeight: 0 });

  const logoReduce = useReducedMotion();
  const words = layout !== 'rail';

  // Placed when it opens, in the same update, so its first paint has its height bounded before an entry takes
  // focus (opened on «Esci» in a low window, the focused entry would otherwise end up out of view).
  const placeMenu = () => {
    if (!userButtonRef.current) return;
    const rect = userButtonRef.current.getBoundingClientRect();
    // Beside the rail's avatar, aligned to its bottom; over the wider button of the bar with words
    // (on a phone a menu beside it would leave the screen). It grows upwards, «Stato dei servizi» open
    // included, and scrolls rather than leave the top of a low window.
    setMenuPosition(words
      ? { bottom: window.innerHeight - rect.top + 8, left: rect.left, maxHeight: rect.top - 16 }
      : { bottom: window.innerHeight - rect.bottom, left: rect.right + 8, maxHeight: rect.bottom - 8 });
  };

  // «Ricerca» is the search page with the cursor in its field, no window over it (the owner, 13 Oct
  // 2026: «ok come raccomandi»); the first key typed opens the search menu (R2), as ⌘K does. The link itself
  // navigates.
  const handleSearchClick = () => {
    focusSearchField({ focus: true }, { wait: true });
    closeMobile();
  };
  // The search among Work's entries, in the app (D-315, LC48). The web's sections have none since T200 (Guglielmo 16/12:
  // the search «in un posto unico che non occupi spazio»): its place is the top bar's field and ⌘K, on every page.
  const searchEntry = (label: string, activeOn?: string[]) => (
    <NavItem to="/" activeOn={activeOn} icon={Search} label={label} hint={PALETTE_SHORTCUT} id="tour-nav-search" onClick={handleSearchClick} layout={layout} />
  );

  // Academia's entries: the section is offered only with the development mode (sections spec S12), and
  // the MERL-T flags still decide each entry. Plain flag functions (not useMerltFeatures) keep the
  // Sidebar free of the consent/auth providers.
  const showAssistant = isMerltEnabled();
  const showGraph = showAssistant && isMerltGraphEnabled();

  // The menu is drawn through a portal, so it is a menu button of its own (WAI-ARIA, as `ui/MenuButton`):
  // focus goes to the first entry when it opens (the last, from ArrowUp), the arrows, Home and End move,
  // Esc closes and gives focus back to the avatar, Tab closes and goes on from the avatar, a click
  // outside closes (the backdrop).
  const [openAt, setOpenAt] = useState<'first' | 'last'>('first');
  const menuItems = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  const openMenu = (at: 'first' | 'last') => {
    appOnline.refresh();
    placeMenu();
    setOpenAt(at);
    setShowUserMenu(true);
  };
  const closeMenu = (returnFocus: boolean) => {
    setShowUserMenu(false);
    if (returnFocus) userButtonRef.current?.focus();
  };
  useEffect(() => {
    if (!showUserMenu) return;
    const items = menuItems();
    (openAt === 'last' ? items[items.length - 1] : items[0])?.focus();
    // Once per opening; `openAt` is set in the same update that opens it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showUserMenu]);

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    // Enter and Space are the button's own click.
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu(event.key === 'ArrowDown' ? 'first' : 'last');
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = menuItems();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      event.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    };
    if (event.key === 'ArrowDown') move(at + 1);
    else if (event.key === 'ArrowUp') move(at < 0 ? -1 : at - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(items.length - 1);
    else if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === 'Tab') closeMenu(true);
  };

  // A menu entry closes the menu (and the phone's off-canvas copy), gives focus back to the avatar (where a
  // dialog it opens returns it; in the drawer, closing, `Layout` moves it on to the bar's menu button) and then acts.
  const fromMenu = (action: () => void) => () => {
    closeMenu(true);
    closeMobile();
    action();
  };

  return (
    <aside
      // The closed drawer is only slid off the screen: out of reach of Tab and of a screen reader too (M1).
      inert={layout === 'drawer' && !isOpen ? true : undefined}
      className={cn(
        // Base layout
        "fixed inset-y-0 left-0 z-50 flex flex-col",
        // On the desktop it fills the row it sits in, never taller: a low window scrolls the
        // navigation, not the document.
        "lg:h-full",
        // The desktop copy is as wide as its column, which `Layout` sizes (64 px, or with words 200 to 360, 224 by default);
        // the phone's drawer has room for its words.
        layout === 'drawer' ? "w-[17rem] max-w-[85vw]" : "w-full",
        // Solid: nothing scrolls under the rail on a computer, and on a phone the drawer has its own scrim.
        // LC21: the prototype's bar, a step darker than the page in the light, the page's own ground in the dark. On a
        // computer («Pietra 2») a veil over the canvas, so the wash shows through; the drawer stays solid.
        layout === 'drawer' ? "bg-slate-100 dark:bg-slate-950" : "bg-slate-100/60 dark:bg-white/[0.035]",
        "border-r border-slate-200 dark:border-slate-800",
        // Mobile slide: its times in `style` (below)
        "transform transition-transform",
        // `relative`, not `static`: the transform makes this aside a stacking
        // context, so anything inside it (hover tooltips) is trapped at the
        // aside's own level. Static would leave z-50 inert and page content
        // would paint over the tooltips.
        "lg:translate-x-0 lg:relative",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}
      // A repeated action (LC133, the frequency rule): 200 ms in on the drawer's curve, 150 out; it was 320 both ways.
      style={layout === 'drawer' ? { transitionDuration: `${(isOpen ? REPEAT_OPEN : REPEAT_CLOSE).duration}ms`, transitionTimingFunction: (isOpen ? REPEAT_OPEN : REPEAT_CLOSE).easing } : undefined}
    >
      {/* LexCraft's logo (LC16), a link home and the bar's first Tab stop, in a row of its own over the switcher: the
          wordmark 120 px wide, its «L» flush with the switcher's mark (the box starts 11 of its 716 units, 1.8 px,
          before it); in the rail the column alone, centred over the icons (32 px from the edge), never in line with the
          entries' column-cursor, and still. In the drawer it is the head, clear of the iPhone's top edge. */}
      {/* Luca, 15 November: the wordmark centred over the section tabs and a step larger (150 px), not flush left. */}
      <div className={cn("flex shrink-0 items-center justify-center px-2.5", layout === 'rail' ? "h-12" : "h-16", layout === 'drawer' && "box-content pt-[env(safe-area-inset-top)]")}>
        <Link
          // Home: the app's practices (G-789), the web's search.
          to={homeOn(surface)}
          aria-label="LexCraft"
          onClick={closeMobile}
          className={cn(
            "rounded-lg text-primary-600 dark:text-primary-400 focus-visible:outline-none ",
            layout === 'rail' ? "grid h-11 w-11 place-items-center" : "flex h-11 items-center px-2",
          )}
        >
          {/* LC27 (Luca, 15 Nov): narrowing the bar, LEX and CRAFT close in on the column between them and fade, and the
              column stays, the rail's mark; widening, they open out of it again. The wordmark's column sits at 37.8 % of
              its width (x 260 of the 716-unit box): the halves scale from there. Under reduced motion it simply changes. */}
          <AnimatePresence initial={false} mode="popLayout">
            {layout === 'rail' ? (
              <motion.span
                key="column"
                className="grid place-items-center"
                initial={logoReduce ? false : { opacity: 0, scaleY: 0.7 }}
                animate={{ opacity: 1, scaleY: 1 }}
                exit={logoReduce ? undefined : { opacity: 0, transition: { duration: dur.press } }}
                transition={{ duration: dur.panel, ease: ease.out }}
              >
                <BookMark size={32} />
              </motion.span>
            ) : (
              <motion.span
                key="wordmark"
                className="block"
                style={{ transformOrigin: '37.8% 50%' }}
                initial={logoReduce ? false : { opacity: 0, scaleX: 0.08 }}
                animate={{ opacity: 1, scaleX: 1 }}
                exit={logoReduce ? undefined : { opacity: 0, scaleX: 0.08 }}
                transition={{ duration: dur.panel, ease: ease.out }}
              >
                <LexCraftLogo motion={logoSweep ? 'sweep' : 'still'} className="h-auto w-[150px]" />
              </motion.span>
            )}
          </AnimatePresence>
        </Link>
      </div>

      {/* T200: the reading tables open in this browser, small, at the top of the web's bar (with words only). */}
      {!inApp && <OpenReadings layout={layout} onNavigate={closeMobile} />}

      {/* The section switcher, where the open book was (sections spec S3), under the logo. Every column keeps 10 px of
          side padding, so a 44 px control in the 64 px rail sits where it sits in the wide bar. */}
      {/* LC21: with words the sections are a row of tabs under the logo (the prototype of 12 November); the rail, which four
          words would not fit, keeps the one button and its menu. */}
      {/* Not in the desktop app, which is Work alone (G-788). */}
      {!inApp && (
        <div id="tour-section-switcher" className={cn("flex items-center", words ? "px-3 pb-3 pt-1" : "px-2.5 pt-1.5 pb-2 lg:p-0 lg:px-2.5 lg:h-16 border-b border-slate-100 dark:border-slate-800/50")}>
          {words
            ? <SectionTabs forumCount={forumNotifications.total} onChoose={closeMobile} inDrawer={layout === 'drawer'} />
            : <SectionSwitcher forumCount={forumNotifications.total} onChoose={closeMobile} withName={false} inDrawer={false} />}
        </div>
      )}

      {/* Navigation */}
      {/* The one part that scrolls when the window is low (sixteen icons were 935 px tall): its labels are
          portalled (`SidebarTooltip`), so the overflow clips nothing. The scrollbar is thin, so a
          very low window shows there is more. It clips the words while the bar narrows or widens. */}
      {/* `layoutScroll`: the active indicator's shared-layout animation measures against the nav's scroll. */}
      <motion.nav
        layoutScroll
        id="tour-sidebar"
        className={cn("min-h-0 flex-1 flex flex-col items-start overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1", words ? "px-3 py-2 gap-0.5" : "px-2.5 py-4 gap-3 md:gap-2")}
      >
        {/* Corpus's entries over the other sections' (sections spec S6). In Work the search is Work's own «Ricerca» (D-315, LC48), and
            the two tools are links of the search page (`Scrivania`, LC8). */}
        {/* Luca 27-11: no Corpus block over the sections. Every section opens on its Attività (each section its own) and
            its dossiers, then what is its own; Work in the app has «Ricerca» too (the web none since T200). «Rassegne» is in
            Ricerca (the Scrivania), «Analizza» a tool of Work. */}
        {/* The active section's entries, after the Corpus ones above (sections spec S6); a new section's fade in (T1).
            Each section names its own active column (`layoutId` within the section's group), and the phone's drawer apart:
            `Layout` keeps both copies mounted, and with one name the desktop's column took its start from the hidden
            drawer's (a box of nothing), so it jumped instead of sliding (#448). Keyed by its id: `LayoutGroup` reads `id`
            once, so without a new group every section kept the first one's name and the column glided in from the old
            section's entry (#457); a new section's column appears in place. */}
        <LayoutGroup key={layout === 'drawer' ? `drawer-${section}` : section} id={layout === 'drawer' ? `drawer-${section}` : section}>
          <div role="group" aria-label={active.name} className={cn("flex w-full flex-col items-start", words ? "gap-0.5" : "gap-3 md:gap-2", )}>
            {section === 'gymnasium' && (
              <>
                {/* Learn's own to-do list (LC130), the study dossiers. The search is the top bar's field and ⌘K (T200). */}
                <NavItem to="/learn/attivita/scadenziario" activeOn={['/learn/attivita']} icon={CalendarCheck} label="Attività" onClick={closeMobile} badgeCount={studyTodayCount} badgeLabel={todayCountLabel(studyTodayCount)} layout={layout} />
                {shown('studyDossiers') && <NavItem to="/pratiche" icon={Folder} label="Dossier di studio" shortLabel="Dossier" onClick={closeMobile} id="tour-nav-dossier" layout={layout} />}
                <div aria-hidden className={cn("h-px bg-slate-200 dark:bg-slate-700", layout === 'rail' ? "mx-auto w-6" : "my-1.5 w-full")} />
                {/* Studying, then writing and validating (Gymnasium spec §4). */}
                <NavGroup name="Learn" heading unnamed layout={layout}>
                  {/* The review of today, with how many cards (T200). */}
                  <NavItem to="/learn/ripasso" icon={Repeat} label="Oggi" detail={reviewLine} onClick={closeMobile} layout={layout} />
                  {/* Second, behind the switch `lingo_courses` (courses spec §6.1). */}
                  {coursesOn && <NavItem to="/learn/percorsi" icon={Route} label="Percorsi" onClick={closeMobile} layout={layout} />}
                  {/* Behind the switch `lingo_traces`. */}
                  {tracesOn && <NavItem to="/learn/tracce" icon={PenLine} label="Tracce d’esame" shortLabel="Tracce" onClick={closeMobile} layout={layout} />}
                  <NavItem to="/learn/progressi" icon={ChartColumn} label="Progressi" onClick={closeMobile} layout={layout} />
                </NavGroup>
                {/* T200: the courses under way and the exam simulations, with words only. */}
                <LearnCourses layout={layout} live={contentsLive} userId={user?.id} onNavigate={closeMobile} on={coursesOn} />
                <LearnSimulations layout={layout} live={contentsLive} userId={user?.id} onNavigate={closeMobile} courses={coursesOn} traces={tracesOn} />
                {layout === 'rail' && <div aria-hidden className="mx-auto h-px w-6 bg-slate-200 dark:bg-slate-700" />}
                <NavGroup name="Contribuisci" heading layout={layout}>
                  <NavItem to="/learn/comunita" icon={LibraryBig} label="Schede della comunità" shortLabel="Schede comunità" onClick={closeMobile} layout={layout} />
                  <NavItem to="/learn/schede" icon={Layers} label="Le mie schede" onClick={closeMobile} layout={layout} />
                  {isValidator && <NavItem to="/learn/valida" icon={ClipboardCheck} label="Da validare" onClick={closeMobile} layout={layout} />}
                </NavGroup>
              </>
            )}
            {section === 'opus' && (
              <>
                {/* Scadenziario, Ricerca, Dossier, then the tools that are coming (D-315, LC47, LC48). «Prossimi
                    giorni» and «Lista d'ingresso» are tabs of Work's page (`OpusPage`), «Rassegne» a link of the search page (LC8). */}
                {/* The practices first: the app's first page (G-789). The web has no Work (T200). */}
                {shown('practices') && <NavItem to="/pratiche" icon={Folder} label="Pratiche" onClick={closeMobile} id="tour-nav-dossier" layout={layout} />}
                {/* The practices' material (rifinitura 2, G-792: not the acts'), the app's alone (`surfaces.ts`). */}
                {shown('documents') && <NavItem to="/documents" icon={FileText} label="Documenti" onClick={closeMobile} layout={layout} />}
                {gestionale && <NavItem to="/work/quadro" activeOn={['/work/registro', '/work/depositi', '/work/impostazioni']} icon={LayoutDashboard} label="Quadro" onClick={closeMobile} layout={layout} />}
                {searchEntry('Ricerca', ['/rassegne', '/documents/analizza', '/considerando', '/provvedimenti'])}
                <NavItem to="/work/scadenziario" activeOn={['/work/prossimi', '/work/mese', '/work/ingresso', '/work/cestino']} icon={CalendarCheck} label="Agenda" onClick={closeMobile} badgeCount={todayCount} badgeLabel={todayCountLabel(todayCount)} layout={layout} />
                {/* The gestionale's other places (phase 0 of the Work UI plan): where the core answers `/api/work/status` only. */}
                {gestionale && (
                  <>
                    <NavItem to="/work/rubrica" icon={BookUser} label="Rubrica" onClick={closeMobile} layout={layout} />
                    <NavItem to="/work/contabilita" icon={Banknote} label="Contabilità" onClick={closeMobile} layout={layout} />
                  </>
                )}
                {/* Luca 28-11: no Pseudonimizzatore and no Grafo delle pratiche on the web — they are the desktop app's (D-324);
                    no «Analizza documento» — it is on the Scrivania, `/documents/analizza` stays as «Rivedi il documento»'s page. */}
              </>
            )}
            {section === 'academia' && showAssistant && (
              <>
                <NavItem to="/labs" end activeOn={['/labs/contribuisci', '/labs/valida']} icon={Scale} label="Assistente" onClick={closeMobile} layout={layout} />
                {/* Slice 4 Decision A: /labs/grafo is the Q&A surface; the hub stays at /labs. */}
                {showGraph && <NavItem to="/labs/grafo" icon={Network} label="Grafo" onClick={closeMobile} layout={layout} />}
              </>
            )}
            {/* The section keeps its name; its areas are named apart, so «Forum» is not written twice. */}
            {section === 'forum' && (
              <>
                {/* T200: the discussions the reader follows first, then the Forum's areas with their unread counts. */}
                <ForumFollowed layout={layout} live={contentsLive} userId={user?.id} onNavigate={closeMobile} />
                {/* The Forum's own to-do list (the «forum» tasks: what is owed to the community), the public dossiers; then the
                    Community. The search is the top bar's field and ⌘K (T200). */}
                <NavGroup name="Aree" heading layout={layout}>
                  <NavItem to="/forum/attivita/scadenziario" activeOn={['/forum/attivita']} icon={CalendarCheck} label="Attività" onClick={closeMobile} badgeCount={forumTodayCount} badgeLabel={todayCountLabel(forumTodayCount)} layout={layout} />
                  <NavItem to="/forum" end icon={FolderOpen} label="Dossier pubblici" onClick={closeMobile} badgeCount={forumNotifications.total - (forumNotifications.community ?? 0)} layout={layout} />
                  <div aria-hidden className={cn("h-px bg-slate-200 dark:bg-slate-700", layout === 'rail' ? "mx-auto w-6" : "my-1.5 w-full")} />
                  <NavItem to="/forum/community" icon={MessagesSquare} label="Community" onClick={closeMobile} badgeCount={forumNotifications.community} layout={layout} />
                  {/* The server counts the reports for the Community's moderators alone: no count, no entry. */}
                  {forumNotifications.pendingReports !== undefined && (
                    <NavItem to="/forum/moderazione" icon={ShieldCheck} label="Moderazione" onClick={closeMobile} badgeCount={forumNotifications.pendingReports} badgeLabel={forumNotifications.pendingReports === 1 ? '1 contributo da decidere' : `${forumNotifications.pendingReports} contributi da decidere`} layout={layout} />
                  )}
                </NavGroup>
              </>
            )}
          </div>
        </LayoutGroup>
      </motion.nav>

      {/* User Menu, and on the desktop from `xl` the control that narrows or widens the bar. On a phone the
          drawer's foot clears the home indicator. */}
      <div className={cn(
        "flex flex-col items-start gap-0.5 border-t border-slate-200 dark:border-slate-800", words ? "px-3 py-3" : "px-2.5 py-4",
        layout === 'drawer' && "pb-[max(1rem,env(safe-area-inset-bottom))]",
      )}>
        {/* G-788: Learn and the Forum, links to the browser, over the user's own controls. */}
        {webLinks && (
          <div role="group" aria-label="Sul web di LexCraft" className={cn("flex w-full flex-col items-start", words ? "gap-0.5 pb-2" : "gap-3 pb-3 md:gap-2")}>
            {WEB_LINKS.map((link) => (
              <WebLink key={link.path} {...link} layout={layout} onOpened={setWebLinkSaid} />
            ))}
            <p role="status" className="sr-only">{webLinkSaid}</p>
          </div>
        )}
        <button
          ref={userButtonRef}
          // With words the button shows the username, so its name says it too (label in name, WCAG 2.5.3).
          aria-label={`Menu utente${words && user?.username ? ` di ${user.username}` : ''}${normaChanges > 0 ? `, ${normaChangesLabel(normaChanges)}` : ''}${servicesNotice ? `, ${serviceHealthLabel(serviceHealth.snapshot.overall).toLowerCase()}` : ''}`}
          aria-haspopup="menu"
          aria-expanded={showUserMenu}
          onClick={() => (showUserMenu ? closeMenu(false) : openMenu('first'))}
          onKeyDown={onTriggerKeyDown}
          className={cn(
            "relative flex shrink-0 items-center rounded-full text-sm transition-colors duration-(--dur-pop)",
            "hover:bg-slate-100 dark:hover:bg-slate-800",
            // The avatar is 36 px below `md` and 32 px from it: inset as in the rail, so widening moves it not.
            words ? cn("w-full gap-2.5 overflow-hidden px-2 text-left", layout === 'drawer' ? "h-11" : "h-10") : "justify-center w-11 h-11",
            showUserMenu && "bg-primary-50 shadow-xs dark:bg-primary-900/25"
          )}
        >
          {/* No `whileTap`: it made this box a second Tab stop inside the button (`tabindex="0"`). */}
          <motion.div
            whileHover={{ scale: 1.1 }}
            transition={spring.snappy}
            className={cn(
              "relative shrink-0 rounded-lg flex items-center justify-center text-sm font-semibold",
              "w-9 h-9 md:w-8 md:h-8",
              isAdmin
                ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                : "bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400"
            )}
          >
            {user?.username?.charAt(0).toUpperCase() || 'U'}
            {/* At the avatar's foot, clear of the count of changed norms (its top corner in the rail). */}
            {servicesNotice && <ServiceHealthDot className="absolute -bottom-0.5 -right-0.5" />}
          </motion.div>
          {words && (
            <span aria-hidden className="min-w-0 flex-1 truncate whitespace-nowrap text-sm font-medium text-slate-700 dark:text-slate-300">
              {user?.username}
            </span>
          )}
          {normaChanges > 0 && (
            <CountBadge count={normaChanges} className={words ? "shrink-0" : "absolute top-0 right-0 ring-2 ring-white dark:ring-slate-900"} />
          )}
        </button>
        {/* LC21: «Impostazioni» in sight at the bar's foot, as the prototype has it (it stays in the user menu too). With words
            only: the rail keeps its two controls. */}
        {words && (
          <div className="flex w-full shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              closeMobile();
              openSettings();
            }}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-3 rounded-full pl-3 text-left text-sm transition-colors duration-(--dur-pop)",
              layout === 'drawer' ? "h-11" : "h-9",
              SIDEBAR_TOGGLE_TEXT,
              "hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100",
              "focus-visible:outline-none ",
            )}
          >
            <span className="grid h-5 w-5 shrink-0 place-items-center"><Settings size={18} strokeWidth={1.5} aria-hidden /></span>
            <span className="min-w-0 truncate whitespace-nowrap text-sm font-medium">Impostazioni</span>
          </button>
          {/* LC92: «Segnala un problema», the bug beside «Impostazioni»; it was «Commenti» at the top right. */}
          {openFeedback && (
            <button
              type="button"
              onClick={() => {
                closeMobile();
                openFeedback();
              }}
              aria-label="Dicci cosa ti serve"
              title="Dicci cosa ti serve"
              className={cn(
                "grid shrink-0 place-items-center rounded-full text-sm transition-colors duration-(--dur-pop)",
                layout === 'drawer' ? "h-11 w-11" : "h-9 w-9",
                SIDEBAR_TOGGLE_TEXT,
                "hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100",
                "focus-visible:outline-none ",
              )}
            >
              <Bug size={18} strokeWidth={1.5} aria-hidden />
            </button>
          )}
          </div>
        )}
        {onToggleWide && layout !== 'drawer' && <WidthToggle layout={layout} onToggle={onToggleWide} />}

        {/* User Dropdown Menu - rendered via Portal */}
        {createPortal(
          <>
            {/* Backdrop - cattura click esterni */}
            {showUserMenu && (
              <div
                className={cn("fixed inset-0", Z_INDEX.menuBackdrop)}
                onClick={() => closeMenu(false)}
              />
            )}
            {/* Menu popup: it appears over the user button by a fade and a 4 px shift (`MenuSurface`, LC102). */}
            <AnimatePresence>
            {showUserMenu && (
            <MenuSurface
              key="user-menu"
              ref={menuRef}
              above
              role="menu"
              aria-label="Menu utente"
              onKeyDown={onMenuKeyDown}
              style={{ bottom: menuPosition.bottom, left: menuPosition.left, maxHeight: menuPosition.maxHeight > 0 ? menuPosition.maxHeight : undefined }}
              className={cn("fixed w-64 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-card py-2 shadow-md dark:border-slate-700 dark:bg-slate-800", Z_INDEX.menuPanel)}
            >
              {/* User Info: the initial, as on the avatar, beside the name and the address */}
              <div className="flex items-center gap-3 px-4 pb-3 pt-2">
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-slate-200 text-sm font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  {user?.username?.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-50 text-sm truncate">
                    {user?.username}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                  {isAdmin && (
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs rounded-full">
                      <Shield size={10} />
                      Admin
                    </span>
                  )}
                </div>
              </div>

              {/* Menu Items, in groups (Luca 27-11): the account, the look, help, then out. «Esci» is not red: it loses nothing. */}
              <div className="pb-1">
                <div role="separator" className="mx-3 my-1 h-px bg-slate-200 dark:bg-slate-700" />
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(openSettings)} className={menuItemClass}>
                  <Settings size={16} />
                  Impostazioni
                </button>
                {/* The saved norms that changed are listed on the Scrivania (L-88): the avatar's count leads there. With a practice
                    open «/» is the reader, not the desk: then to the Cronologia, which lists them too (L-89, the owner's to choose). */}
                {normaChanges > 0 && (
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    onClick={fromMenu(() => navigate(practiceOpen ? '/history' : '/'))}
                    aria-label={`Norme salvate aggiornate, ${normaChangesLabel(normaChanges)}`}
                    className={menuItemClass}
                  >
                    <BellRing size={16} />
                    <span className="flex-1 text-left">Norme salvate aggiornate</span>
                    <CountBadge count={normaChanges} />
                  </button>
                )}
                {shown('history') && (
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(() => navigate('/history'))} className={menuItemClass}>
                  <Clock size={16} />
                  Cronologia
                </button>
                )}
                {shown('bookmarks') && (
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(() => navigate('/segnalibri'))} className={menuItemClass}>
                  <Bookmark size={16} />
                  Segnalibri
                </button>
                )}
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(() => navigate('/crediti'))} className={menuItemClass}>
                  <ScrollText size={16} />
                  Crediti
                </button>
                {/* bare-button: a row of the user menu, drawn as its neighbours («Crediti» above). */}
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(() => navigate('/privacy'))} className={menuItemClass}>
                  <LockKeyhole size={16} />
                  Privacy
                </button>
                {shown('connectAiApp') && (
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(() => navigate('/collega-app'))} className={menuItemClass}>
                  <Plug size={16} />
                  Collega un'app AI
                </button>
                )}
                {/* T201: the account on LexCraft online, in the app with an online origin. Leaving it touches nothing of
                    the local profile: it only drops the token the app uses for the glosse and the sources online. */}
                {appOnline.available && (
                // bare-button: an entry of the user menu, as the others (`menuItemClass`).
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={fromMenu(() => void (appOnline.signedIn ? signOutOnline() : requestOnlineSignIn()).catch(() => {}))}
                  className={menuItemClass}
                >
                  {appOnline.signedIn ? <Unlink size={16} /> : <Link2 size={16} />}
                  {appOnline.signedIn ? 'Esci da LexCraft online' : 'Collega LexCraft online'}
                </button>
                )}
                {downloadShown && (
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={fromMenu(() => window.open(APP_DOWNLOAD.page, '_blank', 'noopener,noreferrer'))}
                  className={menuItemClass}
                >
                  <Download size={16} />
                  Scarica l’app
                </button>
                )}
                <div role="separator" className="mx-3 my-1 h-px bg-slate-200 dark:bg-slate-700" />
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(toggleTheme)} className={menuItemClass}>
                  {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                  {theme === 'dark' ? 'Tema chiaro' : 'Tema scuro'}
                </button>
                <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(openKeyboardShortcuts)} className={menuItemClass}>
                  <Keyboard size={16} />
                  Scorciatoie
                </button>
                <div role="separator" className="mx-3 my-1 h-px bg-slate-200 dark:bg-slate-700" />
                <ServiceHealthMenuEntry health={serviceHealth} itemClassName={menuItemClass} />
                {openFeedback && (
                  <button type="button" role="menuitem" tabIndex={-1} onClick={fromMenu(openFeedback)} className={menuItemClass}>
                    <Bug size={16} />
                    Dicci cosa ti serve
                  </button>
                )}
                {isAdmin && shown('admin') && (
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    onClick={fromMenu(() => navigate('/admin'))}
                    className={menuItemClass}
                  >
                    <Shield size={16} />
                    Pannello Admin
                  </button>
                )}
                {/* On the web only (T201): in the app the local profile opens without a password and never closes, so
                    an «Esci» there led to a sign-in page with nothing to sign in to. LexCraft online is left from the
                    app's own menu (Impostazioni → Esci da LexCraft online). */}
                {!inApp && (
                  <>
                    <div role="separator" className="mx-3 my-1 h-px bg-slate-200 dark:bg-slate-700" />
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => {
                        setShowUserMenu(false);
                        // The sign-out waits for the removals just sent (`useAuth.logout`), then the sign-in page.
                        void logout().then(() => navigate('/login'));
                      }}
                      className={menuItemClass}
                    >
                      <LogOut size={16} />
                      Esci
                    </button>
                  </>
                )}
              </div>
            </MenuSurface>
            )}
            </AnimatePresence>
          </>,
          document.body
        )}
      </div>
    </aside>
  );
}

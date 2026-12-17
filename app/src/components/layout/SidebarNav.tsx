import { useState, useEffect, type FocusEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';
import { Z_INDEX } from '../../constants/zIndex';
import { preparePage } from '../../pageCode';
import { focusLanding } from '../../utils/focusPage';
import { dur, ease } from '../../lib/motion';
import { useSurface } from '../../hooks/useSurface';
import { pathShownOn } from '../../config/surfaces';
import type { SidebarLayout } from './sidebarWidth';
import { SIDEBAR_SMALL_TEXT, useSidebarLabel } from './sidebarText';

/**
 * The sidebar's parts (`Sidebar`): an entry, a group of entries, the rail's hover label and the count on a control. Apart
 * so that the web bar's contents (T200, `SidebarContents`) draw their rows as the bar's own entries.
 */

export interface NavItemProps {
  to: string;
  icon: React.ElementType;
  label: string;
  /** The word shown in the bar where `label` would be cut (Luca 16-11: «Analizza docum…»); the name stays `label`. */
  shortLabel?: string;
  onClick?: () => void;
  id?: string;
  badgeCount?: number;
  /** What the count counts, for the name: «Attività, 3 compiti per oggi o scaduti». Without it, «N notifiche». */
  badgeLabel?: string;
  /** Active on its own address only, not under it: «Dossier pubblici» (`/forum`) beside «Community» (`/forum/community`). */
  end?: boolean;
  /** The keyboard shortcut that does the same, shown in the hover label (not part of the name). */
  hint?: string;
  /** A feature on its way (D-315): «in arrivo» under the word, in the hover label and in the name. `'dev'` (LC47): it
   *  works but is still being built, «in sviluppo» in the same three places; the entry still leads to its page. */
  soon?: boolean | 'dev';
  /** A line under the word, with words only (T200: a course's next step, a discussion's replies); the name says it too. */
  detail?: string;
  /** Other addresses (and those under them) where the entry is lit, so the bar says where one is: «Scadenziario» on the
   *  planner's other views, «Ricerca» on the Corpus tools, «Assistente» on the hub's pages (#448). */
  activeOn?: string[];
  layout: SidebarLayout;
}



/** A count drawn on a control; the control's name says what it counts. 11 px in ink, not red: a count of tasks is not a danger (LC32). */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[11px] font-semibold leading-none',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

/**
 * The hover label of a sidebar control. Portalled to `document.body` and placed from the control's
 * rectangle: the navigation scrolls on its own when the window is low (`overflow-y-auto`, which
 * clips whatever sticks out of it), and the aside is a stacking context (backdrop blur), so a label
 * drawn inside either would be cut or trapped (gotcha 22).
 */
export function SidebarTooltip({ anchor, label, hint, onDismiss }: { anchor: HTMLElement | null; label: string; hint?: string; onDismiss: () => void }) {
  // Placed from the rectangle it had when it appeared: the navigation scrolling under it, or the
  // window being resized, takes it away rather than leaving it where the control no longer is.
  useEffect(() => {
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('resize', onDismiss);
    return () => {
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('resize', onDismiss);
    };
  }, [onDismiss]);
  if (!anchor) return null;
  const rect = anchor.getBoundingClientRect();
  return createPortal(
    <motion.div
      initial={{ opacity: 0, x: -8, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: -8, scale: 0.95 }}
      transition={{ duration: dur.pop, ease: ease.out }}
      aria-hidden
      data-sidebar-tooltip
      style={{ left: rect.right + 12, top: rect.top + rect.height / 2, translateY: '-50%' }}
      className={cn(
        "hidden md:block fixed pointer-events-none px-3 py-1.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium rounded-lg shadow-lg whitespace-nowrap",
        Z_INDEX.tooltip,
      )}
    >
      {label}
      {hint && <span className="ml-2 opacity-60">{hint}</span>}
      {/* Arrow */}
      <span className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-2 bg-slate-900 dark:bg-slate-100 rotate-45" />
    </motion.div>,
    document.body,
  );
}


/** A sidebar entry, drawn only where its address's function has a place on this surface (`config/surfaces.ts`). */
export function NavItem(props: NavItemProps) {
  const surface = useSurface() ?? 'web';
  return pathShownOn(props.to, surface) ? <NavItemBody {...props} /> : null;
}

function NavItemBody({ to, icon: Icon, label, shortLabel, onClick, id, badgeCount, badgeLabel, hint, soon, detail, activeOn, layout, end }: NavItemProps) {
  const { shown: showTooltip, hide, handlers } = useSidebarLabel();
  // State, not a ref object: the tooltip reads the element while rendering (gotcha 13).
  const [linkEl, setLinkEl] = useState<HTMLAnchorElement | null>(null);
  const showBadge = (badgeCount ?? 0) > 0;
  const words = layout !== 'rail';
  // NavLink's rule (its address, or under it unless `end`; «/» on itself only), plus `activeOn`. A `Link`, since NavLink
  // gives `aria-current` only on its own address.
  const { pathname } = useLocation();
  const under = (path: string, exact?: boolean) => pathname === path || (!exact && path !== '/' && pathname.startsWith(`${path}/`));
  const isActive = under(to, end) || (activeOn ?? []).some((path) => under(path));

  // In the rail the whole control is an icon, and `label` only ever reached the eye — the
  // tooltip is `hidden md:block` and shows on hover, so a screen reader and a
  // keyboard user got an unnamed link. The count rides the name because a badge
  // announced on its own arrives without saying what it counts.
  const status = soon === 'dev' ? 'in sviluppo' : soon ? 'in arrivo' : undefined;
  const said = [showBadge ? badgeLabel ?? `${badgeCount} notifiche` : status, detail].filter(Boolean);
  const accessibleName = [label, ...said].join(', ');
  const subline = status ?? detail;

  return (
    <Link
      ref={setLinkEl}
      to={to}
      id={id}
      aria-label={accessibleName}
      // «page» on its own address only; lit for a page under it or of its own, «true», so a screen reader does not
      // hear «current page» twice (on `/work/prossimi`, here and on the planner's tab, #448).
      aria-current={pathname === to ? 'page' : isActive ? 'true' : undefined}
      className={cn(
        "relative flex shrink-0 items-center rounded-full text-sm transition-colors duration-(--dur-pop)",
        "hover:bg-slate-100 dark:hover:bg-slate-800",
        // The icon keeps the same 44 px box in every layout, so widening the bar moves no icon. No `overflow-hidden`:
        // it clipped the active column, which sits left of the row; the words truncate on their own.
        // LC21: with words the row is the prototype's, 36 px (the drawer's 44, a touch target), the icon 12 px in and 12 from the
        // words; the rail keeps its 44 px square.
        words ? cn("w-full gap-3 pl-3 pr-2", layout === 'drawer' ? "h-11" : "h-9") : "w-11 h-11",
        // Raised on the page, as a pill: the highlighter under it, the slab's small shadow («Pietra 2»).
        isActive && "bg-primary-50 shadow-xs dark:bg-primary-900/25"
      )}
      onClick={() => {
        hide();
        onClick?.();
        // From the phone's drawer (LC98): the focus goes to the title of the page reached, as on a computer, not to the
        // menu button the closing drawer parks it on.
        if (layout === 'drawer') focusLanding(to !== pathname);
      }}
      // With its words written, the row needs no label of its own.
      {...(words ? {} : handlers)}
      // A page loaded with its route (`pageCode.ts`) is fetched as its entry is pointed at, focused or touched.
      onPointerEnter={(e: PointerEvent<HTMLAnchorElement>) => { preparePage(to); if (!words) handlers.onPointerEnter(e); }}
      onPointerDown={() => preparePage(to)}
      onFocus={(e: FocusEvent<HTMLAnchorElement>) => { preparePage(to); if (!words) handlers.onFocus(e); }}
    >
      <>
          {/* A navigation entry is seen tens of times a day: its hover is the colour alone. The press is CSS: framer-motion's
              `whileTap` gave this box `tabindex="0"`, a second Tab stop in every entry (#448). */}
          <div className={cn("grid shrink-0 place-items-center transition-transform duration-(--dur-press) motion-safe:active:scale-95", words ? "h-5 w-5" : "h-11 w-11")}>
            <Icon
              size={words ? 18 : 20}
              aria-hidden
              className={cn(
                "transition-colors duration-(--dur-pop)",
                words
                  ? cn("stroke-[1.5px]", isActive ? "text-slate-900 dark:text-slate-50" : "text-slate-600 dark:text-slate-400")
                  : isActive
                    ? "text-primary-600 dark:text-primary-400 stroke-[1.75px]"
                    : "text-slate-500 dark:text-slate-400 stroke-[1.75px]"
              )}
            />
          </div>

          {words && (
            <span
              aria-hidden
              className={cn(
                "min-w-0 flex-1 truncate whitespace-nowrap text-sm",
                isActive ? "font-semibold text-slate-900 dark:text-slate-50" : "font-medium text-slate-800 dark:text-slate-300"
              )}
            >
              {shortLabel ?? label}
              {/* Under the name, not beside it: beside, it cut «Anonimizzatore» in the 224 px bar (#448). */}
              {subline && <span className={cn("block truncate text-[11px] font-medium leading-none", SIDEBAR_SMALL_TEXT)}>{subline}</span>}
            </span>
          )}
          {/* The shortcut, for a keyboard: not in the phone's drawer. */}
          {layout === 'wide' && hint && !showBadge && (
            <kbd aria-hidden className={cn("ml-2 shrink-0 font-sans text-[11px]", SIDEBAR_SMALL_TEXT)}>{hint}</kbd>
          )}

          {/* LC27 (Luca, 15 Nov: «la mini colonnina … va tolta»): the active entry is its tile alone, in the rail too. */}

          {/* Notification badge: on the icon in the rail, at the end of the row with words, 4 px after the word: with the
              largest text the bold «Scadenze» of the lit entry needed the other 4 (#524). */}
          {showBadge && (
            <CountBadge
              count={badgeCount ?? 0}
              // Luca 27-11 (the reference dashboards): with words, a quiet pill at the row's end; on the rail, the ink dot.
              className={words ? "ml-auto shrink-0 bg-slate-50 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300" : "absolute top-1 right-1 ring-2 ring-white dark:ring-slate-900"}
            />
          )}

          {/* Tooltip - the rail's only, hidden on mobile */}
          <AnimatePresence>
            {!words && showTooltip && <SidebarTooltip anchor={linkEl} label={label} hint={status ?? hint} onDismiss={hide} />}
          </AnimatePresence>
      </>
    </Link>
  );
}

/**
 * A group of entries, named for a screen reader; with words, its name is also written over it. In the
 * rail a thin line stands for the heading. `unnamed`: a group that bears its section's name is not a group again
 * inside the section's (a screen reader said «Learn» twice, LC4); only the heading is drawn.
 */
export function NavGroup({ name, heading, unnamed, layout, children }: { name: string; heading?: boolean; unnamed?: boolean; layout: SidebarLayout; children: React.ReactNode }) {
  return (
    <div role={unnamed ? undefined : 'group'} aria-label={unnamed ? undefined : name} className={cn("flex w-full flex-col items-start", layout === 'rail' ? "gap-3 md:gap-2" : "gap-0.5")}>
      {/* LC21: the section's own name is not written again over its entries (it is on the tab above); a group's heading is the
          prototype's small capitals. */}
      {heading && !unnamed && layout !== 'rail' && (
        <p aria-hidden className={cn("w-full truncate whitespace-nowrap px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.06em]", SIDEBAR_SMALL_TEXT)}>
          {name}
        </p>
      )}
      {children}
    </div>
  );
}

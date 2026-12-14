import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { FOCUS_RING, HIDDEN_SCROLLBAR } from '../../constants/interactions';
import { cn } from '../../lib/utils';
import { PILL_RADIUS } from './controlStyles';
import { pageTabId } from './pageTabId';

export interface PageTab<T extends string> {
  id: T;
  /** What the tab says, which is its name. */
  label: ReactNode;
  /** How many things the tab holds, after its words. */
  count?: number | null;
  /** The count asks for a look (documents to sort): drawn in the red of a term past. */
  alert?: boolean;
}

export interface PageTabsProps<T extends string> {
  tabs: ReadonlyArray<PageTab<T>>;
  value: T;
  onChange: (id: T) => void;
  /** The row's name («Sezioni della pratica»). */
  label: string;
  /** The panel's id: a tab's id is `<panelId>-tab-<id>`, the panel names itself by it (`aria-labelledby`). */
  panelId: string;
  className?: string;
}

/**
 * The tabs of a page (rifinitura 2, §4.3): words on a line, a rule that slides under the chosen one. For the sections
 * of one thing that has many — a practice, the documents — where `SegmentedTabs`' pills in a track read as a control
 * among others; a choice in a form or among views of a list stays `SegmentedTabs`. A `tablist` over one `tabpanel`
 * (the caller's, `id={panelId}`): the chosen tab is the only one in the Tab order, the arrows, Home and End move the
 * choice and the focus together (not with Alt, Cmd or Ctrl, which are the browser's). The row scrolls sideways when it
 * is wider than its place, with no bar drawn. The rule slides in `--dur-panel`; under reduced motion it is drawn in
 * place.
 */
export function PageTabs<T extends string>({ tabs, value, onChange, label, panelId, className }: PageTabsProps<T>) {
  const row = useRef<HTMLDivElement>(null);
  const rule = useRef<HTMLSpanElement>(null);
  // The rule slides at a change of tab only: where it is first drawn, and where a resize puts it, it is drawn in place.
  const drawn = useRef(false);

  // What changes a tab's width: which tabs there are and their counts (the callers' array is new at every render).
  const shape = tabs.map((tab) => `${tab.id}:${tab.count ?? ''}`).join('|');
  // The rule under the chosen tab, 12 px in from its edges: placed as the choice, the tabs or the row's width change.
  useLayoutEffect(() => {
    const list = row.current;
    const mark = rule.current;
    if (!list || !mark) return undefined;
    const place = (slide: boolean) => {
      const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!tab) return;
      if (!slide) mark.style.transition = 'none';
      mark.style.transform = `translateX(${tab.offsetLeft + 12}px) scaleX(${Math.max(1, tab.offsetWidth - 24)})`;
      if (!slide) {
        // Read once so the place is taken with no transition, then the class's own transition is back.
        void mark.offsetWidth;
        mark.style.removeProperty('transition');
      }
    };
    place(drawn.current);
    drawn.current = true;
    const still = () => place(false);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(still) : null;
    observer?.observe(list);
    // The words' width changes when the fonts arrive.
    void document.fonts?.ready.then(still);
    return () => observer?.disconnect();
  }, [value, shape]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const at = tabs.findIndex((tab) => tab.id === value);
    const next =
      event.key === 'ArrowRight' ? (at + 1) % tabs.length
        : event.key === 'ArrowLeft' ? (at - 1 + tabs.length) % tabs.length
          : event.key === 'Home' ? 0
            : event.key === 'End' ? tabs.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    onChange(tabs[next].id);
    document.getElementById(pageTabId(panelId, tabs[next].id))?.focus();
  };

  return (
    // The line under the row is the wrapper's border; the row lies one pixel over it (`-mb-px`), so the rule under the
    // chosen tab covers the line and is not clipped by the row's own scroll.
    <div className={cn('border-b border-ink-200 dark:border-ink-800', className)}>
    <div
      ref={row}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn('relative -mb-px flex gap-0.5 overflow-x-auto', HIDDEN_SCROLLBAR)}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            id={pageTabId(panelId, tab.id)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center gap-[7px] whitespace-nowrap rounded-t-sm px-3 font-sans text-sm md:min-h-10',
              'transition-colors duration-(--dur-press) ease-out',
              active
                ? 'font-semibold text-ink-900 dark:text-ink-50'
                : 'font-medium text-ink-600 hover:bg-ink-200/60 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800/60 dark:hover:text-ink-50',
              FOCUS_RING,
            )}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count !== null && (
              <span
                data-tab-count
                className={cn(
                  'px-1.5 py-px text-[11px] font-medium tabular-nums',
                  PILL_RADIUS,
                  tab.alert && tab.count > 0
                    ? 'bg-[hsl(var(--hl-red-bg)/0.6)] text-[hsl(var(--hl-red-fg))] dark:bg-[hsl(var(--hl-red-bg)/0.4)] dark:text-destructive'
                    : 'bg-ink-200/60 text-ink-600 dark:bg-ink-800/60 dark:text-ink-400',
                )}
              >
                <span className="sr-only">, </span>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
      <span
        ref={rule}
        aria-hidden
        data-page-tabs-rule
        className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-px origin-left bg-ink-900 transition-transform duration-(--dur-panel) ease-out motion-reduce:transition-none dark:bg-ink-50"
      />
    </div>
    </div>
  );
}

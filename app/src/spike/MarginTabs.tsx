// Spike (branch spike/scrivania-layout, never merged): the tabs of the panel beside the text, «A margine».
// Each tab is a command the reading toolbar already had (Note, Evidenziazioni, Glosse…) or a section that stood
// under the text (Giurisprudenza): the same commands, one place. Drawn by `scrivania.css`.
//
// The tabs pattern: one stop of the Tab key (the chosen tab), the arrows move and choose, Home and End go to the
// ends. The caller draws each panel with `tabPanelProps(idBase, id, active)`.
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

export interface MarginTab {
  id: string;
  label: string;
  /** Its whole name where the tab shows a shorter one («Passaggi» for «Passaggi chiave»): what a screen reader says. */
  name?: string;
  count?: number;
  /** Why it cannot be chosen now (a past text takes no notes): said in its tooltip, as the toolbar's buttons did. */
  lockedReason?: string;
}

interface MarginTabsProps {
  /** Names the tabs and their panels (`useId()` of the caller). */
  idBase: string;
  /** The tablist's name: «A margine dell’articolo», «A margine della decisione». */
  label: string;
  tabs: MarginTab[];
  active: string;
  onPick: (id: string) => void;
}

const tabId = (idBase: string, id: string) => `${idBase}-tab-${id}`;
const panelId = (idBase: string, id: string) => `${idBase}-panel-${id}`;

/** What a tab's panel carries: its role, its name (the tab) and whether it is the one shown. */
// eslint-disable-next-line react-refresh/only-export-components -- spike file, a helper beside its component
export function tabPanelProps(idBase: string, id: string, active: string) {
  return {
    role: 'tabpanel' as const,
    id: panelId(idBase, id),
    'aria-labelledby': tabId(idBase, id),
    hidden: id !== active,
    'data-spike-tabpanel': id,
  };
}

export function MarginTabs({ idBase, label, tabs, active, onPick }: MarginTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  // One line under the chosen tab that slides to the next one (Luca 28-11), measured on it; still on the first draw.
  const [line, setLine] = useState<{ x: number; w: number; moved: boolean } | null>(null);
  useLayoutEffect(() => {
    const tab = listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(tabId(idBase, active))}`);
    if (!tab) return undefined;
    const place = () => setLine((was) => ({ x: tab.offsetLeft, w: tab.offsetWidth, moved: was !== null }));
    place();
    // The row scrolls sideways when the tabs do not all fit: the chosen one is always in view.
    const list = listRef.current;
    if (list && list.scrollWidth > list.clientWidth) {
      const left = tab.offsetLeft - 12;
      const right = tab.offsetLeft + tab.offsetWidth + 12;
      if (left < list.scrollLeft) list.scrollLeft = Math.max(0, left);
      else if (right > list.scrollLeft + list.clientWidth) list.scrollLeft = right - list.clientWidth;
    }
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(place);
    observer.observe(tab);
    return () => observer.disconnect();
  }, [active, idBase, tabs.length]);
  const open = tabs.filter((tab) => !tab.lockedReason);
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = open.findIndex((tab) => tab.id === active);
    const next = event.key === 'ArrowRight' ? open[(at + 1) % open.length]
      : event.key === 'ArrowLeft' ? open[(at - 1 + open.length) % open.length]
      : event.key === 'Home' ? open[0]
      : event.key === 'End' ? open[open.length - 1]
      : undefined;
    if (!next) return;
    event.preventDefault();
    onPick(next.id);
    listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(tabId(idBase, next.id))}`)?.focus();
  };
  return (
    <div ref={listRef} role="tablist" aria-label={label} data-spike-tabs="" onKeyDown={move}>
      {tabs.map((tab) => (
        // bare-button: a tab of the spike's panel, drawn by the spike's stylesheet.
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={tabId(idBase, tab.id)}
          data-spike-tab=""
          aria-selected={tab.id === active}
          aria-controls={panelId(idBase, tab.id)}
          aria-disabled={tab.lockedReason ? true : undefined}
          aria-label={tab.count ? `${tab.name ?? tab.label}, ${tab.count}` : tab.name}
          title={tab.lockedReason}
          tabIndex={tab.id === active ? 0 : -1}
          onClick={() => {
            if (!tab.lockedReason) onPick(tab.id);
          }}
        >
          {tab.label}
          {tab.count ? <span data-spike-tab-count="" aria-hidden>{tab.count}</span> : null}
        </button>
      ))}
      {line && (
        <span
          aria-hidden
          data-spike-tab-line=""
          data-moved={line.moved ? '' : undefined}
          // One transform, so its place and its length move together: it is 1 px wide, stretched to the tab's width.
          style={{ transform: `translateX(${line.x}px) scaleX(${line.w})` }}
        />
      )}
    </div>
  );
}

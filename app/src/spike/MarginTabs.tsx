// Spike (branch spike/scrivania-layout, never merged): the tabs of the panel beside the text, «A margine».
// Each tab is a command the reading toolbar already had (Note, Evidenziazioni, Glosse…) or a section that stood
// under the text (Giurisprudenza): the same commands, one place. Drawn by `scrivania.css`.
//
// The tabs pattern: one stop of the Tab key (the chosen tab), the arrows move and choose, Home and End go to the
// ends. The caller draws each panel with `tabPanelProps(idBase, id, active)`.
import { useRef, type KeyboardEvent } from 'react';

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
    </div>
  );
}

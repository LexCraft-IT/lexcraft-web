import { createContext, useContext } from 'react';

/**
 * «Lettura pulita» (ramo banco): the windows beside share one panel at the right (Giurisprudenza, Note, Glosse, Vigenza,
 * Schede). The row (`ReadingRow`) draws its place (`host`) and says which window it follows (`activeId`: the last one
 * pressed or focused); the active window's article draws its panel into it, the others draw none.
 */
export interface WindowPanel {
  /** The element the panel is drawn into; null while the row has no room for it (the windows then read as compact ones). */
  host: HTMLElement | null;
  /** The row has room for the panel, open or not: «A margine» closed keeps the host, hidden (its voices, a note being
   *  written, stay), and its switch is drawn only where opening it shows something. */
  room: boolean;
  /** The article window the panel follows. */
  activeId: string | null;
  /** A window was pressed or took the focus. */
  activate: (windowId: string) => void;
}

export const WindowPanelContext = createContext<WindowPanel | null>(null);

export const useWindowPanel = () => useContext(WindowPanelContext);

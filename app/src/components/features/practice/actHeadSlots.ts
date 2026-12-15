import { createContext, useContext, type ReactNode } from 'react';
import type { MenuItem } from '../../ui/MenuButton';

/**
 * The act's one row of commands in the «lettura pulita» (Luca 28-11, «meno righe»): no head of its own. The act builds the
 * row (`bar`: the stepper, the open articles' chips, and under it the structure); the open article's column draws it as
 * its first line (`hostBar(true)`), and the article's bar draws its version in `status` and its tools in `tools`. Six
 * tools, no more (R5, G-812): what the act itself offers (its PDF, its recitals, its removal) is `actItems`, entries of
 * the article's «Altre azioni».
 */
export interface ActHeadSlots {
  status: HTMLElement | null;
  /** The act's heading line over the bar (F11): the article's version is drawn there while the panel is beside the text. */
  headStatus: HTMLElement | null;
  tools: HTMLElement | null;
  /** The act's own commands, after the article's in its «Altre azioni». */
  actItems: MenuItem[];
  bar: ReactNode;
  /** Said by the article that draws `bar`: the act then does not draw it in its own place. */
  hostBar: (hosted: boolean) => void;
}

export const ActHeadSlotsContext = createContext<ActHeadSlots | null>(null);

export const useActHeadSlots = () => useContext(ActHeadSlotsContext);

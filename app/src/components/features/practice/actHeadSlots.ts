import { createContext, useContext, type ReactNode } from 'react';

/**
 * The act's one row of commands in the «lettura pulita» (Luca 28-11, «meno righe»): no head of its own. The act builds the
 * row (`bar`: the stepper, the open articles' chips, the PDF and the removal, and under it the structure); the open
 * article's column draws it as its first line (`hostBar(true)`), so the panel's tabs start at its height, and the article's
 * bar draws its version in `status` and its tools in `tools`, and its row its own commands (to a practice, beside, off
 * the table) in `cmds`, a place inside the tools that the bar registers.
 */
export interface ActHeadSlots {
  status: HTMLElement | null;
  /** The act's heading line over the bar (F11): the article's version is drawn there while the panel is beside the text. */
  headStatus: HTMLElement | null;
  tools: HTMLElement | null;
  cmds: HTMLElement | null;
  setCmds: (el: HTMLElement | null) => void;
  bar: ReactNode;
  /** Said by the article that draws `bar`: the act then does not draw it in its own place. */
  hostBar: (hosted: boolean) => void;
}

export const ActHeadSlotsContext = createContext<ActHeadSlots | null>(null);

export const useActHeadSlots = () => useContext(ActHeadSlotsContext);

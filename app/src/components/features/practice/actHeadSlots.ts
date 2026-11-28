import { createContext, useContext } from 'react';

/**
 * The act's head in the «lettura pulita» (Luca 28-11, «lo facciamo questo spostamento»): one line for the act and its
 * open article. The head holds the places; the open article's bar draws its version in `status` and its tools in
 * `tools`, and its row draws its own commands (to a practice, beside, off the table) in `cmds`, a place inside the tools
 * that the bar registers. No line of the article's own is left over the text.
 */
export interface ActHeadSlots {
  status: HTMLElement | null;
  tools: HTMLElement | null;
  cmds: HTMLElement | null;
  setCmds: (el: HTMLElement | null) => void;
}

export const ActHeadSlotsContext = createContext<ActHeadSlots | null>(null);

export const useActHeadSlots = () => useContext(ActHeadSlotsContext);

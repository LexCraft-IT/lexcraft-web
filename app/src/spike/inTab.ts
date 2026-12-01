// Spike (branch spike/scrivania-layout, never merged): whether a reader's space is drawn inside a tab of the
// panel beside the text (variant B). There it is the tab's content: no box, no title repeating the tab, no «Chiudi».
import { createContext } from 'react';

export const InTab = createContext(false);

import { createContext, useContext } from 'react';
import type { CaseLawReadItem } from './caseLawReader';

export const CaseLawReaderContext = createContext<((item: CaseLawReadItem) => void) | null>(null);

/** The way to open a decision in the tab: null outside the panel, where a row keeps its link and its preview. */
export const useCaseLawReader = () => useContext(CaseLawReaderContext);

// Spike (branch spike/scrivania-layout, never merged), variant B.
import { createContext, type ReactNode } from 'react';

/** The decision's card (heading, notices, commands), handed by `DecisionView` to the reading surface, which draws it
 *  as the first tab of its panel. Null: the view draws it itself, over the text, as today. */
export const DecisionCardContext = createContext<ReactNode>(null);

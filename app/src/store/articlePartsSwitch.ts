import { create } from 'zustand';

/**
 * The switch `article_parts` (G-387 (a)), as `GET /api/features` says it (`articleParts`), read with the assistant's in the
 * one features read (`loadAssistantFeatures`). Off, or not read yet, the index and the arrows show a split article once,
 * as before, and nothing here opens another part; an entry already saved as a part is still read as that part.
 */
const articlePartsStore = create<{ on: boolean }>()(() => ({ on: false }));

export function setArticlePartsSwitch(on: boolean): void {
  articlePartsStore.setState({ on });
}

export const articlePartsOn = (): boolean => articlePartsStore.getState().on;

export const useArticlePartsSwitch = (): boolean => articlePartsStore((s) => s.on);

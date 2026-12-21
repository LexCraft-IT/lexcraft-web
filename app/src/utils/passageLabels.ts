import type { PassageLabel } from '../types';

/**
 * The labels of a decision's passage shared with the community (T212, core spec 2026-12-21-decision-passages-design
 * D2): the closed list the server keeps, in the order the composer offers them, and the words a reader reads.
 */
export const PASSAGE_LABELS: ReadonlyArray<PassageLabel> = ['massima', 'principio', 'utile'];

export const PASSAGE_LABEL_NAME: Record<PassageLabel, string> = {
  massima: 'Massima',
  principio: 'Principio di diritto',
  utile: 'Passaggio utile',
};

/** The one a new share starts from: the commonest, and the one that claims least. */
export const DEFAULT_PASSAGE_LABEL: PassageLabel = 'utile';

/** The line a share may carry: one line, under a tweet's length (the server keeps a glossa's 10 000). */
export const SHARE_LINE_MAX = 280;

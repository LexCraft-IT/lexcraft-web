import type { ImpegnoKind } from '../../../../types/work';

/** What an impegno is called on screen, one word each (the segments of «Nuovo impegno»). */
export const IMPEGNO_KIND_LABEL: Record<ImpegnoKind, string> = {
  task: 'Compito',
  hearing: 'Udienza',
  deadline: 'Termine',
  check: 'Verifica',
};

export const IMPEGNO_KINDS: ImpegnoKind[] = ['task', 'hearing', 'deadline', 'check'];

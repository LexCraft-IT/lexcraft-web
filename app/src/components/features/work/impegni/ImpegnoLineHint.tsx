import type { ReadLine } from '../../planner/quickAddLine';
import { PRIORITY_LABEL, shortDay } from '../../planner/taskDates';
import { IMPEGNO_KIND_LABEL } from './impegniUi';
import type { ImpegnoKind } from '../../../../types/work';

/**
 * What was read from the title, in words, under the fields: the kind its first word names (when not chosen by hand), the day,
 * the priority, the practice. Nothing when the title has no sign. `practice` is the name of the practice a `#…` read.
 */
export function ImpegnoLineHint({ line, kind, guessed, today, practice }: { line: ReadLine; kind: ImpegnoKind; guessed: ImpegnoKind | null; today: string; practice?: string }) {
  const parts: string[] = [];
  if (guessed && guessed === kind) parts.push(IMPEGNO_KIND_LABEL[kind].toLowerCase());
  for (const part of line.parts) {
    if (part.kind === 'date') parts.push(shortDay(part.value.date, today).toLowerCase());
    else if (part.kind === 'priority') parts.push(`priorità ${PRIORITY_LABEL[part.priority].toLowerCase()}`);
    else if (part.kind === 'dossier') parts.push(`pratica «${practice ?? part.title}»`);
    else if (part.kind === 'label') parts.push(`etichetta «${part.label}»`);
  }
  return <p aria-live="polite" className="min-h-5 text-xs text-slate-600 dark:text-slate-400">{parts.length > 0 ? `Letto dal titolo: ${parts.join(' · ')}` : ''}</p>;
}

import { Illustration } from '../../../ui/Illustration';
import { cn } from '../../../../lib/utils';
import type { Materia } from '../../../../types/studia';
import { SUBJECT_ART, subjectHue } from './tokens';

/** A subject's engraved emblem, or its hue's dot in the same box when it has none: decorative, the name is beside it. */
export function SubjectEmblem({ materia, className }: { materia: Materia; className: string }) {
  const art = SUBJECT_ART[materia];
  if (art) return <Illustration name={art} className={className} />;
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center', className)}>
      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: subjectHue(materia) }} />
    </span>
  );
}

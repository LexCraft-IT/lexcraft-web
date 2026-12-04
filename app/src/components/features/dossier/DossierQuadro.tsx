import { lazy, Suspense } from 'react';
import type { Dossier } from '../../../types';
import type { WorkPracticeCard } from '../../../types/work';
import { DeadlineCard } from '../../../features/deadlines/DeadlineCard';
import { DossierTasksPanel } from '../planner/DossierTasksPanel';
import { BLOCK_HEADING } from '../studia/progress/tokens';

// Work's pieces (the desktop app's): loaded only once there is a practice to draw, so the web never fetches them.
const WorkPracticeSection = lazy(() => import('../work/WorkPracticePage').then((m) => ({ default: m.WorkPracticeSection })));

/**
 * The dossier's «Quadro»: where the case stands. The practice's data and its next events (Work, where there is a
 * practice), the tasks and the deadlines, then the proceedings it is made of. Without Work only the tasks are here.
 */
export function DossierQuadro({ dossier, card }: { dossier: Dossier; card: WorkPracticeCard | null }) {
  return (
    <div className="grid gap-8">
      {card && <Suspense fallback={null}><WorkPracticeSection card={card} section="quadro" /></Suspense>}
      <div>
        {dossier.kind !== 'studio' && <DeadlineCard dossierId={dossier.id} />}
        <DossierTasksPanel dossierId={dossier.id} />
      </div>
      {card && (
        <section aria-labelledby="quadro-proceedings" className="grid gap-3">
          <h3 id="quadro-proceedings" className={BLOCK_HEADING}>Procedimenti collegati</h3>
          <Suspense fallback={null}><WorkPracticeSection card={card} section="procedimenti" /></Suspense>
        </section>
      )}
    </div>
  );
}

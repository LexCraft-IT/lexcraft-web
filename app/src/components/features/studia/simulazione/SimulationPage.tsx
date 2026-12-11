import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cn } from '../../../../lib/utils';
import { tracceService } from '../../../../services/tracceService';
import { loadAssistantFeatures } from '../../../../store/assistantProposals';
import type { Traccia } from '../../../../types/tracce';
import { buttonClassName } from '../../../ui/buttonStyles';
import { ReadFailure } from '../corsi/ReadFailure';
import { useCourseRead } from '../corsi/useCourseRead';
import { LessonLoading } from '../LessonFrame';
import { MUTED_TEXT } from '../progress/tokens';
import { TRACES_PATH } from '../tracce/tracceLabels';
import { TracesGate } from '../tracce/TracesGate';
import { loadDraft } from './simulationDraft';
import { SimulationSession } from './SimulationSession';

/**
 * The simulation of the written test on a trace (`/learn/tracce/:id/simulazione`), in `LessonFrame` as the review. An
 * essay already begun opens from this browser, with no request: a lost connection or the switch turned off never stands
 * between the trainee and what they wrote. Otherwise the trace is read once, behind the switch.
 */
export function SimulationPage() {
  const { id = '' } = useParams<{ id: string }>();
  return <Simulation key={id} id={id} />;
}

function Simulation({ id }: { id: string }) {
  const [trace, setTrace] = useState<Traccia | null>(() => loadDraft(id)?.trace ?? null);
  if (trace) return <SimulationSession trace={trace} />;
  return (
    <LessonLoading>
      <TracesGate>
        <TraceRead id={id} onRead={setTrace} />
      </TracesGate>
    </LessonLoading>
  );
}

function TraceRead({ id, onRead }: { id: string; onRead: (trace: Traccia) => void }) {
  const read = useCourseRead(() => tracceService.get(id), `traccia:${id}`);
  const { data } = read;
  const notFound = read.status === 'error' && read.notFound;
  useEffect(() => {
    if (data) onRead(data);
  }, [data, onRead]);
  // A 404 may be the switch turned off meanwhile: the features read again tells, and the gate goes back to «Oggi».
  useEffect(() => {
    if (notFound) void loadAssistantFeatures();
  }, [notFound]);
  if (notFound) {
    return (
      <div className="grid grid-cols-1 gap-3">
        <p className="text-sm text-slate-700 dark:text-slate-300">Questa traccia non c’è, o non è più disponibile.</p>
        <Link to={TRACES_PATH} className={cn(buttonClassName('link', 'lg'), 'justify-self-start')}>
          Torna alle tracce
        </Link>
      </div>
    );
  }
  if (read.status === 'error') return <ReadFailure what="la traccia" offline={read.offline} onRetry={read.reload} />;
  return (
    <p role="status" className={cn('text-sm', MUTED_TEXT)}>
      Caricamento della traccia…
    </p>
  );
}

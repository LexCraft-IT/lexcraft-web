import { useEffect, useState } from 'react';
import { workService } from '../../../../services/workService';
import { plannerStore } from '../../planner/plannerStore';
import { workFailure } from '../WorkRegisterRead';
import { workChanged, workStore } from '../workStore';
import { ImpegnoResponsible } from './ImpegnoResponsible';

/**
 * «Responsabile» in the sheet of a plain task, where Work is: read from the impegno (`GET /work/impegni/:id`), written with
 * `PATCH /work/impegni/:id { responsibleMemberId }` when a member is chosen. A task that turns out to be a hearing, a term or a
 * check has its responsible in the event's own sheet, so nothing is drawn for it. A refusal says why (`workFailure`)
 * and reads again.
 */
export function ImpegnoTaskResponsible({ taskId }: { taskId: string }) {
  const version = workStore((s) => s.version);
  const [state, setState] = useState<{ taskId: string; responsible: string | null; isEvent: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    workService.getImpegno(taskId).then(
      (answer) => live && setState({ taskId, responsible: answer.responsible?.id ?? null, isEvent: answer.event !== null }),
      (failure: { status?: number } | null) => console.warn('[work] the impegno could not be read', failure?.status ?? 'no answer'),
    );
    return () => {
      live = false;
    };
  }, [taskId, version]);
  if (!state || state.taskId !== taskId || state.isEvent) return null;
  const change = async (memberId: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await workService.updateImpegno(taskId, { responsibleMemberId: memberId });
      setState({ taskId, responsible: memberId, isEvent: false });
      workChanged();
      plannerStore.getState().changed();
    } catch (failure) {
      setError(workFailure(failure, 'Non riesco a cambiare il responsabile. Riprova.'));
      workChanged();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-1.5">
      <ImpegnoResponsible value={state.responsible} onChange={(id) => void change(id)} disabled={busy} />
      {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

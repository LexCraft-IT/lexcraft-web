import { useCallback, useEffect, useState } from 'react';
import { workService } from '../../../../services/workService';
import { taskFromApi } from '../../../../services/taskService';
import type { Task } from '../../../../types/tasks';
import type { MemberRef } from '../../../../types/work';
import { plannerStore } from '../../planner/plannerStore';
import { useHiddenRows } from './useHiddenRows';
import { workStore } from '../workStore';

/**
 * Oggi's «Senza data»: the open tasks with no date at all (`GET /work/impegni?undated=true`). A task entered with no date
 * stays so: it is not given today's. Read again after every write of the planner or of Work; a tick or a trash hides its row
 * while the write travels (`wrap` adds that to the view's own `Optimistic`). `responsible` is who answers for each, by its
 * id. Nothing is read when `enabled` is false (online, Learn and the Forum have no `/work`).
 */
export function useUndatedImpegni(enabled: boolean) {
  const plannerVersion = plannerStore((s) => s.version);
  const workVersion = workStore((s) => s.version);
  const [state, setState] = useState<{ tasks: Task[]; responsible: Map<string, MemberRef | null>; failed: boolean; loaded: boolean }>({ tasks: [], responsible: new Map(), failed: false, loaded: false });
  const { hidden, wrap, reset } = useHiddenRows();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    workService.undatedImpegni().then(
      (answer) => {
        if (!live) return;
        setState({ tasks: answer.tasks.map(taskFromApi), responsible: new Map(answer.tasks.map((task) => [task.id, task.responsible])), failed: false, loaded: true });
        reset();
      },
      (error: { status?: number } | null) => {
        console.warn('[work] the undated impegni could not be read', error?.status ?? 'no answer');
        if (live) setState((previous) => ({ ...previous, failed: true }));
      },
    );
    return () => {
      live = false;
    };
  }, [enabled, plannerVersion, workVersion, tick, reset]);
  const retry = useCallback(() => setTick((n) => n + 1), []);
  return { tasks: enabled ? state.tasks.filter((task) => !hidden.has(task.id)) : [], responsible: state.responsible, failed: enabled && state.failed, loading: enabled && !state.loaded && !state.failed, retry, wrap };
}

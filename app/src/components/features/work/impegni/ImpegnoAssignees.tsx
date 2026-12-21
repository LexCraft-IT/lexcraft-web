import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AssigneesContext } from './assigneesContext';
import { workService } from '../../../../services/workService';
import { memberName } from '../../../../types/work';
import { plannerStore } from '../../planner/plannerStore';
import { workStore } from '../workStore';

/**
 * Who answers for each plain task of the Agenda's lists (`GET /work/tasks/assignees`), read once for the whole page and again
 * after a write: a row names its responsible beside its priority (`useTaskResponsible`, in `assigneesContext.ts`). Hearings, terms and checks carry
 * their own responsible in the event, so they are not here. Nothing is read when `enabled` is false.
 */
export function ImpegnoAssigneesProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const plannerVersion = plannerStore((s) => s.version);
  const workVersion = workStore((s) => s.version);
  const [names, setNames] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    workService.taskAssignees('firm').then(
      (answer) => live && setNames(new Map(answer.assignees.flatMap((a) => { const name = memberName(a.assignee); return name ? [[a.task, name] as const] : []; }))),
      (failure: { status?: number } | null) => console.warn('[work] the tasks\' responsibles could not be read', failure?.status ?? 'no answer'),
    );
    return () => {
      live = false;
    };
  }, [enabled, plannerVersion, workVersion]);
  const value = useMemo(() => (enabled ? names : null), [enabled, names]);
  return <AssigneesContext.Provider value={value}>{children}</AssigneesContext.Provider>;
}

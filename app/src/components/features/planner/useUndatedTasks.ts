import { useCallback, useEffect, useState } from 'react';
import { workService } from '../../../services/workService';
import type { Task } from '../../../types/tasks';
import { plannerStore } from './plannerStore';
import type { Optimistic } from './taskActions';

/**
 * Work's Agenda: the open tasks with no date at all (`GET /work/impegni?undated=true`), Oggi's own «Senza data» group. A task
 * entered with no date stays so: it is not given today's. Read again after every write of the planner; a tick or a trash hides
 * its row while the write travels (`wrap` adds that to the view's own `Optimistic`). Nothing here when `enabled` is false.
 */
export function useUndatedTasks(enabled: boolean) {
  const version = plannerStore((s) => s.version);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    workService.undatedImpegni().then(
      (answer) => {
        if (!live) return;
        setTasks(answer);
        setHidden(new Set());
      },
      (error: { status?: number } | null) => console.warn('[work] the undated tasks could not be read', error?.status ?? 'no answer'),
    );
    return () => {
      live = false;
    };
  }, [enabled, version]);
  const wrap = useCallback(
    (base: Optimistic): Optimistic => {
      const set = (id: string, on: boolean) => setHidden((previous) => { const next = new Set(previous); if (on) next.add(id); else next.delete(id); return next; });
      return { hide: (id) => { set(id, true); base.hide(id); }, show: (id) => { set(id, false); base.show(id); }, landed: (id) => base.landed(id) };
    },
    [],
  );
  return { tasks: enabled ? tasks.filter((task) => !hidden.has(task.id)) : [], wrap };
}

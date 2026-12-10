import { useCallback, useState } from 'react';
import type { Optimistic } from '../../planner/taskActions';

/**
 * A list of tasks that is not the planner's own view (Oggi's «Senza data», the month's tasks) hides a row while its write
 * travels, as the views do: `wrap` adds that to the view's `Optimistic`. `reset` when the list was read again.
 */
export function useHiddenRows() {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const wrap = useCallback((base: Optimistic): Optimistic => {
    const set = (id: string, on: boolean) => setHidden((previous) => {
      const next = new Set(previous);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
    return { hide: (id) => { set(id, true); base.hide(id); }, show: (id) => { set(id, false); base.show(id); }, landed: (id) => base.landed(id) };
  }, []);
  const reset = useCallback(() => setHidden(new Set()), []);
  return { hidden, wrap, reset };
}

import { useEffect } from 'react';
import { readWorkStatus, workStore, type WorkGate } from './workStore';

/**
 * The gate of Work in three levels: `unknown`, `absent` or `present(status)`. Reads `/api/work/status` once, when the page
 * first needs it (`enabled`), and again whenever the tab comes back into view, as the planner's count does. Several
 * components may call it: reads in flight are shared.
 */
export function useWorkStatus(enabled = true): WorkGate {
  const gate = workStore((s) => s.gate);
  useEffect(() => {
    if (!enabled) return undefined;
    if (workStore.getState().gate.state === 'unknown') void readWorkStatus();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void readWorkStatus();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enabled]);
  return gate;
}

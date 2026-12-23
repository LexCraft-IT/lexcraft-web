import { useEffect, useState } from 'react';
import { getSignupStatus } from '../../services/authService';

/** How long the form waits for the answer before it shows all the same. */
const PATIENCE_MS = 1500;

/**
 * Whether the server takes sign-ups (G-874), asked once as the page opens. An answer that fails or is late counts as
 * open: the form shows, and the server decides when it is sent. A late «closed» still counts.
 */
export function useSignupOpen(ask: boolean): 'asking' | 'open' | 'closed' {
  const [state, setState] = useState<'asking' | 'open' | 'closed'>('asking');
  useEffect(() => {
    if (!ask) return undefined;
    let live = true;
    const settle = (open: boolean) => { if (live) setState(open ? 'open' : 'closed'); };
    const timer = window.setTimeout(() => settle(true), PATIENCE_MS);
    getSignupStatus()
      .then((answer) => settle(answer?.open !== false))
      .catch(() => settle(true))
      .finally(() => window.clearTimeout(timer));
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [ask]);
  return state;
}

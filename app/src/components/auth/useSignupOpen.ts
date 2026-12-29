import { useEffect, useState } from 'react';
import { getSignupStatus } from '../../services/authService';

/** How long the form waits for the answer before it shows all the same. */
const PATIENCE_MS = 1500;

/** `few`: open, with few seats left. */
export type SignupState = 'asking' | 'open' | 'few' | 'closed';

/**
 * Whether the server takes sign-ups (G-874), asked once as the page opens. An answer that fails or is late counts as
 * open: the form shows, and the server decides when it is sent. A late «closed» still counts.
 */
export function useSignupOpen(ask: boolean): SignupState {
  const [state, setState] = useState<SignupState>('asking');
  useEffect(() => {
    if (!ask) return undefined;
    let live = true;
    const settle = (next: SignupState) => { if (live) setState(next); };
    const timer = window.setTimeout(() => settle('open'), PATIENCE_MS);
    getSignupStatus()
      .then((answer) => settle(answer?.open === false ? 'closed' : answer?.few ? 'few' : 'open'))
      .catch(() => settle('open'))
      .finally(() => window.clearTimeout(timer));
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [ask]);
  return state;
}

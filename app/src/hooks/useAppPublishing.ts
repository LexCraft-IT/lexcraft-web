import { useEffect, useState } from 'react';
import { getOnlineState } from '../services/localOnline';
import { useInDesktopApp } from './useInDesktopApp';

/**
 * Whether this page runs in a desktop app that offers publishing in the community (G-850): its local server says so, and
 * an app that does not ask for the permission when it signs in does not. False on the web, and until the answer comes:
 * the reader then stays read-only in the app, as before.
 */
export function useAppPublishing(): boolean {
  const inApp = useInDesktopApp();
  const [offered, setOffered] = useState(false);
  useEffect(() => {
    if (!inApp) return undefined;
    let live = true;
    getOnlineState().then((state) => { if (live) setOffered(state?.publishOffered === true); }, () => {});
    return () => { live = false; };
  }, [inApp]);
  return inApp && offered;
}

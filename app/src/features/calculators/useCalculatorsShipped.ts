import { useEffect, useState } from 'react';
import { readCalculators } from '../../services/localCalculators';

/** How long until the app is asked again, when it could not answer (its first steps after an update may take a while). */
export const ASK_AGAIN_MS = 5000;

/**
 * Whether this app has calculators to show: only once it has said so. False on the web, in an app made before them (its
 * server answers 404), in a build that does not carry them, and while no answer comes: it is asked again until one does.
 */
export function useCalculatorsShipped(inDesktopApp: boolean): boolean {
  const [shipped, setShipped] = useState(false);
  useEffect(() => {
    if (!inDesktopApp) return undefined;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = () => {
      readCalculators().then(
        (data) => { if (alive) setShipped(data !== null); },
        () => { if (alive) timer = setTimeout(ask, ASK_AGAIN_MS); },
      );
    };
    ask();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [inDesktopApp]);
  return inDesktopApp && shipped;
}

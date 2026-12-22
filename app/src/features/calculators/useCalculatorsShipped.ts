import { useEffect, useState } from 'react';
import { readCalculators } from '../../services/localCalculators';

/**
 * Whether this app has calculators to show: false on the web, in an app made before them (its server answers 404) and in
 * a build that does not carry them; and until the answer comes, so nothing appears only to go away. A server that fails to
 * answer does have the route: the section is drawn, and says so itself.
 */
export function useCalculatorsShipped(inDesktopApp: boolean): boolean {
  const [shipped, setShipped] = useState(false);
  useEffect(() => {
    if (!inDesktopApp) return undefined;
    let alive = true;
    readCalculators().then((data) => data !== null, () => true).then((found) => { if (alive) setShipped(found); });
    return () => { alive = false; };
  }, [inDesktopApp]);
  return inDesktopApp && shipped;
}

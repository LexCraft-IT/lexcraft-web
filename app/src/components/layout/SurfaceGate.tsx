import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { absentTarget, featureForPath, presenceOf } from '../../config/surfaces';
import { useSurface } from '../../hooks/useSurface';

/**
 * The router's reading of the table (`config/surfaces.ts`): an address of a function absent on this surface leads to
 * the search (or where its row says). While the surface is not known, an address whose function differs between web and
 * app draws nothing, so neither surface flashes the other's page nor sends the reader away by mistake; any other draws.
 */
export function SurfaceGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const surface = useSurface();
  const waitedTooLong = useWaitedTooLong(surface === undefined);
  const feature = featureForPath(pathname);
  if (!feature) return <>{children}</>;
  if (surface === undefined) {
    const differs = (presenceOf(feature, 'web') === 'absent') !== (presenceOf(feature, 'app') === 'absent');
    if (!differs) return <>{children}</>;
    // No answer for long (the question failed: no network, a 5xx): the page has its own gate or error to show, never a
    // blank for good. The server stays the barrier (Work's pages wait on `/api/work/status`).
    return waitedTooLong ? <>{children}</> : null;
  }
  if (presenceOf(feature, surface) === 'absent') return <Navigate to={absentTarget(feature)} replace />;
  return <>{children}</>;
}

/** How long a page whose function differs between web and app waits for the surface before drawing anyway. */
export const SURFACE_WAIT_MS = 4000;

function useWaitedTooLong(waiting: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = window.setTimeout(() => setLate(true), SURFACE_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);
  return waiting && late;
}

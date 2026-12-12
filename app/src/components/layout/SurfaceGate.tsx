import type { ReactNode } from 'react';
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
  const feature = featureForPath(pathname);
  if (!feature) return <>{children}</>;
  if (surface === undefined) {
    const differs = (presenceOf(feature, 'web') === 'absent') !== (presenceOf(feature, 'app') === 'absent');
    return differs ? null : <>{children}</>;
  }
  if (presenceOf(feature, surface) === 'absent') return <Navigate to={absentTarget(feature)} replace />;
  return <>{children}</>;
}

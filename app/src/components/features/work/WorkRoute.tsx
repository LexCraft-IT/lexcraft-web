import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useWorkStatus } from './useWorkStatus';

/**
 * The gate of a Work view's address: drawn only while `GET /api/work/status` answered 200. While it is not known nothing
 * is drawn (no flash), and once it is absent (the web) the address leads to `absentTo`, Work's planner by default.
 */
export function WorkRoute({ children, absentTo = '/work/scadenziario' }: { children: ReactNode; absentTo?: string }) {
  const gate = useWorkStatus();
  if (gate.state === 'unknown') return null;
  if (gate.state === 'absent') return <Navigate to={absentTo} replace />;
  return <>{children}</>;
}

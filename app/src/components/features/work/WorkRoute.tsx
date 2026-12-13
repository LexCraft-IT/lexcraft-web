import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useWorkStatus, useWorkStatusFailed } from './useWorkStatus';
import { ReadError } from './WorkRegisterParts';
import { retryWorkStatus } from './workStore';

/**
 * The gate of a Work view's address: drawn only while `GET /api/work/status` answered 200. While it is not known nothing
 * is drawn (no flash), and once it is absent (the web) the address leads to `absentTo`, Work's planner by default.
 */
export function WorkRoute({ children, absentTo = '/work/scadenziario' }: { children: ReactNode; absentTo?: string }) {
  const gate = useWorkStatus();
  const failed = useWorkStatusFailed();
  if (gate.state === 'unknown') return failed ? <ReadError what="lo stato di Work" onRetry={() => void retryWorkStatus()} /> : null;
  if (gate.state === 'absent') return <Navigate to={absentTo} replace />;
  return <>{children}</>;
}

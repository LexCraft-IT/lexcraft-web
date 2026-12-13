import { createContext, useContext } from 'react';

/** Task id → the name of whoever answers for it, from `ImpegnoAssigneesProvider`; null where there is no provider (online, Learn, the Forum). */
export const AssigneesContext = createContext<ReadonlyMap<string, string> | null>(null);

/** The name of whoever answers for a plain task, or null (no provider, or nobody). */
export function useTaskResponsible(taskId: string): string | null {
  return useContext(AssigneesContext)?.get(taskId) ?? null;
}

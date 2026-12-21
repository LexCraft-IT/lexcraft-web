import { createContext, useContext, useEffect, useId } from 'react';

/**
 * What the event's sheet asks of the forms inside it: «I hold text that is not saved». The sheet closes without a
 * question while none does; a form outside a sheet reports to nobody.
 */
export const DirtyContext = createContext<(id: string, dirty: boolean) => void>(() => {});

/** Reports, while mounted, whether this form holds unsaved text; leaving (saved, cancelled) reports clean. */
export function useReportDirty(dirty: boolean): void {
  const report = useContext(DirtyContext);
  const id = useId();
  useEffect(() => {
    report(id, dirty);
    return () => report(id, false);
  }, [report, id, dirty]);
}

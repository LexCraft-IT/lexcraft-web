import type { ReactNode } from 'react';
import { SwitchGate } from '../SwitchGate';
import { useCoursesSwitch } from './coursesSwitch';

/**
 * «Percorsi»'s pages only while the switch `lingo_courses` is on (courses spec §10.10): with it off nothing of the
 * courses appears (`SwitchGate`).
 */
export function CoursesGate({ children }: { children: ReactNode }) {
  return (
    <SwitchGate state={useCoursesSwitch()} what="i percorsi sono disponibili">
      {children}
    </SwitchGate>
  );
}

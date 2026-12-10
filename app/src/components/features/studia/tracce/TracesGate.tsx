import type { ReactNode } from 'react';
import { SwitchGate } from '../SwitchGate';
import { useTracesSwitch } from './tracesSwitch';

/** The exam traces' pages only while the switch `lingo_traces` is on (`SwitchGate`). */
export function TracesGate({ children }: { children: ReactNode }) {
  return (
    <SwitchGate state={useTracesSwitch()} what="le tracce d’esame sono disponibili">
      {children}
    </SwitchGate>
  );
}

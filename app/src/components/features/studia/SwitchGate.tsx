import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { loadAssistantFeatures } from '../../../store/assistantProposals';
import { Button } from '../../ui/Button';
import { MUTED_TEXT } from './progress/tokens';

interface SwitchGateProps {
  state: 'unknown' | 'on' | 'off';
  /** What the switch opens, with its verb, after «sapere se»: «i percorsi sono disponibili». */
  what: string;
  children: ReactNode;
}

/**
 * A part of Learn drawn only while its server switch is on. The features are read again as a page mounts, since an
 * administrator may have switched it either way meanwhile: an «off» known from before waits for that read, and only an
 * «off» it confirms goes back to «Oggi». A switch that could not be read at all says so, with «Riprova».
 */
export function SwitchGate({ state, what, children }: SwitchGateProps) {
  const [reads, setReads] = useState(0);
  const [settled, setSettled] = useState(-1);
  useEffect(() => {
    let live = true;
    void loadAssistantFeatures().finally(() => {
      if (live) setSettled(reads);
    });
    return () => {
      live = false;
    };
  }, [reads]);
  const read = settled === reads;
  if (state === 'on') return <>{children}</>;
  if (state === 'off' && read) return <Navigate to="/learn/ripasso" replace />;
  if (state === 'unknown' && read) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
        <p className="min-w-0 flex-1 basis-60">Non è stato possibile sapere se {what}: forse sei offline.</p>
        <Button type="button" variant="secondary" size="lg" onClick={() => setReads((n) => n + 1)}>
          Riprova
        </Button>
      </div>
    );
  }
  return (
    <p role="status" className={cn('text-sm', MUTED_TEXT)}>
      Caricamento…
    </p>
  );
}

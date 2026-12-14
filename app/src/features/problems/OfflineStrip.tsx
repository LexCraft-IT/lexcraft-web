import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';
import { Button } from '../../components/ui/Button';

function subscribe(change: () => void) {
  window.addEventListener('online', change);
  window.addEventListener('offline', change);
  return () => {
    window.removeEventListener('online', change);
    window.removeEventListener('offline', change);
  };
}
const online = () => navigator.onLine;
const serverOnline = () => true;

/**
 * Without the network (rifinitura 2, «Senza rete»): a strip under the bar that says what still works and what waits.
 * What is open is read, notes are written; the search, the case law and the glosses come back with the network. It
 * follows the browser's own `online`/`offline` events and goes by itself when the network is back; «Riprova» reloads.
 */
export function OfflineStrip() {
  const isOnline = useSyncExternalStore(subscribe, online, serverOnline);
  if (isOnline) return null;
  return (
    <div
      role="status"
      data-testid="offline-strip"
      className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-ink-200 bg-[hsl(var(--hl-yellow-bg)/0.55)] px-6 py-2 font-sans text-[13px]/[19px] text-ink-900 dark:border-ink-800 dark:bg-[hsl(var(--hl-yellow-bg)/0.4)] dark:text-ink-50"
    >
      <WifiOff aria-hidden size={16} className="shrink-0 text-[hsl(var(--hl-yellow-fg))] dark:text-warning" />
      <span className="min-w-0 flex-1">
        <b className="font-semibold">Sei offline.</b> Leggi quello che hai già aperto; ricerca, giurisprudenza e glosse tornano con la rete.
      </span>
      <Button type="button" size="sm" variant="link" onClick={() => window.location.reload()}>
        Riprova
      </Button>
    </div>
  );
}

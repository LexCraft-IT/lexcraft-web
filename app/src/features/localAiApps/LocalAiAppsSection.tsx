import { useCallback, useEffect, useRef, useState } from 'react';
import { Unplug } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { WireConfirm } from '../../components/ui/wireConfirm/WireConfirm';
import {
  connectMcpClient,
  isMcpTooSoon,
  isMcpUnavailable,
  listMcpConnections,
  revokeMcpConnection,
  type McpAccess,
  type McpClient,
  type McpConnection,
  type McpConnections,
} from '../../services/localMcp';

/** How often the list is read while the app's dialog waits for the lawyer, and for how long. */
export const MCP_POLL_MS = 2000;
export const MCP_POLL_LIMIT_MS = 2 * 60 * 1000;

const CLIENT_LABELS: Record<McpClient, string> = {
  'claude-desktop': 'Claude (app da scrivania)',
  'claude-code': 'Claude Code',
  cursor: 'Cursor',
  vscode: 'VS Code (Copilot)',
  windsurf: 'Windsurf',
  codex: 'Codex',
  gemini: 'Gemini CLI',
  'lm-studio': 'LM Studio',
  other: 'Un’altra app AI',
};
const ACCESS_LABELS: Record<McpAccess, string> = { full: 'Leggere e modificare', read: 'Solo leggere' };

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

type Load = { status: 'loading' } | { status: 'ready'; data: McpConnections } | { status: 'error' };

/**
 * «App AI collegate» in Impostazioni, in the desktop app only (the page draws it where `useDesktopAppAnswer` says so).
 * The lawyer picks his AI application and what it may do; the app's own dialog then asks him, so this page only polls
 * the list (every 2 s, for up to 2 minutes, or until the client is no longer waiting) to show the result.
 */
export function LocalAiAppsSection() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [client, setClient] = useState<McpClient>('claude-desktop');
  const [access, setAccess] = useState<McpAccess>('full');
  const [sending, setSending] = useState(false);
  // The clients whose dialog is being waited for, with the ids held before they were asked (to tell a new connection).
  const [waiting, setWaiting] = useState<{ clients: McpClient[]; known: string[] } | null>(null);
  const [message, setMessage] = useState<{ text: string; alert: boolean } | null>(null);
  const [pending, setPending] = useState<McpConnection | null>(null);
  const [shown, setShown] = useState<McpConnection | null>(null);
  const [revokeFrom, setRevokeFrom] = useState<HTMLElement | null>(null);
  const [revoked, setRevoked] = useState<string[]>([]);
  const alive = useRef(true);
  const waitingRef = useRef(waiting);
  waitingRef.current = waiting;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const read = useCallback(async (): Promise<McpConnections | null> => {
    try {
      const data = await listMcpConnections();
      if (!alive.current) return null;
      setLoad({ status: 'ready', data });
      return data;
    } catch {
      if (alive.current) setLoad((current) => (current.status === 'ready' ? current : { status: 'error' }));
      return null;
    }
  }, []);

  // The first read; a dialog still waiting from before (the page was reopened) is waited for as well.
  useEffect(() => {
    void read().then((data) => {
      if (data && data.pending.length > 0 && !waitingRef.current) {
        setWaiting({ clients: data.pending, known: data.connections.map((row) => row.id) });
      }
    });
  }, [read]);

  // While a dialog waits: the list every 2 s, until its clients are not waiting any more, or two minutes.
  useEffect(() => {
    if (!waiting) return undefined;
    const started = Date.now();
    let missing = 0;
    const timer = setInterval(() => {
      void read().then((data) => {
        if (!data || !alive.current) return;
        const stillAsked = waiting.clients.some((name) => data.pending.includes(name));
        if (stillAsked) {
          missing = 0;
          if (Date.now() - started >= MCP_POLL_LIMIT_MS) {
            setWaiting(null);
            setMessage({ text: 'Nessuna risposta dalla finestra di LexCraft. Puoi riprovare.', alert: true });
          }
          return;
        }
        const added = data.connections.filter((row) => !waiting.known.includes(row.id) && waiting.clients.includes(row.client));
        // The request leaves the waiting list a moment before the connection is written: one more look before «annullata».
        if (added.length === 0 && ++missing < 2) return;
        setWaiting(null);
        setMessage(
          added.length > 0
            ? { text: `${CLIENT_LABELS[added[0].client]} è collegata.`, alert: false }
            : { text: 'Collegamento non completato: la richiesta è stata annullata o è scaduta.', alert: true },
        );
      });
    }, MCP_POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, read]);

  const connect = async () => {
    if (sending || waiting) return;
    setSending(true);
    setMessage(null);
    const known = load.status === 'ready' ? load.data.connections.map((row) => row.id) : [];
    try {
      await connectMcpClient(client, access);
      if (!alive.current) return;
      setWaiting({ clients: [client], known });
    } catch (error) {
      if (!alive.current) return;
      if (isMcpUnavailable(error)) {
        setLoad({ status: 'ready', data: { available: false, connections: [], pending: [] } });
      } else {
        setMessage({
          text: isMcpTooSoon(error) ? 'Attendi un attimo e riprova.' : 'Non sono riuscito ad avviare il collegamento. Riprova.',
          alert: true,
        });
      }
    } finally {
      if (alive.current) setSending(false);
    }
  };

  const confirmRevoke = async (): Promise<string | null> => {
    const row = pending;
    setPending(null);
    if (!row) return null;
    try {
      await revokeMcpConnection(row.id);
      setMessage({ text: `${CLIENT_LABELS[row.client]} è stata scollegata.`, alert: false });
      setRevoked((ids) => [...ids, row.id]);
      return 'Scollegata';
    } catch {
      // The list is read again (a connection already gone, a 404, drops out of it), so the page says what the app holds.
      setMessage({ text: 'Non sono riuscito a scollegare l’app. Riprova.', alert: true });
      void read();
      return null;
    }
  };

  // The tick has been said: the row goes, and the list is read again as the app holds it.
  const dropRevoked = () => {
    setRevoked([]);
    setLoad((current) =>
      current.status === 'ready'
        ? { status: 'ready', data: { ...current.data, connections: current.data.connections.filter((row) => !revoked.includes(row.id)) } }
        : current,
    );
    void read();
  };

  const unavailable = load.status === 'ready' && !load.data.available;

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">App AI collegate</h3>
      <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        {load.status === 'loading' && <p className="text-xs text-slate-500">Caricamento…</p>}
        {load.status === 'error' && <p role="alert" className="text-xs text-red-600">Impossibile caricare le app AI collegate.</p>}
        {unavailable && <p className="text-xs text-slate-500">Non disponibile in questa versione</p>}
        {load.status === 'ready' && load.data.available && (
          <>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Collega la tua IA: potrà fare quello che fai tu dall’app, le pratiche e Work, norme e sentenze, i dossier di studio e
              le note. Quello che legge viene inviato al servizio dell’IA che usi (per Claude, Anthropic), non passa per LexCraft. Le eliminazioni e le modifiche alle regole dei
              termini te le chiederà una per una.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select label="App" size="sm" value={client} disabled={waiting !== null} onChange={(event) => setClient(event.target.value as McpClient)}>
                {(Object.keys(CLIENT_LABELS) as McpClient[]).map((name) => (
                  <option key={name} value={name}>{CLIENT_LABELS[name]}</option>
                ))}
              </Select>
              <Select label="Accesso" size="sm" value={access} disabled={waiting !== null} onChange={(event) => setAccess(event.target.value as McpAccess)}>
                {(Object.keys(ACCESS_LABELS) as McpAccess[]).map((name) => (
                  <option key={name} value={name}>{ACCESS_LABELS[name]}</option>
                ))}
              </Select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="sm" onClick={() => void connect()} loading={sending} disabled={waiting !== null}>
                Collega…
              </Button>
              {waiting && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">Conferma nella finestra di LexCraft</p>}
            </div>
            {load.data.connections.length === 0 ? (
              <p className="text-xs text-slate-500">Nessuna app AI collegata.</p>
            ) : (
              <ul className="space-y-2">
                {load.data.connections.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{CLIENT_LABELS[row.client]}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{ACCESS_LABELS[row.access]}</p>
                      <p className="text-xs text-slate-500">Collegata il {formatDate(row.createdAt)}</p>
                      <p className="text-xs text-slate-500">{row.lastUsedAt ? `Ultimo uso: ${formatDate(row.lastUsedAt)}` : 'Mai usata'}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={<Unplug size={14} aria-hidden />}
                      aria-label={`Scollega ${CLIENT_LABELS[row.client]}`}
                      disabled={revoked.includes(row.id)}
                      onClick={(event) => {
                        setRevokeFrom(event.currentTarget);
                        setPending(row);
                        setShown(row);
                      }}
                    >
                      Scollega
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {message && (
          <p role={message.alert ? 'alert' : 'status'} className={message.alert ? 'text-xs text-red-600 dark:text-red-400' : 'text-xs text-slate-500'}>
            {message.text}
          </p>
        )}
      </div>
      {/* The application loses its access at once: drawn from its button. */}
      <WireConfirm
        open={pending !== null}
        variant="danger"
        title="Scollegare l’app AI?"
        message={
          shown
            ? `${CLIENT_LABELS[shown.client]} non potrà più leggere né modificare il tuo Work. Per usarla di nuovo dovrai collegarla un’altra volta.`
            : ''
        }
        confirmLabel="Scollega"
        onConfirm={confirmRevoke}
        origin={revokeFrom}
        onOutcomeDone={dropRevoked}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

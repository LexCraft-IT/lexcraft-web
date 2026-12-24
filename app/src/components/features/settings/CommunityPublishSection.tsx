import { useEffect, useState } from 'react';
import { Button } from '../../ui/Button';
import { useAppPublishing } from '../../../hooks/useAppPublishing';
import { ensurePublishing, getPublishState, withdrawPublish, type PublishState } from '../../../services/communityPublish';

/**
 * «Pubblicare nella comunità da questo computer» (G-850, spec §3.4), in the desktop app's Impostazioni → Dati e privacy:
 * whether the permission is there, and the way to take it away or give it. Nothing where the app does not offer it.
 */
export function CommunityPublishSection() {
  const offered = useAppPublishing();
  const [state, setState] = useState<Pick<PublishState, 'state' | 'permission'> | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!offered) return undefined;
    let live = true;
    void getPublishState().then((read) => { if (live) setState(read); });
    return () => { live = false; };
  }, [offered]);

  if (!offered || state === null) return null;
  const active = state.permission;
  const unknown = !active && state.state === 'network_needed';

  const withdraw = async () => {
    setBusy(true);
    try {
      const { confirmed } = await withdrawPublish();
      setState({ state: 'community_write_required', permission: false });
      setMessage(confirmed ? 'Permesso tolto.' : 'Permesso tolto su questo computer. LexCraft online lo saprà appena torna la rete.');
    } catch {
      setMessage('Non sono riuscito a togliere il permesso. Riprova.');
    } finally {
      setBusy(false);
    }
  };
  const allow = async () => {
    setBusy(true);
    setMessage(null);
    const writer = await ensurePublishing({ fresh: true, start: true });
    if (writer) setState({ state: 'ready', permission: true });
    setBusy(false);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-slate-700 dark:text-slate-300">
        <span className="font-semibold">Pubblicare nella comunità da questo computer</span>: {active ? 'attivo' : unknown ? 'non verificabile senza rete' : 'non attivo'}
      </p>
      <div className="flex gap-2">
        {/* Without the network it may be on: it can be taken away all the same. */}
        {(active || unknown) && <Button type="button" variant="secondary" size="sm" onClick={() => void withdraw()} disabled={busy}>Togli il permesso</Button>}
        {!active && !unknown && <Button type="button" variant="secondary" size="sm" onClick={() => void allow()} disabled={busy}>Attiva</Button>}
      </div>
      <p role="status" className="w-full text-xs text-slate-600 empty:hidden dark:text-slate-400">{message}</p>
    </div>
  );
}

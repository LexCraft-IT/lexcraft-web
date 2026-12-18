import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Tile, TileTitle } from '../../components/ui/Tile';
import { useInDesktopApp } from '../../hooks/useInDesktopApp';
import {
  PRACTICES_STAY_SENTENCE,
  clearLocalSources,
  getLocalChoices,
  getLocalSourcesSpace,
  getOnlineState,
  setSourcesMode,
  type LocalChoices,
} from '../../services/localOnline';

/** «Non ora», on this computer (`services/sessionEnd.ts`). */
export const ONLINE_SOURCES_TILE_KEY = 'lexcraft.online-sources-tile';

const megabytes = (bytes: number): number => Math.max(1, Math.round(bytes / (1024 * 1024)));

const PROSE = 'max-w-measure text-pretty text-[15px] leading-relaxed text-ink-600 dark:text-ink-400';

/**
 * On the desktop app's search page, once an account on LexCraft online is connected (T201, Luca's report, spec
 * 2026-12-17-desktop-connect-online-account-design): while the sources are read on the computer, «Ora puoi leggere le
 * fonti con LexCraft online»; once they are read online, the space the local sources' data take, to recover. Only the
 * data: the program that reads them is inside the signed app and stays. Until «Non ora». In beta every account (G-801).
 */
export function OnlineSourcesTile({ className }: { className?: string }) {
  const inApp = useInDesktopApp();
  const [shown, setShown] = useState(() => {
    try {
      return localStorage.getItem(ONLINE_SOURCES_TILE_KEY) === null;
    } catch {
      return true;
    }
  });
  const [connected, setConnected] = useState(false);
  const [choices, setChoices] = useState<LocalChoices | null>(null);
  const [bytes, setBytes] = useState<number | null>(null);
  const [phase, setPhase] = useState<'idle' | 'busy' | 'cleared' | 'failed'>('idle');

  useEffect(() => {
    if (!inApp || !shown) return undefined;
    let live = true;
    void (async () => {
      const state = await getOnlineState().catch(() => null);
      if (!live || !state?.available || !state.signedIn) return;
      const [read, space] = await Promise.all([getLocalChoices(), getLocalSourcesSpace()]);
      if (!live) return;
      setConnected(true);
      setChoices(read);
      setBytes(space);
    })();
    return () => {
      live = false;
    };
  }, [inApp, shown]);

  if (!inApp || !shown || !connected || !choices) return null;
  const local = choices.sources === 'local';
  if (!local && phase !== 'cleared' && !(bytes && bytes > 0)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(ONLINE_SOURCES_TILE_KEY, '1');
    } catch {
      // storage refused: hidden for this page only
    }
    setShown(false);
  };
  const switchToOnline = async () => {
    setPhase('busy');
    try {
      await setSourcesMode('online');
      // Only what the app says it kept: a choice it could not keep stays as it was, and is said.
      const read = await getLocalChoices();
      if (read?.sources !== 'online') return setPhase('failed');
      setChoices(read);
      setPhase('idle');
    } catch {
      setPhase('failed');
    }
  };
  const clear = async () => {
    setPhase('busy');
    try {
      await clearLocalSources();
      setPhase('cleared');
    } catch {
      setPhase('failed');
    }
  };

  return (
    <Tile className={className}>
      <section aria-labelledby="fonti-online">
        <TileTitle id="fonti-online" className="mb-2">Fonti con LexCraft online</TileTitle>
        {local ? (
          <p className={PROSE}>
            Ora puoi leggere le fonti con LexCraft online: le ricerche non pesano più su questo computer. {PRACTICES_STAY_SENTENCE}
          </p>
        ) : phase === 'cleared' ? (
          <p role="status" className={PROSE}>Rimozione avviata: LexCraft toglie i dati delle fonti locali. Le fonti si leggono con LexCraft online.</p>
        ) : (
          <p className={PROSE}>
            Le fonti si leggono con LexCraft online. I dati delle fonti lette sul computer occupano ancora spazio: puoi
            rimuoverli, e se un giorno torni alle fonti sul computer si ricostruiscono da soli.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {local && (
            <Button type="button" onClick={() => void switchToOnline()} loading={phase === 'busy'}>
              Usa LexCraft online
            </Button>
          )}
          {!local && phase !== 'cleared' && bytes !== null && bytes > 0 && (
            <Button type="button" variant="secondary" onClick={() => void clear()} loading={phase === 'busy'}>
              {`Rimuovi i dati delle fonti locali e recupera ${megabytes(bytes)} MB`}
            </Button>
          )}
          <Button type="button" variant="quiet" onClick={dismiss}>
            {phase === 'cleared' ? 'Chiudi' : 'Non ora'}
          </Button>
        </div>
        {phase === 'failed' && (
          <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">Non è riuscito. Riprova tra poco.</p>
        )}
      </section>
    </Tile>
  );
}

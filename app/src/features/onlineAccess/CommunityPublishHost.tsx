import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getLocalChoices, getOnlineState, glosseTurnedOff, openSourcesChoice } from '../../services/localOnline';
import {
  MISSING_WORDS, getPublishState, openPublishConsent, registerPublishAsker, type PublishMissing, type PublishWriter,
} from '../../services/communityPublish';

const POLL_MS = 2000;
/** As long as the app's shell waits for the browser, and a little more (`useOnlineSignIn`). */
const POLL_LIMIT_MS = 5 * 60 * 1000 + 30 * 1000;

const LEADS_THERE: Record<PublishMissing, string> = {
  online_sign_in: 'Collega',
  community_write_required: 'Continua nel browser',
  glosse_off: 'Fonti e dati…',
  network_needed: 'Riprova',
};

/**
 * In the desktop app, what is missing before the lawyer can publish in the community, and the way there (G-850, spec
 * §3.2). One per layout; nothing on screen until a write asks (`ensurePublishing`). It closes by itself once the
 * permission is there, and the write that asked goes on with the words it had.
 */
export function CommunityPublishHost() {
  const [missing, setMissing] = useState<PublishMissing | null>(null);
  const [phase, setPhase] = useState<'idle' | 'busy' | 'waiting' | 'failed' | 'timeout'>('idle');
  const settle = useRef<((writer: PublishWriter | null) => void) | null>(null);
  const answer = useRef<Promise<PublishWriter | null> | null>(null);
  const action = useRef<HTMLButtonElement>(null);

  const close = useCallback((writer: PublishWriter | null) => {
    settle.current?.(writer);
    settle.current = null;
    answer.current = null;
    setMissing(null);
    setPhase('idle');
  }, []);

  /** Asks again what is missing: ready closes the dialog, something else is said in its place. */
  const check = useCallback(async () => {
    const asked = settle.current;
    const state = await getPublishState();
    // Cancelled, or another question since: this answer is nobody's.
    if (!asked || settle.current !== asked) return;
    if (state.state === 'ready') close(state);
    else {
      setMissing(state.state);
      setPhase('idle');
    }
  }, [close]);

  const go = useCallback(async (what: PublishMissing) => {
    const asked = settle.current;
    setPhase('busy');
    try {
      if (what === 'network_needed') return await check();
      if (what === 'glosse_off') await openSourcesChoice();
      else await openPublishConsent();
      if (settle.current === asked) setPhase('waiting');
    } catch (error) {
      if (settle.current !== asked) return;
      if ((error as { data?: { code?: unknown } } | null)?.data?.code === 'network_needed') setMissing('network_needed');
      setPhase('failed');
    }
  }, [check]);

  useEffect(() => {
    registerPublishAsker((what, start) => {
      if (answer.current) return answer.current;
      answer.current = new Promise((resolve) => { settle.current = resolve; });
      setPhase('idle');
      setMissing(what);
      if (start && what !== 'network_needed') void go(what);
      return answer.current;
    });
    return () => {
      registerPublishAsker(null);
      settle.current?.(null);
      settle.current = null;
      answer.current = null;
    };
  }, [go]);

  // While the browser (or «Fonti e dati») has the lawyer: the local server is asked, never LexCraft online.
  useEffect(() => {
    if (phase !== 'waiting' || !missing) return undefined;
    const until = Date.now() + POLL_LIMIT_MS;
    let reading = false;
    const timer = window.setInterval(() => {
      if (Date.now() > until) return setPhase('timeout');
      if (reading) return;
      reading = true;
      const changed = missing === 'glosse_off'
        ? getLocalChoices().then((choices) => choices !== null && !glosseTurnedOff(choices))
        // Connected without the box ticked: the next check says that the permission is what is missing.
        : getOnlineState().then((state) => state?.publish === true || (missing === 'online_sign_in' && state?.signedIn === true));
      changed.then((yes) => (yes ? check() : undefined)).catch(() => {}).finally(() => { reading = false; });
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [phase, missing, check]);

  if (!missing) return null;
  const waiting = phase === 'waiting';
  return (
    <Modal
      isOpen
      onClose={() => close(null)}
      title="Pubblicare nella comunità"
      size="sm"
      cardCorners
      showCloseButton={false}
      initialFocusRef={action}
      footer={
        <>
          <Button variant="ghost" size="sm" className="min-h-[44px] md:min-h-[44px]" onClick={() => close(null)}>Annulla</Button>
          <Button ref={action} size="sm" className="min-h-[44px] md:min-h-[44px]" loading={phase === 'busy'} onClick={() => void go(missing)}>
            {waiting && missing !== 'glosse_off' ? 'Riapri il browser' : LEADS_THERE[missing]}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{MISSING_WORDS[missing]}</p>
      <p role="status" className="mt-3 text-sm text-slate-600 empty:hidden dark:text-slate-400">
        {waiting ? (missing === 'glosse_off' ? 'Riattivale in Fonti e dati: qui si continua da solo.' : 'Completa nel browser: qui si continua da solo.') : ''}
      </p>
      {(phase === 'failed' || phase === 'timeout') && (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {phase === 'timeout' ? 'Non è stato completato. Riprova.' : 'Non sono riuscito ad aprirlo. Riprova.'}
        </p>
      )}
    </Modal>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../../lib/utils';
import { connectionsService, type ConnectedApp } from '../../../../features/connections/connectionsService';
import { CopyableCode } from '../../../../features/connections/CopyableCode';
import type { Traccia } from '../../../../types/tracce';
import { buttonClassName } from '../../../ui/buttonStyles';
import { BLOCK_HEADING, MUTED_TEXT, TILE } from '../progress/tokens';
import { correctionSentence, TRACES_SCOPE } from './tracceLabels';

/** What the connected applications can do: read once, a failed read said as «not known». */
type Connection = 'loading' | 'unknown' | 'none' | 'without-permission' | 'ready';

function connectionOf(apps: ConnectedApp[]): Connection {
  const ai = apps.filter((app) => app.kind !== 'desktop');
  if (ai.length === 0) return 'none';
  return ai.some((app) => app.scopes.includes(TRACES_SCOPE)) ? 'ready' : 'without-permission';
}

const CONNECTION_WORDS: Record<Exclude<Connection, 'loading'>, string> = {
  unknown: 'Ti serve un’app AI collegata a LexCraft con il permesso di leggere le tracce d’esame.',
  none: 'Non hai ancora collegato un’app AI a LexCraft.',
  'without-permission':
    'La tua app collegata non ha ancora il permesso di leggere le tracce d’esame: te lo chiede al primo uso, oppure collegala di nuovo.',
  ready: 'La tua app AI è collegata e può leggere le tracce d’esame.',
};

/**
 * How to have an essay corrected by one's own AI application (G-669): the essay is given to the application, never to
 * LexCraft, which supplies the trace and the guide to the correction.
 */
export function CorrectionHelp({ trace }: { trace: Pick<Traccia, 'id' | 'titolo'> }) {
  const [connection, setConnection] = useState<Connection>('loading');
  useEffect(() => {
    let live = true;
    connectionsService.listConnectedApps().then(
      (apps) => live && setConnection(connectionOf(apps)),
      (error: unknown) => {
        console.warn('[Tracce] connected apps read failed', error);
        if (live) setConnection('unknown');
      },
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <section aria-labelledby="traccia-correzione" className={cn(TILE, 'grid grid-cols-1 gap-4 p-4 md:p-5')}>
      <h2 id="traccia-correzione" className={BLOCK_HEADING}>
        Fallo correggere dalla tua AI
      </h2>
      <div className="grid max-w-measure grid-cols-1 gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <p>
          Dai l’elaborato alla tua app AI, come testo, file o foto, con la frase qui sotto. L’app legge da LexCraft la traccia e
          la guida alla correzione, e ti risponde con un giudizio e un voto indicativo.
        </p>
        <p>
          L’elaborato non passa da LexCraft: lo riceve il fornitore della tua app, alle sue condizioni. La correzione è la stima
          di un’IA, non il giudizio di una commissione.
        </p>
      </div>
      <div className="grid max-w-2xl grid-cols-1 gap-1.5">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">Da scrivere alla tua app, con l’elaborato:</p>
        <CopyableCode code={correctionSentence(trace)} label="la frase per la tua app AI" />
      </div>
      <div className="grid grid-cols-1 gap-2">
        {connection !== 'loading' && <p className={cn('text-sm', MUTED_TEXT)}>{CONNECTION_WORDS[connection]}</p>}
        {connection !== 'ready' && (
          <Link to="/collega-app" className={cn(buttonClassName('secondary', 'lg'), 'justify-self-start')}>
            Collega un’app AI
          </Link>
        )}
      </div>
    </section>
  );
}

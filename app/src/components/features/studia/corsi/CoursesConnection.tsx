import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../../lib/utils';
import { connectionsService, type ConnectedApp } from '../../../../features/connections/connectionsService';
import { buttonClassName } from '../../../ui/buttonStyles';
import { FOCUS_RING, MUTED_TEXT } from '../progress/tokens';
import { COURSES_WRITE_SCOPE } from './corsiLabels';

type Connections = { status: 'loading' } | { status: 'error' } | { status: 'ready'; apps: ConnectedApp[] };

/**
 * Whether an app connected to LexCraft can create courses, and the way to «Collega la tua IA». A connection without
 * `lingo:courses:write` is told where permissions are chosen and that one made before the courses existed lacks it.
 */
export function CoursesConnection() {
  const [connections, setConnections] = useState<Connections>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    connectionsService.listConnectedApps().then(
      (apps) => live && setConnections({ status: 'ready', apps }),
      (error: unknown) => {
        console.warn('[Percorsi] connected apps read failed', error);
        if (live) setConnections({ status: 'error' });
      },
    );
    return () => {
      live = false;
    };
  }, []);

  return <ConnectionLine connections={connections} />;
}

function ConnectionLine({ connections }: { connections: Connections }) {
  const link = (
    <Link to="/collega-app" className={cn(buttonClassName('secondary', 'lg'), 'justify-self-start')}>
      Collega la tua IA
    </Link>
  );
  if (connections.status === 'loading') return link;
  if (connections.status === 'error') {
    return (
      <div className="grid grid-cols-1 gap-2">
        <p className={cn('text-sm', MUTED_TEXT)}>Ti serve un’app AI collegata a LexCraft con il permesso di creare percorsi.</p>
        {link}
      </div>
    );
  }
  const { apps } = connections;
  if (apps.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-2">
        <p className={cn('text-sm', MUTED_TEXT)}>Non hai ancora collegato un’app AI a LexCraft.</p>
        {link}
      </div>
    );
  }
  const able = apps.filter((app) => app.scopes.includes(COURSES_WRITE_SCOPE)).length;
  if (able > 0) {
    return (
      <p className={cn('text-sm', MUTED_TEXT)}>
        {able === apps.length
          ? apps.length === 1 ? 'La tua app collegata può creare percorsi.' : 'Le tue app collegate possono creare percorsi.'
          : able === 1 ? 'Una delle tue app collegate può creare percorsi.' : `${able} delle tue app collegate possono creare percorsi.`}{' '}
        <Link to="/collega-app" className={cn('-my-3 inline-block py-3 font-medium underline underline-offset-2', FOCUS_RING)}>
          Gestisci le app collegate
        </Link>
      </p>
    );
  }
  return (
    <div role="note" className="grid grid-cols-1 gap-2 rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
      <p>
        {apps.length === 1 ? 'La tua app collegata non ha' : 'Le tue app collegate non hanno'} il permesso di creare percorsi
        di studio. I permessi si scelgono quando colleghi un’app, da «Collega la tua IA»: un collegamento fatto prima che
        esistessero i percorsi non lo comprende.
      </p>
      {link}
    </div>
  );
}

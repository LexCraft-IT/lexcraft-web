import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { FOCUS_RING, TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { buttonClassName } from '../../ui/buttonStyles';
import { useLoaded } from './useLoaded';
import { indexSource } from './volumesMemory';
import { VOLUMES_PATH, chapterName, chapterPath, passi, sectionDepth, sectionName, volumeName } from './volumeLabels';
import { VOLUMES_NOTICE, VolumesFailure } from './VolumesNotice';

const DEPTH = ['', 'pl-4', 'pl-8'] as const;
const ENTRY = cn('inline-flex items-center underline decoration-slate-300 decoration-1 underline-offset-4 hover:decoration-slate-600 dark:decoration-slate-600 dark:hover:decoration-slate-300', TOUCH_TARGET_RESPONSIVE, FOCUS_RING);

/** A volume's index: its parts, their chapters with the authors, each chapter's paragraphs; every line opens its place. */
export function VolumeIndex({ volume }: { volume: number }) {
  const source = useMemo(() => indexSource(volume), [volume]);
  const { state, retry } = useLoaded(source);

  return (
    <div className="flex flex-col gap-5">
      <p>
        <Link to={VOLUMES_PATH} className={buttonClassName('link')}>Tutti i volumi</Link>
      </p>
      <div aria-live="polite" className="empty:hidden">
        {state.status === 'loading' && <p className={VOLUMES_NOTICE}>Carico l’indice…</p>}
        {state.status === 'error' && (
          <VolumesFailure http={state.http} onRetry={retry} missing={<p>Questo volume non è tra quelli caricati.</p>} />
        )}
      </div>

      {state.status === 'ready' && (
        <>
          <header className="space-y-1">
            <h2 className="font-serif text-2xl font-medium text-slate-900 max-md:text-xl dark:text-slate-50">{volumeName(state.data.volume)}</h2>
            <p className={VOLUMES_NOTICE}>{state.data.volume.titolo} · {passi(state.data.volume.passi)}</p>
          </header>

          {state.data.parti.map((parte, at) => {
            const name = [parte.nome, parte.titolo].filter(Boolean).join(' · ');
            return (
              <section key={at} aria-label={name || 'Fuori dalle parti'} className="space-y-1">
                {name && <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{name}</h3>}
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {parte.capitoli.map((capitolo) => (
                    <li key={capitolo.sezioni[0].id} className="py-3">
                      {capitolo.id !== null && (
                        <div className="space-y-0.5">
                          <Link to={chapterPath(volume, capitolo.sezioni[0].id)} className={cn(ENTRY, 'text-sm font-medium text-slate-900 dark:text-slate-100')}>
                            {chapterName(capitolo)}
                          </Link>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {capitolo.autori.length > 0 && <span className="italic">di {capitolo.autori.join(', ')} · </span>}
                            {passi(capitolo.passi)}
                          </p>
                        </div>
                      )}
                      <ul className={cn('space-y-0.5', capitolo.id !== null && 'mt-1.5 pl-4')}>
                        {capitolo.sezioni.map((sezione) => (
                          // The count beside the title's first line, however many lines the title takes.
                          <li key={sezione.id} className={cn('flex items-baseline gap-2 text-sm', DEPTH[sectionDepth(sezione.numero)])}>
                            <Link to={chapterPath(volume, sezione.id)} className={cn(ENTRY, 'min-w-0 text-slate-800 dark:text-slate-200')}>
                              {sectionName(sezione)}
                            </Link>
                            <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                              {sezione.passi}<span className="sr-only"> {sezione.passi === 1 ? 'passo' : 'passi'}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          <p className="text-xs text-slate-600 dark:text-slate-400">Fonte: Ufficio del Massimario della Corte di cassazione</p>
        </>
      )}
    </div>
  );
}

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { FOCUS_RING } from '../../../constants/interactions';
import { CONTROL_RADIUS } from '../../ui/controlStyles';
import { useLoaded } from './useLoaded';
import { volumesSource } from './volumesMemory';
import { passi, volumeName, volumePath } from './volumeLabels';
import { VOLUMES_NOTICE, VolumesFailure } from './VolumesNotice';
import type { RassegnaVolume } from './types';
import { ProblemNotice } from '../../../features/problems/ProblemNotice';
import { RASSEGNE_NOT_LOADED } from './rassegneProblems';

/** The volumes of each year, in the order the API gives them: newest year first, civil before penal, by number. */
function byYear(volumes: RassegnaVolume[]): [number, RassegnaVolume[]][] {
  const years = new Map<number, RassegnaVolume[]>();
  for (const volume of volumes) years.set(volume.anno, [...(years.get(volume.anno) ?? []), volume]);
  return [...years];
}

/** The view «Volumi»: every volume the store holds, by year; each opens its index. */
export function VolumesList() {
  const { state, retry } = useLoaded(volumesSource);
  const years = useMemo(() => (state.status === 'ready' ? byYear(state.data.volumi) : []), [state]);

  return (
    <div className="flex flex-col gap-5">
      <div aria-live="polite" className="empty:hidden">
        {state.status === 'loading' && <p className={VOLUMES_NOTICE}>Carico i volumi…</p>}
        {state.status === 'error' && (
          <VolumesFailure
            http={state.http}
            onRetry={retry}
            missing={<p>I volumi non sono ancora disponibili su questa installazione.</p>}
          />
        )}
        {state.status === 'ready' && years.length === 0 && <ProblemNotice problem={RASSEGNE_NOT_LOADED} />}
        {state.status === 'ready' && years.length > 0 && (
          <p className={VOLUMES_NOTICE}>
            {state.data.volumi.length === 1
              ? `1 volume, del ${years[0][0]}.`
              : years.length === 1
                ? `${state.data.volumi.length} volumi, del ${years[0][0]}.`
                : `${state.data.volumi.length} volumi, dal ${years[years.length - 1][0]} al ${years[0][0]}.`}
            {' '}Apri un volume per leggerne l’indice e i capitoli.
          </p>
        )}
      </div>

      {years.map(([year, volumes]) => (
        <section key={year} aria-labelledby={`rassegne-anno-${year}`}>
          <h2 id={`rassegne-anno-${year}`} className="font-serif text-xl font-medium text-slate-900 dark:text-slate-50">{year}</h2>
          <ul className="mt-1 divide-y divide-slate-100 dark:divide-slate-800">
            {volumes.map((volume) => (
              <li key={volume.id}>
                <Link
                  to={volumePath(volume.id)}
                  className={cn(
                    '-mx-2 flex min-h-[44px] flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-2 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800',
                    CONTROL_RADIUS,
                    FOCUS_RING,
                  )}
                >
                  <span className="font-medium text-slate-900 dark:text-slate-100">{volumeName(volume, { year: false })}</span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">{passi(volume.passi)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {years.length > 0 && (
        <p className="text-xs text-slate-600 dark:text-slate-400">Fonte: Ufficio del Massimario della Corte di cassazione</p>
      )}
    </div>
  );
}

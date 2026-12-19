import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { tracceService } from '../../../../services/tracceService';
import type { SessioneSenzaScritto, TracciaInLista } from '../../../../types/tracce';
import { Button } from '../../../ui/Button';
import { EmptyState } from '../../../ui/EmptyState';
import { Input } from '../../../ui/Input';
import { Select } from '../../../ui/Select';
import { ReadFailure } from '../corsi/ReadFailure';
import { useCourseRead } from '../corsi/useCourseRead';
import { FOCUS_RING, MUTED_TEXT, TILE } from '../progress/tokens';
import { MATERIA_LABEL } from '../studiaLabels';
import { filterTraces, PROVA_LABEL, provaLine, sessionsOf, tracePath, type TraceFilters } from './tracceLabels';
import { setTracesSwitch } from './tracesSwitch';
import { TracesGate } from './TracesGate';

/** «Tracce d’esame» (`/learn/tracce`): the bank of past traces, behind the switch `lingo_traces`. */
export function TracesView() {
  return (
    <TracesGate>
      <TracesList />
    </TracesGate>
  );
}

const FILTERS = ['q', 'materia', 'prova', 'anno'] as const;

function TracesList() {
  const list = useCourseRead(tracceService.list, 'tracce');
  // A 404 on the list is the switch turned off meanwhile: the gate takes the page back to «Oggi».
  const switchedOff = list.status === 'error' && list.notFound;
  useEffect(() => {
    if (switchedOff) setTracesSwitch(false);
  }, [switchedOff]);

  // The filters live in the address, so coming back from a trace finds the list as it was left.
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTERS.map((name) => [name, params.get(name) ?? ''])) as unknown as TraceFilters;
  const set = (name: (typeof FILTERS)[number], value: string) =>
    setParams(
      (before) => {
        const next = new URLSearchParams(before);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  const clear = () => setParams({}, { replace: true });

  const traces = list.data?.tracce ?? null;
  const senzaScritto = list.data?.sessioniSenzaScritto ?? [];
  const shown = traces ? filterTraces(traces, filters) : [];
  const subjects = traces ? [...new Set(traces.map((trace) => trace.materia))].sort((a, b) => MATERIA_LABEL[a].localeCompare(MATERIA_LABEL[b], 'it')) : [];

  return (
    <div className="grid grid-cols-1 gap-6 pb-8">
      <p className="max-w-measure text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        Le tracce degli scritti dell’esame da avvocato. Scegline una, scrivi l’elaborato e fallo correggere dalla tua app AI.
      </p>

      {list.status === 'error' && !switchedOff && <ReadFailure what="le tracce" offline={list.offline} stale={traces !== null} onRetry={list.reload} />}
      {traces === null && list.status === 'loading' && (
        <p role="status" className={cn('text-sm', MUTED_TEXT)}>
          Caricamento delle tracce…
        </p>
      )}

      {traces !== null && traces.length === 0 && (
        <EmptyState variant="generic" title="Nessuna traccia, per ora" description="Le tracce d’esame compariranno qui appena saranno caricate." />
      )}

      {traces !== null && traces.length > 0 && (
        <>
          <div role="group" aria-label="Filtri" className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
            <div className="sm:col-span-3 lg:col-span-1">
              <Input
                type="search"
                icon={<Search size={16} aria-hidden />}
                value={filters.q}
                onChange={(event) => set('q', event.target.value)}
                aria-label="Cerca nelle tracce"
                placeholder="Cerca per tipo di atto, materia o anno"
                maxLength={100}
              />
            </div>
            <Select aria-label="Materia" value={filters.materia} onChange={(event) => set('materia', event.target.value)}>
              <option value="">Tutte le materie</option>
              {subjects.map((materia) => (
                <option key={materia} value={materia}>
                  {MATERIA_LABEL[materia]}
                </option>
              ))}
            </Select>
            <Select aria-label="Tipo di prova" value={filters.prova} onChange={(event) => set('prova', event.target.value)}>
              <option value="">Pareri e atti</option>
              {Object.entries(PROVA_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Select aria-label="Sessione" value={filters.anno} onChange={(event) => set('anno', event.target.value)}>
              <option value="">Tutte le sessioni</option>
              {sessionsOf(traces, senzaScritto).map(({ sessione, nota }) => (
                <option key={sessione} value={String(sessione)} disabled={nota !== null}>
                  {nota === null ? `Sessione ${sessione}` : `Sessione ${sessione}: ${nota.charAt(0).toLowerCase()}${nota.slice(1)}`}
                </option>
              ))}
            </Select>
          </div>
          <NoWrittenTest sessions={senzaScritto} />

          <section aria-labelledby="tracce-elenco" className="grid grid-cols-1 gap-3">
            <h2 id="tracce-elenco" className="sr-only">
              Le tracce
            </h2>
            <p role="status" className={cn('text-sm', MUTED_TEXT)}>
              {shown.length === 1 ? '1 traccia' : `${shown.length} tracce`}
            </p>
            {shown.length === 0 ? (
              <div className="grid grid-cols-1 gap-3">
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Nessuna traccia corrisponde. La ricerca guarda titolo, materia, tipo di prova e anno, non il testo delle tracce.
                </p>
                <Button type="button" variant="secondary" size="lg" onClick={clear} className="justify-self-start">
                  Togli i filtri
                </Button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-3">
                {shown.map((trace) => (
                  <li key={trace.id}>
                    <TraceRow trace={trace} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** «Sessioni 2022, 2021 e 2020: nessuna prova scritta (orale rafforzato).» The gap is the exam's, not the bank's. */
function NoWrittenTest({ sessions }: { sessions: SessioneSenzaScritto[] }) {
  if (sessions.length === 0) return null;
  const years = sessions.map((s) => String(s.sessione));
  const named = years.length === 1 ? `Sessione ${years[0]}` : `Sessioni ${years.slice(0, -1).join(', ')} e ${years.at(-1)}`;
  // The note is the server's; when the sessions say different things, each says its own.
  const notes = [...new Set(sessions.map((s) => s.nota))];
  return (
    <p className={cn('max-w-measure text-sm', MUTED_TEXT)}>
      {notes.length === 1
        ? `${named}: ${notes[0].charAt(0).toLowerCase()}${notes[0].slice(1)}, quindi nessuna traccia.`
        : sessions.map((s) => `Sessione ${s.sessione}: ${s.nota}.`).join(' ')}
    </p>
  );
}

/** One trace: title, subject, kind of test, and a third party's text said so; the whole row opens it. */
function TraceRow({ trace }: { trace: TracciaInLista }) {
  return (
    <Link
      to={tracePath(trace.id)}
      className={cn(
        TILE,
        'group grid min-h-[44px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-[background-color] hover:bg-slate-50 dark:hover:bg-slate-800/60',
        FOCUS_RING,
      )}
    >
      <span className="grid min-w-0 grid-cols-1 gap-1">
        <span className="break-words font-serif text-lg font-medium leading-snug text-slate-900 dark:text-slate-50">{trace.titolo}</span>
        <span className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-sm', MUTED_TEXT)}>
          <span>{MATERIA_LABEL[trace.materia]}</span>
          <span>{provaLine(trace)}</span>
        </span>
        {trace.origine.avviso && (
          <span className="text-sm text-amber-800 dark:text-amber-200">
            {trace.origine.avviso}
            {trace.origine.raccolta?.nome ? ` (${trace.origine.raccolta.nome})` : ''}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden size={18} className="shrink-0 text-slate-400 transition-[translate] group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );
}

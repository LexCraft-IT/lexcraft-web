import { useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { cn } from '../../../../lib/utils';
import { tracceService } from '../../../../services/tracceService';
import { loadAssistantFeatures } from '../../../../store/assistantProposals';
import { BackLink } from '../../../ui/BackLink';
import { buttonClassName } from '../../../ui/buttonStyles';
import { ReadFailure } from '../corsi/ReadFailure';
import { useCourseRead } from '../corsi/useCourseRead';
import { SimulationEntry } from '../simulazione/SimulationEntry';
import { BLOCK_HEADING, MUTED_TEXT, TILE } from '../progress/tokens';
import { MATERIA_LABEL } from '../studiaLabels';
import { CorrectionHelp } from './CorrectionHelp';
import { provaLine, TRACES_PATH } from './tracceLabels';
import { TracesGate } from './TracesGate';

/** A trace (`/learn/tracce/:id`): its text, its origin, the real test's conditions and the correction by one's own AI. */
export function TracePage() {
  const { id = '' } = useParams<{ id: string }>();
  return (
    <TracesGate>
      <Trace key={id} id={id} />
    </TracesGate>
  );
}

function Trace({ id }: { id: string }) {
  const navigate = useNavigate();
  const { key } = useLocation();
  const read = useCourseRead(() => tracceService.get(id), `traccia:${id}`);
  const notFound = read.status === 'error' && read.notFound;
  // A 404 may be the switch turned off meanwhile: the features read again tells, and the gate goes back to «Oggi».
  useEffect(() => {
    if (notFound) void loadAssistantFeatures();
  }, [notFound]);

  if (notFound) {
    return (
      <div className="grid grid-cols-1 gap-3">
        <p className="text-sm text-slate-700 dark:text-slate-300">Questa traccia non c’è, o non è più disponibile.</p>
        <Link to={TRACES_PATH} className={cn(buttonClassName('link', 'lg'), 'justify-self-start')}>
          Torna alle tracce
        </Link>
      </div>
    );
  }
  const trace = read.data;
  if (trace === null) {
    return read.status === 'error' ? (
      <ReadFailure what="la traccia" offline={read.offline} onRetry={read.reload} />
    ) : (
      <p role="status" className={cn('text-sm', MUTED_TEXT)}>
        Caricamento della traccia…
      </p>
    );
  }

  const { condizioni, origine } = trace;
  // The collection's page, when it is a web address: anything else is not drawn as a link.
  const raccoltaUrl = origine.raccolta && /^https?:\/\//i.test(origine.raccolta.url) ? origine.raccolta.url : null;
  return (
    <div className="grid grid-cols-1 gap-6 pb-8">
      {/* Opened by its address there is nothing behind: the list. */}
      <BackLink onBack={() => (key === 'default' ? navigate(TRACES_PATH) : navigate(-1))} />
      {read.status === 'error' && <ReadFailure what="la traccia" offline={read.offline} stale onRetry={read.reload} />}

      <article aria-labelledby="traccia-titolo" className="grid grid-cols-1 gap-4">
        <header className="grid grid-cols-1 gap-1">
          <h2 id="traccia-titolo" className="break-words font-serif text-2xl font-medium tracking-tight text-slate-900 dark:text-slate-50">
            {trace.titolo}
          </h2>
          <p className={cn('text-sm', MUTED_TEXT)}>
            {MATERIA_LABEL[trace.materia]} · {provaLine(trace)}
          </p>
          <p className={cn('text-sm', MUTED_TEXT)}>
            Fonte:{' '}
            {raccoltaUrl && !origine.avviso ? (
              <a href={raccoltaUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {origine.etichetta}
              </a>
            ) : (
              origine.etichetta
            )}
          </p>
        </header>
        {origine.avviso && (
          <p role="note" className="max-w-measure rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            {origine.avviso}.
            {origine.raccolta && (
              <>
                {' '}Preso da{' '}
                {raccoltaUrl ? (
                  <a href={raccoltaUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
                    {origine.raccolta.nome ?? 'la raccolta'}
                  </a>
                ) : (
                  (origine.raccolta.nome ?? 'una raccolta')
                )}
                .
              </>
            )}
          </p>
        )}
        {origine.daAttualizzare && (
          <p role="note" className="max-w-measure rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            La traccia è di una sessione passata: da allora le norme possono essere cambiate. Rispondi secondo il diritto vigente.
          </p>
        )}
        <div className={cn(TILE, 'p-4 md:p-6')}>
          {/* The text as the server gives it, line breaks included. */}
          <p data-testid="traccia-testo" className="max-w-measure whitespace-pre-wrap break-words font-serif text-lg leading-relaxed text-slate-900 dark:text-slate-100">
            {trace.testoTraccia}
          </p>
        </div>
      </article>

      <section aria-labelledby="traccia-condizioni" className={cn(TILE, 'grid grid-cols-1 gap-3 p-4 md:p-5')}>
        <h2 id="traccia-condizioni" className={BLOCK_HEADING}>
          Le condizioni della prova {condizioni.sessione}
        </h2>
        <dl className="grid max-w-measure grid-cols-1 gap-2 text-sm text-slate-700 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-6 dark:text-slate-300">
          <dt className="font-medium">Durata</dt>
          <dd>{condizioni.durataOre} ore</dd>
          <dt className="font-medium">Testi ammessi</dt>
          <dd>{condizioni.testiAmmessi}</dd>
        </dl>
        <p className={cn('text-sm', MUTED_TEXT)}>{condizioni.fonte}</p>
      </section>

      <SimulationEntry trace={trace} />

      <CorrectionHelp trace={trace} />
    </div>
  );
}

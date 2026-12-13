import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../../../lib/utils';
import type { Traccia } from '../../../../types/tracce';
import { Button } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/buttonStyles';
import { WireConfirm } from '../../../ui/wireConfirm/WireConfirm';
import { BLOCK_HEADING, TILE } from '../progress/tokens';
import { simulationPath } from '../tracce/tracceLabels';
import { momentOf } from './simulationClock';
import { clearDraft, loadDraft } from './simulationDraft';

/** On a trace's page: begin the simulation, or go back to the essay kept in this browser and delete it. */
export function SimulationEntry({ trace }: { trace: Pick<Traccia, 'id' | 'condizioni'> }) {
  const [draft, setDraft] = useState(() => loadDraft(trace.id));
  const [asking, setAsking] = useState<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const remove = () => {
    setAsking(null);
    const gone = clearDraft(trace.id);
    setFailed(!gone);
    if (!gone) return;
    setDraft(null);
    // The button asked from is gone: the focus goes to the block's heading, not to the page's body.
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  return (
    <section aria-labelledby="traccia-simulazione" className={cn(TILE, 'grid grid-cols-1 gap-3 p-4 md:p-5')}>
      <h2 ref={heading} tabIndex={-1} id="traccia-simulazione" className={cn(BLOCK_HEADING, 'focus:outline-none')}>
        {draft ? 'Il tuo elaborato' : 'Simula la prova'}
      </h2>
      <p className="max-w-measure text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {draft === null
          ? `Scrivi l’elaborato con il tempo della prova, ${trace.condizioni.durataOre} ore.`
          : draft.deliveredAt === null
            ? `La simulazione è in corso: scade ${momentOf(draft.startedAt + draft.durationSeconds * 1000)}.`
            : `Consegnato ${momentOf(draft.deliveredAt)}.`}{' '}
        L’elaborato resta solo in questo browser: non viene inviato a LexCraft e su un altro dispositivo non lo trovi.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Link to={simulationPath(trace.id)} className={buttonClassName('primary', 'lg')}>
          {draft === null ? 'Vai alla simulazione' : draft.deliveredAt === null ? 'Riprendi la simulazione' : 'Rileggi l’elaborato'}
        </Link>
        {draft && (
          <Button type="button" variant="quiet" size="lg" onClick={(event) => setAsking(event.currentTarget)}>
            Cancella l’elaborato
          </Button>
        )}
      </div>
      {failed && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          Il browser non ha permesso di cancellarlo: riprova.
        </p>
      )}
      <WireConfirm
        open={asking !== null}
        variant="danger"
        title="Cancelli l’elaborato?"
        message="È cancellato da questo browser e non si recupera."
        confirmLabel="Cancella"
        cancelLabel="Annulla"
        origin={asking}
        onConfirm={remove}
        onCancel={() => setAsking(null)}
      />
    </section>
  );
}

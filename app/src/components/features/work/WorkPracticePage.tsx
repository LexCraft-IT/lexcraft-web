import { useState, type ReactNode } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { workService } from '../../../services/workService';
import type { WorkPracticeCard } from '../../../types/work';
import { WorkPracticeDiary } from './WorkPracticeDiary';
import { WorkDocumentiSection } from './documenti';
import { WorkContabilitaSection } from './contabilita/WorkContabilitaSection';
import { PracticeQuadro } from './PracticeQuadro';
import { WorkProceedingBlock } from './WorkProceedingBlock';
import { WorkProceedingNew } from './WorkProceedingNew';
import { MUTED, ReadError, ReadSkeleton, ViewHeading } from './WorkRegisterParts';
import { useWorkRead } from './WorkRegisterRead';
import { WORK_PATH, type WorkSection } from './workLabels';

/**
 * A practice has one page, its dossier's (`/pratiche?dossier=<id>`): this address, `/work/registro/:code`, only leads there,
 * to the section the old `?scheda=` named. The sections of Work below are what `DossierDetailView` draws under its tabs,
 * with the practice's head (`PracticeHead`); it loads these files only where Work is, as the gate says.
 */
// The old card's «Attività» listed the open tasks an event generated: they are tasks of the practice's dossier, in «Quadro»
// (W2), as the diary is in «Cronologia».
const OLD_SCHEDA: Record<string, string> = { attivita: 'quadro', procedimenti: 'procedimenti', diario: 'cronologia' };

export function WorkPracticePage() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const practice = useWorkRead(() => workService.getPractice(code), code);
  const back = (
    <Link to={WORK_PATH.register} className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-ink-700 hover:underline dark:text-ink-200">
      <ArrowLeft size={16} aria-hidden /> Registro
    </Link>
  );
  if (practice.data) return <Navigate replace to={WORK_PATH.practiceInDossier(practice.data.dossierId, OLD_SCHEDA[params.get('scheda') ?? ''])} />;
  if (practice.status === 404) {
    return (
      <section aria-labelledby="work-view-heading" className="grid gap-3">
        {back}
        <ViewHeading>Pratica non trovata</ViewHeading>
        <p className={cn('text-sm', MUTED)}>Questa pratica non c’è nel registro: può essere nel cestino o avere un altro codice.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="work-view-heading" className="grid gap-3">
      {back}
      <ViewHeading>{`Pratica ${code}`}</ViewHeading>
      {practice.failed ? <ReadError what="la pratica" onRetry={practice.retry} /> : <ReadSkeleton />}
    </section>
  );
}

/**
 * One of Work's sections of the practice: «Quadro» (`PracticeQuadro`: its terms, the dossier's tasks handed in as
 * `tasks`, its data, parties, latest documents and accounts), its proceedings with their events, its documents, its
 * accounts; `diario` is not a tab of Work's (W2) but the diary drawn in the dossier's «Diario». `onSection` lets the
 * Quadro lead to another tab.
 */
export function WorkPracticeSection({ card, section, tasks, onSection }: { card: WorkPracticeCard; section: WorkSection | 'diario'; tasks?: ReactNode; onSection?: (section: WorkSection) => void }) {
  const [addingProceeding, setAddingProceeding] = useState(false);
  const { practice, proceedings, events, today } = card;

  return (
    <div className="grid gap-5">
      {section === 'quadro' && <PracticeQuadro card={card} tasks={tasks} onSection={onSection} />}
      {section === 'procedimenti' && (
        <section aria-labelledby="work-proceedings" className="grid gap-3">
          <h3 id="work-proceedings" className="sr-only">Procedimenti</h3>
          {proceedings.length === 0 && !addingProceeding && <p className={cn('text-sm', MUTED)}>Nessun procedimento: aggiungi il primo per metterci udienze e termini.</p>}
          {proceedings.map((proceeding) => (
            <WorkProceedingBlock
              key={proceeding.code}
              proceeding={proceeding}
              events={events.filter((event) => event.proceeding === proceeding.code)}
              practiceEvents={events}
              today={today}
            />
          ))}
          {addingProceeding ? (
            <WorkProceedingNew practice={practice.code} onClose={() => setAddingProceeding(false)} />
          ) : (
            <div>
              <Button size="lg" variant="secondary" icon={<Plus size={16} aria-hidden />} onClick={() => setAddingProceeding(true)}>Nuovo procedimento</Button>
            </div>
          )}
        </section>
      )}
      {section === 'diario' && <WorkPracticeDiary practice={practice.code} />}
      {section === 'contabilita' && <WorkContabilitaSection card={card} />}
      {section === 'documenti' && <WorkDocumentiSection practice={practice.code} />}
    </div>
  );
}

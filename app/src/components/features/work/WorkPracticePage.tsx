import { useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { workService } from '../../../services/workService';
import type { WorkEvent, WorkPracticeCard } from '../../../types/work';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import { WorkPracticeDiary } from './WorkPracticeDiary';
import { WorkAddebitiSection } from './addebiti';
import { WorkDocumentiSection } from './documenti';
import { WorkPartiSection } from './parti';
import { WorkTempoSection } from './tempo';
import { WorkEventRow } from './WorkEventRow';
import { WorkEventSheet } from './WorkEventSheet';
import { WorkProceedingBlock } from './WorkProceedingBlock';
import { WorkProceedingNew } from './WorkProceedingNew';
import { PRACTICE_FIELDS } from './WorkRegisterFields';
import { TILE } from '../studia/progress/tokens';
import { MUTED, ReadError, ReadSkeleton, ViewHeading } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { PRACTICE_STATUS_LABEL, WORK_PATH, type WorkSection } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE } from './workStyles';
import { openWorkEvent } from './workStore';
import { TaskDialog } from '../planner/TaskDialog';

/**
 * A practice has one page, its dossier's (`/pratiche?dossier=<id>`): this address, `/work/registro/:code`, only leads there,
 * to the section the old `?scheda=` named. The pieces below, the status row and the three sections of Work, are what
 * `DossierDetailView` draws beside its own tabs (it loads this file only where Work is, as the gate says).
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
 * The practice's state under the dossier's title: status, the alarm, the next event with its countdown. The event's sheet,
 * which Work's own page mounts once for its views, is mounted here: the dossier's page has no other place for it.
 */
export function WorkPracticeStatus({ card }: { card: WorkPracticeCard }) {
  const { practice, nextEvent, alarm, today } = card;
  const count = nextEvent?.effectiveDate ? countdown(nextEvent.effectiveDate, today) : null;
  return (
    <>
    <div className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
      <span className={MUTED}>{PRACTICE_STATUS_LABEL[practice.status]}</span>
      {alarm && practice.status !== 'closed' && <span className={cn(BADGE, BADGE_TONE.alarm)}>{practiceAlarmText(alarm)}</span>}
      {nextEvent ? (
        <>
          <span className="sr-only">Prossimo evento: </span>
          <Button variant="quiet" size="lg" className="h-auto min-h-11 px-2 text-left" onClick={() => openWorkEvent(nextEvent.code)}>
            {nextEvent.effectiveDate ? formatDateForDisplay(nextEvent.effectiveDate) : 'Senza data'} · {nextEvent.title}
          </Button>
          {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
        </>
      ) : (
        <span className={MUTED}>Nessun evento in arrivo</span>
      )}
    </div>
    <WorkEventSheet />
    </>
  );
}

/**
 * One of Work's sections of the practice: its fields, its proceedings with their events, its parties, time, charges and
 * documents; `diario` is not a tab (W2) but the diary drawn in the dossier's «Cronologia».
 */
export function WorkPracticeSection({ card, section }: { card: WorkPracticeCard; section: WorkSection | 'diario' }) {
  const [addingProceeding, setAddingProceeding] = useState(false);
  const [addingImpegno, setAddingImpegno] = useState(false);
  const save = useWorkWrite();
  const { practice, proceedings, events, today } = card;
  const byDate = (a: WorkEvent, b: WorkEvent) => (a.effectiveDate ?? '9999').localeCompare(b.effectiveDate ?? '9999');
  // As the Agenda's «Da guardare subito»: a date already past or missing is not «next».
  const open = events.filter((event) => event.open).sort(byDate);
  const toLook = open.filter((event) => event.effectiveDate === null || event.effectiveDate < today);
  const upcoming = open.filter((event) => event.effectiveDate !== null && event.effectiveDate >= today).slice(0, 5);
  const onSave = async (patch: Record<string, unknown>) =>
    (await save.run(() => workService.updatePractice(practice.code, { ...patch, version: practice.version }), 'Non riesco a salvare la pratica. Riprova.')) !== undefined;

  return (
    <div className="grid gap-5">
      {section === 'quadro' && (
        <>
          {/* The same window as the Agenda's «Nuovo impegno», with this practice already chosen. */}
          <div>
            <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={() => setAddingImpegno(true)}>Nuovo impegno</Button>
          </div>
          {addingImpegno && (
            <TaskDialog section="work" defaults={{ dossierId: practice.dossierId }} practice={practice.code} onClose={() => setAddingImpegno(false)} />
          )}
          <section aria-labelledby="work-practice-fields" className={cn(TILE, 'grid gap-2 p-3 md:p-4')}>
            <h3 id="work-practice-fields" className="sr-only">Dati della pratica</h3>
            {(practice.parties.client || practice.parties.counterparty) && (
              // The parties are subjects of the address book now (core #836): named here, edited with the practice's parties.
              <p className="text-sm text-ink-900 dark:text-ink-50">
                {practice.parties.client ?? 'Cliente non indicato'}
                {practice.parties.counterparty && <span className={MUTED}> contro </span>}
                {practice.parties.counterparty}
              </p>
            )}
            <WorkRegisterRecord
              model="WorkPractice"
              fields={PRACTICE_FIELDS}
              values={practice as unknown as Record<string, unknown>}
              version={practice.version}
              onSave={onSave}
              busy={save.busy}
              error={save.error}
              editLabel="Modifica i dati della pratica"
              idPrefix="practice"
            />
          </section>
          {toLook.length > 0 && (
            <section aria-labelledby="work-practice-look" className="grid gap-1">
              <h3 id="work-practice-look" className="text-base font-semibold text-ink-900 dark:text-ink-50">Da guardare subito</h3>
              <ul>{toLook.map((event) => <WorkEventRow key={event.code} event={event} today={today} showPractice={false} />)}</ul>
            </section>
          )}
          <section aria-labelledby="work-practice-next" className="grid gap-1">
            <h3 id="work-practice-next" className="text-base font-semibold text-ink-900 dark:text-ink-50">Prossimi eventi</h3>
            {upcoming.length > 0 ? (
              <ul>{upcoming.map((event) => <WorkEventRow key={event.code} event={event} today={today} showPractice={false} />)}</ul>
            ) : (
              <p className={cn('text-sm', MUTED)}>Nessun evento in arrivo.</p>
            )}
          </section>
        </>
      )}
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
      {section === 'parti' && <WorkPartiSection practice={practice.code} />}
      {section === 'tempo' && <WorkTempoSection practice={practice.code} />}
      {section === 'addebiti' && <WorkAddebitiSection practice={practice.code} />}
      {section === 'documenti' && <WorkDocumentiSection practice={practice.code} />}
    </div>
  );
}

// The header also shows the next event's countdown: an alarm about another event must say so (Luca, 3-12).
function practiceAlarmText(alarm: { code: string; text: string; daysPast?: number }): string {
  if (alarm.code !== 'overdue') return alarm.text;
  if (!alarm.daysPast) return 'Un evento è scaduto';
  return `Un evento è scaduto da ${alarm.daysPast} ${alarm.daysPast === 1 ? 'giorno' : 'giorni'}`;
}

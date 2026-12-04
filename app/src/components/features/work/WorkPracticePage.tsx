import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { MenuButton } from '../../ui/MenuButton';
import { SegmentedTabPanel, SegmentedTabs } from '../../ui/SegmentedTabs';
import { workService } from '../../../services/workService';
import type { WorkEvent } from '../../../types/work';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import { PersonalMark } from './PersonalMark';
import { WorkCode } from './WorkCode';
import { WorkPracticeDiary } from './WorkPracticeDiary';
import { WorkEventRow } from './WorkEventRow';
import { WorkProceedingBlock } from './WorkProceedingBlock';
import { WorkProceedingNew } from './WorkProceedingNew';
import { PRACTICE_FIELDS } from './WorkRegisterFields';
import { MUTED, PANEL, ReadError, ReadSkeleton, ViewHeading, WriteError } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { offerUndo } from './WorkRegisterTrash';
import { PRACTICE_STATUS_LABEL, WORK_PATH } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE } from './workStyles';
import { openWorkEvent } from './workStore';

/**
 * A practice's card at `/work/registro/:code`: header with code, client and signs (alarm, next event), its fields edited
 * where they stand, «Sposta nel cestino» (with «Annulla»), its proceedings with their events, «Nuovo procedimento», and
 * the diary. One read of the card (`/views/practice/:code`, the server's day with it) and one of the diary.
 */
/** The practice window's tabs (v4.1): the ones that already have data. «Fonti» and «Soggetti» wait for their backend. */
const TABS = [
  { id: 'quadro', label: 'Quadro' },
  { id: 'attivita', label: 'Attività' },
  { id: 'procedimenti', label: 'Procedimenti' },
  { id: 'diario', label: 'Diario' },
] as const;
type Tab = (typeof TABS)[number]['id'];
const TAB_ORDER = TABS.map((tab) => tab.id);

export function WorkPracticePage() {
  const { code = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const asked = params.get('scheda');
  const tab: Tab = TABS.some((item) => item.id === asked) ? (asked as Tab) : 'quadro';
  const chooseTab = (next: Tab) => setParams(next === 'quadro' ? {} : { scheda: next }, { replace: true });
  const heading = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();
  const card = useWorkRead(() => workService.practiceCard(code), code);
  const [addingProceeding, setAddingProceeding] = useState(false);
  const save = useWorkWrite();
  const trash = useWorkWrite();
  const loaded = card.data !== null;
  // The heading takes the focus on a change of practice, once there is one to name.
  useEffect(() => {
    if (loaded) heading.current?.focus({ preventScroll: true });
  }, [code, loaded]);

  const back = (
    <Link to={WORK_PATH.register} className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-ink-700 hover:underline dark:text-ink-200">
      <ArrowLeft size={16} aria-hidden /> Registro
    </Link>
  );
  if (card.status === 404 && !card.data) {
    return (
      <section aria-labelledby="work-view-heading" className="grid gap-3">
        {back}
        <ViewHeading headingRef={heading}>Pratica non trovata</ViewHeading>
        <p className={cn('text-sm', MUTED)}>Questa pratica non c’è nel registro: può essere nel cestino o avere un altro codice.</p>
      </section>
    );
  }
  if (!card.data) {
    return (
      <section aria-labelledby="work-view-heading" className="grid gap-3">
        {back}
        <ViewHeading headingRef={heading}>{`Pratica ${code}`}</ViewHeading>
        {card.failed ? <ReadError what="la pratica" onRetry={card.retry} /> : <ReadSkeleton />}
      </section>
    );
  }

  const { practice, proceedings, events, nextEvent, alarm, today } = card.data;
  const count = nextEvent?.effectiveDate ? countdown(nextEvent.effectiveDate, today) : null;
  const byDate = (a: WorkEvent, b: WorkEvent) => (a.effectiveDate ?? '9999').localeCompare(b.effectiveDate ?? '9999');
  // As the Agenda's «Da guardare subito»: a date already past or missing is not «next».
  const open = events.filter((event) => event.open).sort(byDate);
  const toLook = open.filter((event) => event.effectiveDate === null || event.effectiveDate < today);
  const upcoming = open.filter((event) => event.effectiveDate !== null && event.effectiveDate >= today).slice(0, 5);
  const tasks = events.flatMap((event) => event.openTasks.map((task) => ({ event, task })));
  const onSave = async (patch: Record<string, unknown>) =>
    (await save.run(() => workService.updatePractice(practice.code, { ...patch, version: practice.version }), 'Non riesco a salvare la pratica. Riprova.')) !== undefined;
  const onTrash = async () => {
    const trashed = await trash.run(() => workService.trashPractice(practice.code, practice.version), 'Non riesco a spostare la pratica nel cestino. Riprova.');
    if (!trashed) return;
    offerUndo(trashed, (t) => workService.restorePractice(t.code, t.version), 'Pratica spostata nel cestino');
    navigate(WORK_PATH.register);
  };

  return (
    <section aria-labelledby="work-view-heading" className="grid gap-5">
      {back}
      {card.failed && <ReadError what="la pratica" onRetry={card.retry} />}
      <header className="grid gap-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <ViewHeading headingRef={heading} visible barLeaf={`${practice.code} ${practice.client ?? 'Senza cliente'}`}>
            <WorkCode code={practice.code} /> {practice.client ?? 'Senza cliente'} {practice.client && <PersonalMark model="WorkPractice" field="client" />}
          </ViewHeading>
          <MenuButton
            label="Altre azioni sulla pratica"
            triggerClassName={cn(buttonClassName('quiet'), 'min-w-11 px-0 md:min-w-9', trash.busy && 'pointer-events-none opacity-60')}
            items={[{ label: 'Sposta nel cestino', icon: Trash2, danger: true, onSelect: () => void onTrash() }]}
          >
            <MoreHorizontal size={18} aria-hidden />
          </MenuButton>
        </div>
        <WriteError message={trash.error} />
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
      </header>

      <SegmentedTabs size="sm" label="Schede della pratica" className="w-fit max-w-full overflow-x-auto" panelId="work-practice-panel" tabs={TABS.map((item) => ({ id: item.id, label: item.label }))} value={tab} onChange={chooseTab} />
      <SegmentedTabPanel panelId="work-practice-panel" order={TAB_ORDER} value={tab} className="grid gap-5">
        {tab === 'quadro' && (
          <>
            <section aria-labelledby="work-practice-fields" className={cn('grid gap-2', PANEL)}>
              <h3 id="work-practice-fields" className="sr-only">Dati della pratica</h3>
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
        {tab === 'attivita' && (
          <section aria-labelledby="work-practice-tasks" className="grid gap-1">
            <h3 id="work-practice-tasks" className="text-base font-semibold text-ink-900 dark:text-ink-50">Compiti generati dagli eventi</h3>
            {tasks.length > 0 ? (
              <ul>
                {tasks.map(({ event, task }) => (
                  <li key={task.id} className="flex flex-wrap items-center gap-x-3 border-b border-slate-200 dark:border-slate-800">
                    <span className="min-h-11 min-w-0 flex-1 basis-60 py-2 text-sm font-medium text-ink-900 dark:text-ink-50">{task.title}</span>
                    <span className={cn('text-xs', MUTED)}>{task.dueDate || task.plannedDate ? formatDateForDisplay((task.dueDate ?? task.plannedDate) as string) : 'Senza data'}</span>
                    <Button variant="quiet" size="lg" onClick={() => openWorkEvent(event.code)} aria-label={`Apri ${event.code}`}><WorkCode code={event.code} /></Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cn('text-sm', MUTED)}>Nessun compito da fare: si creano dalla scheda di un evento.</p>
            )}
          </section>
        )}
        {tab === 'procedimenti' && (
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
        {tab === 'diario' && <WorkPracticeDiary practice={practice.code} />}
      </SegmentedTabPanel>
    </section>
  );
}

// The header also shows the next event's countdown: an alarm about another event must say so (Luca, 3-12).
function practiceAlarmText(alarm: { code: string; text: string; daysPast?: number }): string {
  if (alarm.code !== 'overdue') return alarm.text;
  if (!alarm.daysPast) return 'Un evento è scaduto';
  return `Un evento è scaduto da ${alarm.daysPast} ${alarm.daysPast === 1 ? 'giorno' : 'giorni'}`;
}

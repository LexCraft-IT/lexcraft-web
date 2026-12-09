import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Filter, Plus } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Listbox, type ListboxOption } from '../../ui/Listbox';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { CARD_RADIUS, CONTROL_BORDER } from '../../ui/controlStyles';
import { workService } from '../../../services/workService';
import { addDaysToIsoDate, formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import { memberName, type PracticeQuery, type PracticeStatus, type WorkArea, type WorkEvent, type WorkPractice } from '../../../types/work';
import { memberLabel, useWorkMembers } from './useWorkMembers';
import { useMediaQuery } from '../../../hooks/useIsDesktop';
import { usePracticeNames } from './usePracticeNames';
import { WorkRegisterTable } from './WorkRegisterTable';
import { WorkRegisterNew } from './WorkRegisterNew';
import { MUTED, ReadError, ReadSkeleton, ViewHeading, WorkInput } from './WorkRegisterParts';
import { useWorkRead } from './WorkRegisterRead';
import { AREA_LABEL, PRACTICE_STATUS_LABEL, WORK_PATH } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE, EVENT_ROW, ROW_LINK } from './workStyles';
import { openWorkEvent, workStore } from './workStore';

/** The open events as the register has them: read, on their way, or not readable (never drawn as «none»). */
type EventsRead = 'ok' | 'loading' | 'unread';

/** Per practice: its next open event (the earliest not past) and whether one of its open events rings an alarm. */
function nextByPractice(events: WorkEvent[]) {
  const next = new Map<string, WorkEvent>();
  const alarms = new Set<string>();
  const opened = new Map<string, number>();
  for (const event of events) {
    if (!event.open) continue;
    opened.set(event.practice, (opened.get(event.practice) ?? 0) + 1);
    if (event.alarm) alarms.add(event.practice);
    if (event.effectiveDate === null || (event.daysLeft ?? -1) < 0) continue;
    const best = next.get(event.practice);
    if (!best || event.effectiveDate < (best.effectiveDate as string)) next.set(event.practice, event);
  }
  return { next, alarms, opened };
}

/** The practice as a row, on a phone's «Elenco»: its name, state and alarm; client and counterparty; next event with its count. */
function PracticeRow({ practice, name, next, alarm, today, read }: { practice: WorkPractice; name: string; next?: WorkEvent; alarm: boolean; today: string; read: EventsRead }) {
  const count = next?.effectiveDate ? countdown(next.effectiveDate, today) : null;
  const { client, counterparty } = practice.parties;
  const responsible = memberName(practice.responsible);
  return (
    <li className={EVENT_ROW} data-practice={practice.code}>
      <Link to={WORK_PATH.practiceInDossier(practice.dossierId)} className={cn(ROW_LINK, 'h-auto min-w-0 flex-1 basis-60 flex-col items-start justify-center gap-0 px-1 text-left')}>
        <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{name}</span>
        <span className="flex items-baseline gap-2">
          <span className={cn('text-xs', MUTED)}>{PRACTICE_STATUS_LABEL[practice.status]}</span>
          {alarm && practice.status !== 'closed' && <span className={cn(BADGE, BADGE_TONE.alarm)}>Avviso</span>}
        </span>
        {(client || counterparty || responsible) && (
          <span className={cn('text-xs font-normal', MUTED)}>
            {client && client !== name && <>{client}{counterparty ? ' ' : ''}</>}
            {counterparty && <>contro {counterparty}</>}
            {responsible && <>{counterparty || (client && client !== name) ? ' · ' : ''}{responsible}</>}
          </span>
        )}
      </Link>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 sm:min-h-11 sm:px-0">
        {next ? (
          <>
            <span className="sr-only">Prossimo evento: </span>
            <Button variant="quiet" size="lg" className="h-auto min-h-11 px-0 text-left sm:px-1" onClick={() => openWorkEvent(next.code)}>
              <span className="text-sm">{formatDateForDisplay(next.effectiveDate as string)} · {next.title}</span>
            </Button>
            {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
          </>
        ) : read === 'ok' ? (
          <span className={cn('text-xs', MUTED)}>Nessun evento in arrivo</span>
        ) : read === 'unread' ? (
          <span className={cn('text-xs', MUTED)}>Eventi non letti</span>
        ) : null}
      </span>
    </li>
  );
}

/** The practice as a card (v4.1's grid): name; state, alarm; client; counterparty; open events; next date with its count. */
function PracticeCard({ practice, name, next, open, alarm, today, read }: { practice: WorkPractice; name: string; next?: WorkEvent; open: number; alarm: boolean; today: string; read: EventsRead }) {
  const count = next?.effectiveDate ? countdown(next.effectiveDate, today) : null;
  const { client, counterparty } = practice.parties;
  const responsible = memberName(practice.responsible);
  return (
    <li data-practice={practice.code} className="min-w-0">
      <Link
        to={WORK_PATH.practiceInDossier(practice.dossierId)}
        className={cn('flex h-full min-h-11 flex-col gap-2 bg-card p-5 shadow-sm transition-shadow hover:shadow-md', CARD_RADIUS, CONTROL_BORDER)}
      >
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className={cn('text-xs', MUTED)}>{PRACTICE_STATUS_LABEL[practice.status]}</span>
          {alarm && practice.status !== 'closed' && <span className={cn(BADGE, BADGE_TONE.alarm)}>Avviso</span>}
        </span>
        <span className="text-lg font-semibold text-ink-900 dark:text-ink-50">{name}</span>
        {client && client !== name && <span className={cn('text-sm', MUTED)}>{client}</span>}
        {counterparty && <span className={cn('text-sm', MUTED)}>contro {counterparty}</span>}
        <span className={cn('text-sm', MUTED)}>
          {read === 'unread' ? 'Eventi non letti' : read === 'loading' ? '' : open === 0 ? 'Nessun evento aperto' : `${open} ${open === 1 ? 'aperto' : 'aperti'}`}
          {next?.type === 'hearing' && next.effectiveDate ? ` · prossima udienza ${formatDateForDisplay(next.effectiveDate)}` : ''}
        </span>
        <span className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <span className="sr-only">Prossimo evento: </span>
          <span className={cn('text-sm', MUTED)}>{next?.effectiveDate ? formatDateForDisplay(next.effectiveDate) : read === 'ok' ? 'Nessun evento in arrivo' : read === 'unread' ? 'Eventi non letti' : ''}</span>
          {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
          {responsible && <span className={cn('text-xs', MUTED)}>{responsible}</span>}
        </span>
      </Link>
    </li>
  );
}

/** The one line for «no result», whether a filter or a quick choice emptied the list. */
const NO_MATCH = 'Nessuna pratica corrisponde ai filtri.';

/**
 * The register: one practice per card or table row (its real name, client, state, next event) with its filters (state, person, area, text) in
 * one row, behind «Filtri» on a phone, and «Nuova pratica» (a secondary button, like the planner's «Cestino»; the personal-data mark is on the practice card and the sheets, not in these rows). The next event is read from the open events once, so the
 * list is one read and one more, not one per practice.
 */
export function WorkRegisterView() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const gate = workStore((s) => s.gate);
  const [typed, setTyped] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<PracticeStatus | ''>('');
  const [person, setPerson] = useState('');
  const [area, setArea] = useState<WorkArea | ''>('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [quick, setQuick] = useState<'all' | 'week' | 'alarms'>('all');
  useEffect(() => {
    const timer = setTimeout(() => setText(typed.trim()), 250);
    return () => clearTimeout(timer);
  }, [typed]);

  const query: PracticeQuery = { ...(status && { status }), ...(person && { member: person }), ...(area && { area }), ...(text && { text }) };
  const filtered = Object.keys(query).length > 0;
  const practices = useWorkRead(() => workService.listPractices(query), JSON.stringify(query));
  const events = useWorkRead(() => workService.listEvents(), 'events');
  const { members } = useWorkMembers();
  const { next, alarms, opened } = useMemo(() => nextByPractice(events.data ?? []), [events.data]);
  // Stale events still on screen are kept (with the error); with none, «none» is never said of what was not read.
  const read: EventsRead = events.data ? 'ok' : events.failed ? 'unread' : 'loading';
  // The quick filters live on the events: without them they would answer zero as if it were true.
  const quickBlocked = quick !== 'all' && read !== 'ok';
  const { name } = usePracticeNames();
  const phone = useMediaQuery('(max-width: 767px)');
  const statusOptions = useMemo<ListboxOption<PracticeStatus | ''>[]>(
    () => [{ value: '', label: 'Ogni stato' }, ...Object.entries(PRACTICE_STATUS_LABEL).map(([value, label]) => ({ value: value as PracticeStatus, label }))],
    [],
  );
  const areaOptions = useMemo<ListboxOption<WorkArea | ''>[]>(
    () => [{ value: '', label: 'Ogni area' }, ...Object.entries(AREA_LABEL).map(([value, label]) => ({ value: value as WorkArea, label }))],
    [],
  );
  const personOptions = useMemo<ListboxOption[]>(
    () => [{ value: '', label: 'Ogni persona' }, ...members.map((member) => ({ value: member.id, label: memberLabel(member) ?? member.name }))],
    [members],
  );
  const today = gate.state === 'present' ? gate.status.today : '';
  // «Termine entro 7 giorni»: the next open event falls from today to the seventh day; «Avvisi»: an open event rings.
  const shown = (quickBlocked ? [] : practices.data ?? []).filter((practice) => {
    if (quick === 'alarms') return alarms.has(practice.code);
    if (quick === 'week') {
      const date = next.get(practice.code)?.effectiveDate;
      return !!date && today !== '' && date >= today && date <= addDaysToIsoDate(today, 6);
    }
    return true;
  });

  return (
    <section aria-labelledby="work-view-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ViewHeading headingRef={heading}>Registro</ViewHeading>
        <div className="ml-auto flex gap-2">
          <Button size="lg" variant="secondary" className="md:hidden" icon={<Filter size={16} aria-hidden />} aria-expanded={filtersOpen} aria-controls="work-register-filters" onClick={() => setFiltersOpen((o) => !o)}>
            Filtri
          </Button>
          <Button variant="secondary" icon={<Plus size={16} aria-hidden />} onClick={() => setCreating(true)}>Nuova pratica</Button>
        </div>
      </div>
      <div id="work-register-filters" role="search" aria-label="Filtri del registro" className={cn('grid-cols-1 items-end gap-2 sm:grid-cols-2 md:grid md:grid-cols-4', filtersOpen ? 'grid' : 'hidden')}>
        <WorkInput type="search" label="Cerca nel registro" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <Listbox size="lg" className="md:[&_button]:text-sm" aria-label="Stato" value={status} onChange={setStatus} options={statusOptions} />
        <Listbox size="lg" className="md:[&_button]:text-sm" aria-label="Persona" value={person} onChange={setPerson} options={personOptions} />
        <Listbox size="lg" className="md:[&_button]:text-sm" aria-label="Area" value={area} onChange={setArea} options={areaOptions} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedTabs
          size="sm"
          label="Quali pratiche"
          className="w-fit"
          tabs={[{ id: 'all', label: 'Tutte' }, { id: 'week', label: 'Termine entro 7 giorni' }, { id: 'alarms', label: 'Avvisi' }]}
          value={quick}
          onChange={setQuick}
        />
        <SegmentedTabs
          size="sm"
          label="Come mostrarle"
          className="ml-auto w-fit"
          tabs={[{ id: 'grid', label: 'Griglia' }, { id: 'list', label: 'Elenco' }]}
          value={layout}
          onChange={setLayout}
        />
        <p role="status" className={cn('text-sm', MUTED)}>
          {practices.data && !quickBlocked ? `${shown.length} ${shown.length === 1 ? 'pratica' : 'pratiche'}` : ''}
        </p>
      </div>
      {practices.failed && <ReadError what="le pratiche" onRetry={practices.retry} />}
      {events.failed && <ReadError what="gli eventi" onRetry={events.retry} />}
      {practices.loading && !practices.failed && <ReadSkeleton />}
      {practices.data && practices.data.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center dark:border-slate-700">
          <p className="text-base text-slate-900 dark:text-slate-50">{filtered ? NO_MATCH : 'Nessuna pratica'}</p>
          {!filtered && <p className={cn('mt-1 text-sm', MUTED)}>Una pratica è l’incarico di un cliente: raccoglie i suoi procedimenti e, in ciascuno, udienze, termini e scadenze.</p>}
        </div>
      )}
      {quickBlocked && read === 'loading' && <ReadSkeleton />}
      {quickBlocked && read === 'unread' && (
        <p className={cn('text-sm', MUTED)}>Gli eventi non sono stati letti: questa scelta non si può applicare.</p>
      )}
      {shown.length > 0 && layout === 'list' && !phone && (
        <WorkRegisterTable
          today={today}
          read={read}
          rows={shown.map((practice) => ({
            practice,
            name: name(practice.code),
            next: next.get(practice.code),
            open: opened.get(practice.code) ?? 0,
            alarm: alarms.has(practice.code),
          }))}
        />
      )}
      {shown.length > 0 && layout === 'list' && phone && (
        <ul>
          {shown.map((practice) => (
            <PracticeRow key={practice.code} practice={practice} name={name(practice.code)} next={next.get(practice.code)} alarm={alarms.has(practice.code)} today={today} read={read} />
          ))}
        </ul>
      )}
      {shown.length > 0 && layout === 'grid' && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((practice) => (
            <PracticeCard key={practice.code} practice={practice} name={name(practice.code)} next={next.get(practice.code)} open={opened.get(practice.code) ?? 0} alarm={alarms.has(practice.code)} today={today} read={read} />
          ))}
        </ul>
      )}
      {practices.data && practices.data.length > 0 && shown.length === 0 && !quickBlocked && (
        <p className={cn('text-sm', MUTED)}>{NO_MATCH}</p>
      )}
      {creating && <WorkRegisterNew onClose={() => setCreating(false)} />}
    </section>
  );
}

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { workService } from '../../../../services/workService';
import type { WorkEntry, WorkScope } from '../../../../types/work';
import { addDaysToIsoDate, formatDateForDisplay, todayInRome } from '../../../../utils/dateUtils';
import { cn } from '../../../../lib/utils';
import { PracticeLink } from '../PracticeLink';
import { useWorkRead } from '../WorkRegisterRead';
import { MUTED, ReadError, ReadSkeleton, WorkInput } from '../WorkRegisterParts';
import { memberLabel } from '../useWorkMembers';
import { BADGE, BADGE_TONE } from '../workStyles';
import { useMorePages } from '../addebiti/useMorePages';
import { billingLabel, duration, entryKindLabel, euro } from '../tempo/tempoFormat';

const MAX_DAYS = 62;
const dayMs = 86_400_000;
const span = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs) + 1;
/** The Monday of the week of `day` (ISO days, Rome's calendar). */
function mondayOf(day: string): string {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDaysToIsoDate(day, -weekday);
}
const WEEKDAY = new Intl.DateTimeFormat('it-IT', { weekday: 'short', timeZone: 'UTC' });

/**
 * «Contabilità › Voci» (T169): the hours by day (`GET /views/hours`, at most 62 days, the empty days included), the week
 * by default, and under them the entries of the period (`GET /entries`). A day pressed narrows the list to that day and
 * pressed again gives the period back: the chart leads to the entries it counts. It was the page «Ore».
 */
export function WorkVociPanel({ scope }: { scope: WorkScope }) {
  const [from, setFrom] = useState(() => mondayOf(todayInRome()));
  const [to, setTo] = useState(() => addDaysToIsoDate(mondayOf(todayInRome()), 6));
  const [day, setDay] = useState<string | null>(null);
  const valid = Boolean(from) && Boolean(to) && from <= to && span(from, to) <= MAX_DAYS;
  const problem = !from || !to ? null : from > to ? 'La prima data non può seguire la seconda.' : span(from, to) > MAX_DAYS ? `Un intervallo è al più di ${MAX_DAYS} giorni.` : null;
  const hours = useWorkRead(() => (valid ? workService.hoursView({ from, to, scope }) : Promise.resolve(null)), valid ? `hours|${from}|${to}|${scope}` : 'hours|none');
  const listFrom = day ?? from;
  const listTo = day ?? to;
  const entries = useWorkRead(
    () => (valid ? workService.entries({ from: listFrom, to: listTo, scope }) : Promise.resolve(null)),
    valid ? `entries-all|${listFrom}|${listTo}|${scope}` : 'entries-all|none',
  );
  const more = useMorePages(
    entries.data,
    (page) => ({ rows: page.entries, next: page.nextCursor }),
    async (cursor) => { const page = await workService.entries({ from: listFrom, to: listTo, scope, cursor }); return { rows: page.entries, next: page.nextCursor }; },
  );
  const shift = (direction: number) => {
    if (!valid) return;
    const length = span(from, to);
    setFrom(addDaysToIsoDate(from, direction * length));
    setTo(addDaysToIsoDate(to, direction * length));
    setDay(null);
  };
  const data = hours.data;
  const peak = Math.max(1, ...(data?.days.map((d) => d.minutes) ?? [0]));

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <Button size="lg" variant="secondary" aria-label="Periodo precedente" icon={<ChevronLeft size={16} aria-hidden />} disabled={!valid} onClick={() => shift(-1)}>Prima</Button>
        <div className="w-full sm:w-44"><WorkInput type="date" label="Dal" value={from} onChange={(e) => { setFrom(e.target.value); setDay(null); }} /></div>
        <div className="w-full sm:w-44"><WorkInput type="date" label="Al" value={to} onChange={(e) => { setTo(e.target.value); setDay(null); }} /></div>
        <Button size="lg" variant="secondary" aria-label="Periodo successivo" disabled={!valid} onClick={() => shift(1)}>Dopo<ChevronRight size={16} aria-hidden /></Button>
      </div>
      {problem && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">{problem}</p>}
      {valid && hours.loading && <ReadSkeleton rows={7} />}
      {valid && hours.failed && <ReadError what="le ore" onRetry={hours.retry} />}
      {valid && data && (
        <section aria-labelledby="contabilita-ore" className="grid gap-1">
          <h3 id="contabilita-ore" className="text-sm">
            <span className={MUTED}>Ore del periodo: </span>
            <strong className="tabular-nums">{duration(data.totalMinutes)}</strong>
          </h3>
          <ul aria-label="Ore per giorno" className="grid gap-1">
            {data.days.map((d) => {
              const chosen = day === d.date;
              return (
                <li key={d.date}>
                  {/* bare-button: the whole row of the day is the choice, its bar drawn across it */}
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => setDay(chosen ? null : d.date)}
                    className={cn(
                      'grid min-h-11 w-full grid-cols-[7.5rem_1fr_5.5rem] items-center gap-3 border-b border-slate-200 px-1 text-left text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900',
                      chosen && 'bg-slate-100 font-medium dark:bg-slate-800',
                    )}
                  >
                    <span className="tabular-nums">
                      <span className="mr-1 capitalize">{WEEKDAY.format(new Date(`${d.date}T00:00:00Z`))}</span>
                      {formatDateForDisplay(d.date)}
                    </span>
                    <span aria-hidden className="h-3 rounded-sm bg-ink-100 dark:bg-ink-800">
                      <span className="block h-full rounded-sm bg-ink-700 dark:bg-ink-300" style={{ width: `${(d.minutes / peak) * 100}%` }} />
                    </span>
                    <span className={cn('text-right tabular-nums', d.minutes === 0 && MUTED)}>{d.minutes === 0 ? 'Nessuna' : duration(d.minutes)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {valid && (
        <section aria-labelledby="contabilita-voci" className="grid gap-1 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="contabilita-voci" className="text-base font-semibold text-ink-900 dark:text-ink-50">
              {day ? `Voci del ${formatDateForDisplay(day)}` : 'Voci del periodo'}
            </h3>
            {day && <Button size="lg" variant="quiet" onClick={() => setDay(null)}>Tutto il periodo</Button>}
          </div>
          {entries.failed && <ReadError what="le voci" onRetry={entries.retry} />}
          {!entries.data && !entries.failed && <ReadSkeleton rows={3} />}
          {entries.data && more.rows.length === 0 && <p className={cn('text-sm', MUTED)}>Nessuna voce in questi giorni.</p>}
          {more.rows.length > 0 && <ul aria-label="Voci">{more.rows.map((entry) => <EntryLine key={entry.id} entry={entry} />)}</ul>}
          {more.next && <div><Button size="lg" variant="secondary" loading={more.loading} onClick={() => void more.loadMore()}>{more.failed ? 'Riprova a caricare altre voci' : 'Mostra altre voci'}</Button></div>}
        </section>
      )}
    </>
  );
}

/** An entry as the window lists it, read only: it is changed on its practice's tab «Contabilità». */
function EntryLine({ entry }: { entry: WorkEntry }) {
  const isTime = entry.kind === 'time';
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 py-1.5 text-sm dark:border-slate-800">
      <span className={cn('tabular-nums', MUTED)}>{formatDateForDisplay(entry.date)}</span>
      <span className="min-w-0 flex-1 basis-48 break-words font-medium text-ink-900 dark:text-ink-50">{entry.description}</span>
      <PracticeLink code={entry.practice.code} className="inline-flex min-h-11 items-center" />
      <span className={MUTED}>{entryKindLabel(entry)}</span>
      <span className="tabular-nums">{isTime ? duration(entry.minutes ?? 0) : euro(entry.amountCents ?? 0)}</span>
      {isTime && <span className={cn('tabular-nums', entry.valueCents === null && BADGE_TONE.warn)}>{entry.valueCents === null ? 'Senza tariffa' : euro(entry.valueCents)}</span>}
      {memberLabel(entry.member) && <span className={MUTED}>{memberLabel(entry.member)}</span>}
      <span className={BADGE}>{billingLabel(entry)}</span>
    </li>
  );
}

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { Select } from '../../../ui/Select';
import { workService } from '../../../../services/workService';
import type { WorkScope } from '../../../../types/work';
import { addDaysToIsoDate, formatDateForDisplay, todayInRome } from '../../../../utils/dateUtils';
import { cn } from '../../../../lib/utils';
import { WorkHeading } from '../WorkHeading';
import { useWorkRead } from '../WorkRegisterRead';
import { MUTED, ReadError, ReadSkeleton, WorkInput } from '../WorkRegisterParts';
import { duration } from './tempoFormat';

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
 * `/work/ore`: the hours by day (`GET /views/hours`, at most 62 days, the empty days included), the week by default,
 * for the whole firm or only mine. The bar of a day is drawn beside its figure, never alone.
 */
export function WorkOreView() {
  const [from, setFrom] = useState(() => mondayOf(todayInRome()));
  const [to, setTo] = useState(() => addDaysToIsoDate(mondayOf(todayInRome()), 6));
  const [scope, setScope] = useState<WorkScope>('firm');
  const valid = Boolean(from) && Boolean(to) && from <= to && span(from, to) <= MAX_DAYS;
  const problem = !from || !to ? null : from > to ? 'La prima data non può seguire la seconda.' : span(from, to) > MAX_DAYS ? `Un intervallo è al più di ${MAX_DAYS} giorni.` : null;
  const read = useWorkRead(() => (valid ? workService.hoursView({ from, to, scope }) : Promise.resolve(null)), valid ? `hours|${from}|${to}|${scope}` : 'hours|none');
  const shift = (days: number) => {
    if (!valid) return;
    const length = span(from, to);
    setFrom(addDaysToIsoDate(from, days * length));
    setTo(addDaysToIsoDate(to, days * length));
  };
  const data = read.data;
  const peak = Math.max(1, ...(data?.days.map((d) => d.minutes) ?? [0]));

  return (
    <section aria-labelledby="work-view-heading" className="grid gap-4">
      <WorkHeading title="Ore" same />
      <div className="flex flex-wrap items-end gap-3">
        <Button size="lg" variant="secondary" aria-label="Periodo precedente" icon={<ChevronLeft size={16} aria-hidden />} disabled={!valid} onClick={() => shift(-1)}>Prima</Button>
        <div className="w-full sm:w-44"><WorkInput type="date" label="Dal" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="w-full sm:w-44"><WorkInput type="date" label="Al" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <Button size="lg" variant="secondary" aria-label="Periodo successivo" disabled={!valid} onClick={() => shift(1)}>Dopo<ChevronRight size={16} aria-hidden /></Button>
        <div className="w-full sm:w-48"><Select size="lg" label="Di chi" value={scope} onChange={(e) => setScope(e.target.value as WorkScope)}>
          <option value="firm">Tutto lo studio</option>
          <option value="mine">Solo le mie</option>
        </Select></div>
      </div>
      {problem && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">{problem}</p>}
      {valid && read.loading && <ReadSkeleton rows={7} />}
      {valid && read.failed && <ReadError what="le ore" onRetry={read.retry} />}
      {valid && data && (
        <>
          <p className="text-sm">
            <span className={MUTED}>Totale del periodo: </span>
            <strong className="tabular-nums">{duration(data.totalMinutes)}</strong>
          </p>
          <ul aria-label="Ore per giorno" className="grid gap-1">
            {data.days.map((day) => (
              <li key={day.date} className="grid min-h-11 grid-cols-[7.5rem_1fr_5.5rem] items-center gap-3 border-b border-slate-200 text-sm dark:border-slate-800">
                <span className="tabular-nums">
                  <span className="mr-1 capitalize">{WEEKDAY.format(new Date(`${day.date}T00:00:00Z`))}</span>
                  {formatDateForDisplay(day.date)}
                </span>
                <span aria-hidden className="h-3 rounded-sm bg-ink-100 dark:bg-ink-800">
                  <span className="block h-full rounded-sm bg-ink-700 dark:bg-ink-300" style={{ width: `${(day.minutes / peak) * 100}%` }} />
                </span>
                <span className={cn('text-right tabular-nums', day.minutes === 0 && MUTED)}>{day.minutes === 0 ? 'Nessuna' : duration(day.minutes)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

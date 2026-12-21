import { useEffect, useMemo } from 'react';
import { taskFromApi } from '../../../../services/taskService';
import { TaskList } from '../../planner/TaskList';
import { TaskSheetScope } from '../../planner/TaskSheetScope';
import { longDay } from '../../planner/taskDates';
import type { Optimistic } from '../../planner/taskActions';
import type { WorkMonthView } from '../../../../types/work';
import { useHiddenRows } from './useHiddenRows';

const NOOP: Optimistic = { hide: () => undefined, show: () => undefined, landed: () => undefined };

/**
 * The month's open tasks, under its calendar, one list per day (the events are the calendar's own): the tick and the sheet
 * are the planner's. The tasks are the ones `GET /work/views/month` carries in each day (planned there, else due there); a
 * day with no task is not listed. The grid's own day counts (`WorkAgendaMonth`) do not count them.
 */
export function ImpegnoMonthTasks({ view }: { view: WorkMonthView }) {
  const { hidden, wrap, reset } = useHiddenRows();
  // A month read again brings the rows back that a write had hidden.
  useEffect(() => reset(), [view, reset]);
  const days = useMemo(
    () => view.days.map((day) => ({ date: day.date, tasks: day.tasks.map(taskFromApi) })).filter((day) => day.tasks.length > 0),
    [view],
  );
  const optimistic = wrap(NOOP);
  const shown = days.map((day) => ({ ...day, tasks: day.tasks.filter((task) => !hidden.has(task.id)) })).filter((day) => day.tasks.length > 0);
  const all = shown.flatMap((day) => day.tasks);
  if (all.length === 0) return null;
  return (
    <section aria-labelledby="work-month-tasks" className="grid gap-2">
      <h4 id="work-month-tasks" className="text-base font-semibold text-ink-900 dark:text-ink-50">Compiti del mese</h4>
      <TaskSheetScope tasks={all} today={view.today} optimistic={optimistic} className="grid gap-4">
        {shown.map((day) => (
          <div key={day.date} className="grid gap-1">
            <h5 className="text-sm font-medium text-slate-700 dark:text-slate-300">{longDay(day.date, view.today)}</h5>
            <TaskList label={`Compiti del ${longDay(day.date, view.today)}`} tasks={day.tasks} today={view.today} optimistic={optimistic} subtasksOpen withSubtasks dayShown={day.date} />
          </div>
        ))}
      </TaskSheetScope>
    </section>
  );
}

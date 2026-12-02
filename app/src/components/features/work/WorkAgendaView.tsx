import { useState } from 'react';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import type { WorkMonthView, WorkWeekView } from '../../../types/work';
import { workService } from '../../../services/workService';
import { WorkAgendaChooser } from './WorkAgendaChooser';
import { asOf, useWorkLoad } from './WorkAgendaRead';
import { WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { WorkAgendaMonth } from './WorkAgendaMonth';
import { WorkAgendaWeek } from './WorkAgendaWeek';
import { WorkHeading } from './WorkHeading';

type Mode = 'week' | 'month';
type Answer = { mode: 'week'; view: WorkWeekView } | { mode: 'month'; view: WorkMonthView };
const MODE_KEY = 'lexcraft-work-agenda-mode';

/** The mode the agenda was left on, in this browser: a convenience, so a storage that throws reads as the week. */
function storedMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'month' ? 'month' : 'week';
  } catch {
    return 'week';
  }
}

/** `/work/agenda`: the week (open events from today) or the month, a calendar to open the events of a day from. */
export function WorkAgendaView() {
  const [mode, setMode] = useState<Mode>(storedMode);
  const [month, setMonth] = useState<string | undefined>(undefined);
  const current = useWorkLoad<Answer>(
    () => (mode === 'week'
      ? workService.weekView().then((view): Answer => ({ mode: 'week', view }))
      : workService.monthView({ month }).then((view): Answer => ({ mode: 'month', view }))),
    `${mode}:${month ?? ''}`,
  );
  const answer = current.data;
  const choose = (next: Mode) => {
    setMode(next);
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      // The choice only lasts while the page is open.
    }
  };
  return (
    <div className="grid gap-4">
      <WorkHeading title="Agenda" line={answer ? asOf(answer.view.today) : ' '} />
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedTabs
          size="sm"
          label="Periodo"
          className="w-fit"
          tabs={[{ id: 'week', label: 'Settimana' }, { id: 'month', label: 'Mese' }]}
          value={mode}
          onChange={choose}
        />
        <WorkAgendaChooser />
      </div>
      {current.failed && <WorkReadError onRetry={current.reload} />}
      {current.loading && <WorkLoading />}
      {answer?.mode === 'week' && <WorkAgendaWeek view={answer.view} />}
      {answer?.mode === 'month' && <WorkAgendaMonth view={answer.view} onMonth={setMonth} />}
    </div>
  );
}

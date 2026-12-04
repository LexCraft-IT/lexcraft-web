import { useEffect, useRef, useState } from 'react';
import { workService } from '../../../services/workService';
import type { AlarmCode, WorkAlert, WorkEvent } from '../../../types/work';
import { useWorkLoad } from './WorkAgendaRead';
import { WorkBlock, WorkEventList, WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { WorkAlertRow } from './WorkAlertList';
import { WorkHeading } from './WorkHeading';

const GROUPS: Array<[AlarmCode, string]> = [
  ['overdue', 'Scaduti'],
  ['hearing_without_outcome', 'Udienze senza esito'],
  ['held_without_outcome', 'Udienze tenute senza esito scritto'],
  ['no_date', 'Senza data'],
];

function AlertItems({ label, items, onDone }: { label: string; items: WorkAlert[]; onDone: (id: string, message: string, ok: boolean) => void }) {
  return <ul aria-label={label}>{items.map((alert) => <WorkAlertRow key={alert.id} alert={alert} onDone={(message, ok) => onDone(alert.id, message, ok)} />)}</ul>;
}

/**
 * `/work/allarmi`: the alarms (`GET /views/alarms`: what is overdue, a hearing without outcome, no date) and the alerts
 * (`GET /alerts`). The alerts this page has never shown (new since the last visit, or all of them on the first one: the server counts «missed» as «never shown», not «raised while the app was shut») come first and, once shown, are marked seen. An alert may be
 * snoozed to the times the server allows.
 */
export function WorkAlarmsView() {
  const alarms = useWorkLoad(() => workService.alarmsView(), 'alarms');
  const alerts = useWorkLoad(() => workService.alerts(), 'alerts');
  const [missed, setMissed] = useState<WorkAlert[]>([]);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const asked = useRef(false);
  // Read once, when the view opens: they are marked seen as soon as they are on screen, and then are no longer «missed».
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void workService.missedAlerts().then(
      (answer) => {
        if (answer.alerts.length === 0) return;
        setMissed(answer.alerts);
        // Silent on failure: the server still lists them as missed, so the next visit shows and marks them again.
        void workService.markMissedSeen(answer.alerts.map((alert) => alert.id)).catch(() => undefined);
      },
      () => undefined,
    );
  }, []);
  const grouped = (code: AlarmCode): WorkEvent[] => alarms.data?.events.filter((event) => event.alarm?.code === code) ?? [];
  const kept = new Set(missed.map((alert) => alert.id));
  const rest = alerts.data?.alerts.filter((alert) => !kept.has(alert.id)) ?? [];
  const done = (id: string, text: string, ok: boolean) => {
    setNotice({ text, ok });
    // A snoozed alert is no longer «missed»: it leaves that block at once and shows among the alerts once they are read again.
    if (ok) setMissed((list) => list.filter((alert) => alert.id !== id));
    alerts.reload();
  };
  const failed = alarms.failed || alerts.failed;
  return (
    <div className="grid gap-4">
      <WorkHeading title="Allarmi" same />
      {/* The outcome of a snooze, said in the server's words. */}
      <p role={notice && !notice.ok ? 'alert' : 'status'} className="min-h-0 text-sm text-slate-800 dark:text-slate-200">{notice?.text}</p>
      {failed && <WorkReadError onRetry={() => { alarms.reload(); alerts.reload(); }} />}
      {(alarms.loading || alerts.loading) && !failed && <WorkLoading />}
      {missed.length > 0 && (
        <WorkBlock id="work-alerts-missed" heading="Avvisi non ancora visti" count={missed.length}>
          <AlertItems label="Avvisi non ancora visti" items={missed} onDone={done} />
        </WorkBlock>
      )}
      {alarms.data && (
        alarms.data.events.length === 0
          ? <p role="status" className="text-sm text-slate-700 dark:text-slate-300">Nessun allarme: tutto in regola.</p>
          : GROUPS.map(([code, heading]) => grouped(code).length > 0 && (
            <WorkBlock key={code} id={`work-alarms-${code}`} heading={heading} count={grouped(code).length}>
              <WorkEventList label={heading} events={grouped(code)} today={alarms.data!.today} />
            </WorkBlock>
          ))
      )}
      {alerts.data && (
        <WorkBlock id="work-alerts" heading="Avvisi" count={rest.length}>
          {rest.length > 0
            ? <AlertItems label="Avvisi" items={rest} onDone={done} />
            : <p className="py-2 text-sm text-slate-700 dark:text-slate-300">Nessun avviso in corso.</p>}
        </WorkBlock>
      )}
    </div>
  );
}

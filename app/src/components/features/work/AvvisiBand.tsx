import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Expand } from '../../ui/Expand';
import { workService } from '../../../services/workService';
import type { AlertKind, AlarmCode, WorkAlert, WorkEvent } from '../../../types/work';
import { useWorkLoad } from './WorkAgendaRead';
import { WorkBlock, WorkEventList } from './WorkAgendaLoad';
import { WorkAlertRow } from './WorkAlertList';
import { BADGE, BADGE_TONE } from './workStyles';

/** What the short band shows: what is overdue, a hearing with no outcome, a filing with no receipt. The rest is behind «Mostra tutti». */
const SHORT_KINDS: readonly AlertKind[] = ['overdue', 'hearing_without_outcome', 'held_without_outcome', 'receipt_missing'];
const SHORT_MAX = 3;
/** Most urgent first: overdue, then the hearings, then the receipts; inside a kind the oldest date first. */
const kindRank = (kind: AlertKind) => SHORT_KINDS.indexOf(kind);

const ALARM_GROUPS: Array<[AlarmCode, string]> = [
  ['overdue', 'Scaduti'],
  ['hearing_without_outcome', 'Udienze senza esito'],
  ['held_without_outcome', 'Udienze tenute senza esito scritto'],
  ['no_date', 'Senza data'],
];

function Items({ items, label, onDone, fresh }: { items: WorkAlert[]; label: string; onDone: (id: string, message: string, ok: boolean) => void; fresh: ReadonlySet<string> }) {
  return (
    <ul aria-label={label}>
      {items.map((alert) => <WorkAlertRow key={alert.id} alert={alert} isNew={fresh.has(alert.id)} onDone={(message, ok) => onDone(alert.id, message, ok)} />)}
    </ul>
  );
}

/**
 * «Avvisi» (it was «Allarmi»), the band at the top of the Agenda: short on purpose — only what is overdue, the hearings with
 * no outcome and the filings with no receipt, at most three rows, the most urgent first — with «Mostra tutti», which opens
 * the whole list under it (every alert, then the events that ring an alarm, grouped), in the page's own flow. «Rimanda» is
 * on every row. Alerts this page has never shown come marked «Nuovo» and are marked seen once on screen (the server counts
 * «missed» as «never shown»). Drawn only where Work is (the caller's gate); nothing at all when there is nothing to say.
 */
export function AvvisiBand() {
  const alerts = useWorkLoad(() => workService.alerts(), 'avvisi-alerts');
  const alarms = useWorkLoad(() => workService.alarmsView(), 'avvisi-alarms');
  const [params, setParams] = useSearchParams();
  const open = params.get('avvisi') === 'tutti';
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const asked = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  // Read once, when the band first draws: these alerts are marked seen as soon as they are on screen.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void workService.missedAlerts().then(
      (answer) => {
        if (answer.alerts.length === 0) return;
        setFresh(new Set(answer.alerts.map((alert) => alert.id)));
        // Silent on failure: the server still lists them as missed, so the next visit shows and marks them again.
        void workService.markMissedSeen(answer.alerts.map((alert) => alert.id)).catch(() => undefined);
      },
      () => undefined,
    );
  }, []);
  const all = useMemo(() => alerts.data?.alerts ?? [], [alerts.data]);
  const short = useMemo(
    () => all
      .filter((alert) => SHORT_KINDS.includes(alert.kind))
      .sort((a, b) => kindRank(a.kind) - kindRank(b.kind) || (a.effectiveDate ?? '').localeCompare(b.effectiveDate ?? '')),
    [all],
  );
  const shown = short.slice(0, SHORT_MAX);
  const shownIds = new Set(shown.map((alert) => alert.id));
  const rest = all.filter((alert) => !shownIds.has(alert.id));
  const grouped = (code: AlarmCode): WorkEvent[] => alarms.data?.events.filter((event) => event.alarm?.code === code) ?? [];
  const alarmEvents = alarms.data?.events.length ?? 0;
  const done = (_id: string, text: string, ok: boolean) => {
    setNotice({ text, ok });
    alerts.reload();
  };
  const toggle = () => {
    const next = new URLSearchParams(params);
    if (open) next.delete('avvisi'); else next.set('avvisi', 'tutti');
    setParams(next, { replace: true });
  };
  // Nothing read yet, a read that failed (the Agenda's own views say so), or nothing to say: no band.
  if (!alerts.data) return null;
  if (all.length === 0 && alarmEvents === 0) return null;
  const hidden = rest.length;
  return (
    <Card data-agenda="avvisi" className="grid gap-2 p-4">
      <section aria-labelledby="agenda-avvisi-title" className="grid gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 id="agenda-avvisi-title" className="text-sm font-semibold text-ink-900 dark:text-ink-50">
            Avvisi
            {short.length > 0 && (
              <span className={cn(BADGE, BADGE_TONE.alarm, 'ml-2')}>
                <span className="sr-only">, </span>{short.length} da guardare
              </span>
            )}
          </h3>
          {(hidden > 0 || alarmEvents > 0) && (
            <Button
              ref={trigger}
              variant="quiet"
              size="lg"
              className="ml-auto gap-1"
              aria-expanded={open}
              aria-controls="agenda-avvisi-all"
              onClick={toggle}
            >
              {open ? 'Mostra meno' : hidden > 0 ? `Mostra tutti (${all.length})` : 'Mostra tutti'}
              <ChevronDown size={16} aria-hidden className={cn('transition-transform duration-(--dur-pop) motion-reduce:transition-none', open && 'rotate-180')} />
            </Button>
          )}
        </div>
        {/* The outcome of a snooze, said in the server's words. */}
        <p role={notice && !notice.ok ? 'alert' : 'status'} className="min-h-0 text-sm text-slate-800 empty:hidden dark:text-slate-200">{notice?.text}</p>
        {shown.length > 0
          ? <Items items={shown} label="Avvisi da guardare subito" onDone={done} fresh={fresh} />
          : <p className="py-1 text-sm text-slate-700 dark:text-slate-300">Niente di scaduto né di urgente.</p>}
      </section>
      <Expand id="agenda-avvisi-all" open={open} onClose={() => { if (open) toggle(); trigger.current?.focus(); }}>
        <div className="grid gap-4 border-t border-slate-200 pt-3 dark:border-slate-800">
          {rest.length > 0 && (
            <WorkBlock id="agenda-avvisi-altri" heading="Altri avvisi" count={rest.length}>
              <Items items={rest} label="Altri avvisi" onDone={done} fresh={fresh} />
            </WorkBlock>
          )}
          {ALARM_GROUPS.map(([code, heading]) => grouped(code).length > 0 && alarms.data && (
            <WorkBlock key={code} id={`agenda-avvisi-${code}`} heading={heading} count={grouped(code).length}>
              <WorkEventList label={heading} events={grouped(code)} today={alarms.data.today} />
            </WorkBlock>
          ))}
        </div>
      </Expand>
    </Card>
  );
}

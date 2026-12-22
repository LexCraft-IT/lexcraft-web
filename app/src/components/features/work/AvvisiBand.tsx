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
import { WorkBlock, WorkEventList, WorkReadError } from './WorkAgendaLoad';
import { WorkAlertRow } from './WorkAlertList';
import { workStore } from './workStore';
import { BADGE, BADGE_TONE } from './workStyles';

/** What the short band shows: what is overdue, a hearing with no outcome, a filing with no receipt. The rest is behind «Mostra tutti». */
const SHORT_KINDS: readonly AlertKind[] = ['overdue', 'hearing_without_outcome', 'held_without_outcome', 'receipt_missing'];
const SHORT_MAX = 3;
/** Most urgent first: overdue, then the hearings, then the receipts; inside a kind the oldest date first. */
const kindRank = (kind: AlertKind) => SHORT_KINDS.indexOf(kind);
/** Every other kind after the short ones. */
const rank = (kind: AlertKind) => (SHORT_KINDS.includes(kind) ? kindRank(kind) : SHORT_KINDS.length);

const ALARM_GROUPS: Array<[AlarmCode, string]> = [
  ['overdue', 'Scaduti'],
  ['hearing_without_outcome', 'Udienze senza esito'],
  ['held_without_outcome', 'Udienze tenute senza esito scritto'],
  ['no_date', 'Senza data'],
];

/** An event once (Luca 4 Dec 2026: rows said twice): the alerts of one event are one row, the most urgent kind first, the others' words beside it. */
interface AlertGroup { alert: WorkAlert; also: string[] }
function byEvent(alerts: readonly WorkAlert[]): AlertGroup[] {
  const groups = new Map<string, AlertGroup>();
  for (const alert of alerts) {
    const group = groups.get(alert.event.code);
    if (!group) groups.set(alert.event.code, { alert, also: [] });
    else if (alert.text !== group.alert.text && !group.also.includes(alert.text)) group.also.push(alert.text);
  }
  return [...groups.values()];
}

function Items({ items, label, onDone, fresh }: { items: AlertGroup[]; label: string; onDone: (id: string, message: string, ok: boolean) => void; fresh: ReadonlySet<string> }) {
  return (
    <ul aria-label={label}>
      {items.map(({ alert, also }) => <WorkAlertRow key={alert.id} alert={alert} also={also} isNew={fresh.has(alert.id)} onDone={(message, ok) => onDone(alert.id, message, ok)} />)}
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
/** Opening the list never scrolls the page (Luca 4 Dec 2026: «la pagina si sposta da sola»): `Expand`'s own `scrollIntoView` took
 *  the page 436 px down, the button out of sight. The list grows under the band and pushes the rest down. */
const KEEP_PLACE = () => undefined;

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
  // The alerts sorted by urgency (the short kinds first, the oldest date first), then grouped by event: one row each.
  const groups = useMemo(
    () => byEvent([...all].sort((a, b) => rank(a.kind) - rank(b.kind) || (a.effectiveDate ?? '').localeCompare(b.effectiveDate ?? ''))),
    [all],
  );
  const short = useMemo(() => groups.filter(({ alert }) => SHORT_KINDS.includes(alert.kind)), [groups]);
  const shown = short.slice(0, SHORT_MAX);
  const shownCodes = shown.map(({ alert }) => alert.event.code).join('|');
  // The Agenda's own lists leave out what the band shows on top.
  useEffect(() => {
    workStore.setState({ avvisiShown: shownCodes ? shownCodes.split('|') : [] });
    return () => workStore.setState({ avvisiShown: [] });
  }, [shownCodes]);
  const shownIds = new Set(shown.map(({ alert }) => alert.event.code));
  const rest = groups.filter(({ alert }) => !shownIds.has(alert.event.code));
  const listed = new Set(groups.map(({ alert }) => alert.event.code));
  // An event that is already a row above (an alert) is not drawn again among the alarms.
  const grouped = (code: AlarmCode): WorkEvent[] => alarms.data?.events.filter((event) => event.alarm?.code === code && !listed.has(event.code)) ?? [];
  const alarmEvents = alarms.data?.events.filter((event) => !listed.has(event.code)).length ?? 0;
  const done = (_id: string, text: string, ok: boolean) => {
    setNotice({ text, ok });
    alerts.reload();
  };
  const toggle = () => {
    const next = new URLSearchParams(params);
    if (open) next.delete('avvisi'); else next.set('avvisi', 'tutti');
    setParams(next, { replace: true });
  };
  // A read that failed keeps the band with its error: a band that vanishes reads as «nothing to say».
  const failed = alerts.failed || alarms.failed;
  const retry = () => {
    alerts.reload();
    alarms.reload();
  };
  // Nothing read yet (on its way), or nothing to say after a clean read: no band.
  if (!alerts.data && !failed) return null;
  if (!failed && all.length === 0 && alarmEvents === 0) return null;
  const hidden = rest.length;
  if (!alerts.data) {
    return (
      <Card data-agenda="avvisi" className="grid gap-2 p-4">
        <section aria-labelledby="agenda-avvisi-title" className="grid gap-2">
          <h3 id="agenda-avvisi-title" className="text-sm font-semibold text-ink-900 dark:text-ink-50">Avvisi prioritari</h3>
          <WorkReadError onRetry={retry} />
        </section>
      </Card>
    );
  }
  return (
    <Card data-agenda="avvisi" className="grid gap-2 p-4">
      <section aria-labelledby="agenda-avvisi-title" className="grid gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 id="agenda-avvisi-title" className="text-sm font-semibold text-ink-900 dark:text-ink-50">
            Avvisi prioritari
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
              {open ? 'Mostra meno' : hidden > 0 ? `Mostra tutti (${groups.length})` : 'Mostra tutti'}
              <ChevronDown size={16} aria-hidden className={cn('transition-transform duration-(--dur-pop) motion-reduce:transition-none', open && 'rotate-180')} />
            </Button>
          )}
        </div>
        {/* The outcome of a snooze, said in the server's words. */}
        {failed && <WorkReadError onRetry={retry} />}
        <p role={notice && !notice.ok ? 'alert' : 'status'} className="min-h-0 text-sm text-slate-800 empty:hidden dark:text-slate-200">{notice?.text}</p>
        {shown.length > 0
          ? <Items items={shown} label="Avvisi da guardare subito" onDone={done} fresh={fresh} />
          : !failed && <p className="py-1 text-sm text-slate-700 dark:text-slate-300">Niente di scaduto né di urgente.</p>}
      </section>
      <Expand id="agenda-avvisi-all" open={open} reveal={KEEP_PLACE} onClose={() => { if (open) toggle(); trigger.current?.focus(); }}>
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

import { useState, type FormEvent } from 'react';
import { cn } from '../../../lib/utils';
import { Select } from '../../ui/Select';
import { FIELD_LABEL } from '../../ui/controlStyles';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { ruleGroups, ruleLabel } from './ruleGroups';
import type { CreateEventInput, EventType, WorkEvent, WorkProceeding, WorkRule } from '../../../types/work';
import { BADGE, BADGE_TONE } from './workStyles';
import { FormButtons, MUTED, ReadError, SECTION, WriteError, WorkInput } from './WorkRegisterParts';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { EVENT_TYPE_LABEL } from './workLabels';

/**
 * «Nuovo evento» on a proceeding: title and kind first, then the date, either written by hand or computed from another
 * event of the practice by a rule of the catalogue, or none yet («Senza data», T199: the event is made and stays among the alerts
 * until it has a day). Choosing the two, the date the rule would give is read from the
 * server (`/rules/:code/preview`, on the proceeding's court and summer suspension) and shown before saving, with the
 * Saturday note and «Regola non convalidata» when the rule is not validated. Nothing is saved until «Salva».
 */
export function WorkEventNew({ proceeding, practiceEvents, onClose, onCreated, initialTitle = '' }: {
  /** What was typed before: the quick add's words, carried into the window. */
  initialTitle?: string;
  proceeding: WorkProceeding;
  practiceEvents: WorkEvent[];
  onClose: () => void;
  onCreated: (event: WorkEvent) => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [type, setType] = useState<EventType>('hearing');
  const [how, setHow] = useState<'hand' | 'rule' | 'none'>('hand');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [origin, setOrigin] = useState('');
  const [rule, setRule] = useState('');
  const { busy, error, run } = useWorkWrite();
  const rules = useWorkRead(() => workService.listRules(), 'rules');
  // A term starts from an event with a date written by hand, in the same practice.
  const origins = practiceEvents.filter((event) => event.origin === null && event.date !== null);
  const chosen: WorkRule | undefined = rules.data?.find((r) => r.code === rule);
  const start = origins.find((o) => o.code === origin);
  const ready = how === 'rule' && start !== undefined && rule !== '';
  const preview = useWorkRead(
    async () =>
      ready
        ? workService.previewRule(rule, {
            // The preview counts from the starting event's day, with the time its notice was received and its channel
            // (what the server computes from, `computation.ts`), not from its code.
            origin: start.date as string,
            ...(start.receivedAtTime ? { time: start.receivedAtTime } : {}),
            ...(start.channel === 'pec' ? { pec: true } : {}),
            suspension: proceeding.summerSuspension ?? 'not_stated',
            ...(proceeding.court ? { court: proceeding.court } : {}),
          })
        : null,
    ready ? `${rule}|${origin}` : 'none',
  );

  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const missing = !title.trim() ? 'Il titolo è obbligatorio.'
      : how === 'hand' && !date ? 'Scrivi il giorno.'
      : how === 'rule' && (!origin || !rule) ? 'Scegli l’evento di partenza e la regola.'
      : how === 'rule' && ready && preview.data?.ok === false ? preview.data.refused
      : null;
    setProblem(missing);
    if (missing) return;
    const base = { proceeding: proceeding.code, title: title.trim(), type };
    // No date, no origin and no time (the server refuses an hour with no day).
    const input: CreateEventInput = how === 'hand' ? { ...base, date, ...(time ? { time } : {}) } : how === 'rule' ? { ...base, origin, rule } : base;
    const created = await run(() => workService.createEvent(input), 'Non riesco a creare l’evento. Riprova.');
    if (created) onCreated(created);
  };
  const answer = preview.data;
  return (
    <form onSubmit={submit} className={cn('grid gap-3', SECTION)} aria-label={`Nuovo evento in ${proceeding.code}`} noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <WorkInput label="Titolo" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <Select size="lg" label="Tipo" value={type} onChange={(e) => setType(e.target.value as EventType)}>
          {Object.entries(EVENT_TYPE_LABEL).map(([key, words]) => <option key={key} value={key}>{words}</option>)}
        </Select>
      </div>
      <fieldset className="grid gap-2">
        <legend className={FIELD_LABEL}>Data</legend>
        <div className="flex flex-wrap gap-x-4">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name={`how-${proceeding.code}`} checked={how === 'hand'} onChange={() => setHow('hand')} /> Scritta a mano
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name={`how-${proceeding.code}`} checked={how === 'rule'} onChange={() => setHow('rule')} /> Calcolata da un altro evento
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name={`how-${proceeding.code}`} checked={how === 'none'} onChange={() => setHow('none')} /> Senza data
          </label>
        </div>
        {how === 'rule' && rules.failed && <ReadError what="le regole" onRetry={rules.retry} />}
        {how === 'none' && <p className={MUTED}>L’evento si crea senza giorno e resta tra gli avvisi («Senza data») finché non gliene dai uno.</p>}
        {how === 'hand' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <WorkInput type="date" label="Giorno" required value={date} onChange={(e) => setDate(e.target.value)} />
            <WorkInput type="time" label="Ora" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        )}
        {how === 'rule' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Select size="lg" label="Evento di partenza" required value={origin} onChange={(e) => setOrigin(e.target.value)} helperText={origins.length === 0 ? 'Serve un evento della pratica con la data scritta a mano.' : undefined}>
              <option value="">—</option>
              {origins.map((o) => <option key={o.code} value={o.code}>{o.code} · {o.title}</option>)}
            </Select>
            <Select size="lg" label="Regola" required value={rule} onChange={(e) => setRule(e.target.value)}>
              <option value="">—</option>
              {ruleGroups(rules.data ?? [], start?.type ?? null).map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.rules.map((r) => <option key={r.code} value={r.code}>{ruleLabel(r, rules.data ?? [])}</option>)}
                </optgroup>
              ))}
            </Select>
          </div>
        )}
        <div aria-live="polite" className="grid gap-1 text-sm">
          {ready && answer?.ok === true && (
            <>
              <p>La regola darebbe il <strong>{formatDateForDisplay(answer.day)}</strong>.</p>
              {answer.marks.filter((m) => m.code !== 'rule-unvalidated').map((m) => <p key={m.code} className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>{m.text}</p>)}
            </>
          )}
          {ready && answer?.ok === false && <p className="font-medium text-red-600 dark:text-red-400">{answer.refused}</p>}
          {ready && (chosen?.validated === false || answer?.ok === true && answer.marks.some((m) => m.code === 'rule-unvalidated')) && (
            <p className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>Regola non convalidata: la data è indicativa.</p>
          )}
          {ready && preview.failed && <p className={MUTED}>Non riesco a calcolare la data ora.</p>}
        </div>
      </fieldset>
      {problem && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{problem}</p>}
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onClose} />
    </form>
  );
}

import { useMemo } from 'react';
import { cn } from '../../../lib/utils';
import { Listbox, type ListboxOption } from '../../ui/Listbox';
import { Select } from '../../ui/Select';
import { FIELD_LABEL } from '../../ui/controlStyles';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import type { WorkProceeding, WorkRule } from '../../../types/work';
import { BADGE, BADGE_TONE } from './workStyles';
import { MUTED, WorkInput } from './WorkRegisterParts';
import { usePracticeNames } from './usePracticeNames';
import { useWorkRead } from './WorkRegisterRead';
import type { EventDateDraft, useImpegnoPlace } from './impegnoPlace';

/** What a proceeding is called where there is no code to say it: its type and court, its docket number. */
function proceedingName(proceeding: WorkProceeding, index: number): string {
  const parts = [proceeding.type, proceeding.court, proceeding.docketNumber].filter((part): part is string => Boolean(part?.trim()));
  return parts.length > 0 ? parts.join(' · ') : `Procedimento ${index + 1}`;
}

/** The fields a hearing, a term or a check adds under the title: the practice, the proceeding, the date or the rule with its preview. */
export function ImpegnoEventFields({
  place,
  practice,
  onPractice,
  practiceLocked,
  proceedingValue,
  onProceeding,
  value,
  onChange,
  invalid,
}: {
  place: ReturnType<typeof useImpegnoPlace>;
  practice: string;
  onPractice: (code: string) => void;
  practiceLocked: boolean;
  proceedingValue: string;
  onProceeding: (code: string) => void;
  value: EventDateDraft;
  onChange: (next: EventDateDraft) => void;
  /** The fields Enter found missing, so they are marked. */
  invalid: ReadonlySet<'practice' | 'proceeding' | 'date'>;
}) {
  const names = usePracticeNames();
  const rules = useWorkRead(() => workService.listRules(), 'rules');
  const practiceOptions = useMemo<ListboxOption[]>(
    () => [{ value: '', label: 'Scegli la pratica' }, ...place.practices.map((p) => ({ value: p.code, label: names.name(p.code) }))],
    [place.practices, names],
  );
  const procOptions: ListboxOption[] = [{ value: '', label: 'Scegli il procedimento' }, ...place.list.map((p, index) => ({ value: p.code, label: proceedingName(p, index) }))];
  const origins = place.events.filter((event) => event.origin === null && event.date !== null);
  const chosenRule: WorkRule | undefined = rules.data?.find((r) => r.code === value.rule);
  const start = origins.find((o) => o.code === value.origin);
  const proceeding = place.chosen;
  const ready = value.how === 'rule' && start !== undefined && value.rule !== '' && proceeding !== undefined;
  const preview = useWorkRead(
    async () =>
      ready && proceeding
        ? workService.previewRule(value.rule, {
            origin: start.date as string,
            ...(start.receivedAtTime ? { time: start.receivedAtTime } : {}),
            ...(start.channel === 'pec' ? { pec: true } : {}),
            suspension: proceeding.summerSuspension ?? 'not_stated',
            ...(proceeding.court ? { court: proceeding.court } : {}),
          })
        : null,
    ready ? `${value.rule}|${value.origin}` : 'none',
  );
  const answer = preview.data;
  const set = (patch: Partial<EventDateDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div data-field="practice">
          <Listbox label="Pratica" value={practice} onChange={onPractice} options={practiceOptions} disabled={practiceLocked} invalid={invalid.has('practice')} />
        </div>
        <div data-field="proceeding">
          <Listbox label="Procedimento" value={place.chosen?.code ?? proceedingValue} onChange={onProceeding} options={procOptions} disabled={!practice || place.list.length === 0} invalid={invalid.has('proceeding')} />
        </div>
      </div>
      {place.noProceeding && <p className={cn('text-sm', MUTED)}>Questa pratica non ha ancora procedimenti: aggiungine uno dalla sua pagina.</p>}
      <fieldset className="grid gap-2">
        <legend className={FIELD_LABEL}>Data</legend>
        <div className="flex flex-wrap gap-x-4">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="impegno-how" checked={value.how === 'hand'} onChange={() => set({ how: 'hand' })} /> Scritta a mano
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="impegno-how" checked={value.how === 'rule'} onChange={() => set({ how: 'rule' })} /> Calcolata da un altro evento
          </label>
        </div>
        {value.how === 'hand' ? (
          <div className="grid gap-3 sm:grid-cols-2" data-field="date">
            <WorkInput type="date" label="Giorno" value={value.date} aria-invalid={invalid.has('date') || undefined} onChange={(e) => set({ date: e.target.value })} />
            <WorkInput type="time" label="Ora" value={value.time} onChange={(e) => set({ time: e.target.value })} />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2" data-field="date">
            <Select size="lg" label="Evento di partenza" value={value.origin} onChange={(e) => set({ origin: e.target.value })} helperText={origins.length === 0 ? 'Serve un evento della pratica con la data scritta a mano.' : undefined}>
              <option value="">—</option>
              {origins.map((o) => <option key={o.code} value={o.code}>{o.code} · {o.title}</option>)}
            </Select>
            <Select size="lg" label="Regola" value={value.rule} onChange={(e) => set({ rule: e.target.value })}>
              <option value="">—</option>
              {(rules.data ?? []).map((r) => <option key={r.code} value={r.code}>{r.code} · {r.description}{r.validated ? '' : ' (non convalidata)'}</option>)}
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
          {ready && (chosenRule?.validated === false || (answer?.ok === true && answer.marks.some((m) => m.code === 'rule-unvalidated'))) && (
            <p className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>Regola non convalidata: la data è indicativa.</p>
          )}
          {ready && preview.failed && <p className={MUTED}>Non riesco a calcolare la data ora.</p>}
        </div>
      </fieldset>
    </div>
  );
}

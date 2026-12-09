import { useMemo, useState, type FormEvent } from 'react';
import { cn } from '../../../../lib/utils';
import { Listbox, type ListboxOption } from '../../../ui/Listbox';
import { Select } from '../../../ui/Select';
import { Input } from '../../../ui/Input';
import { FIELD_LABEL } from '../../../ui/controlStyles';
import { workService } from '../../../../services/workService';
import { formatDateForDisplay } from '../../../../utils/dateUtils';
import { RECURRENCE_RULES, type RecurrenceRule, type TaskPriority } from '../../../../types/tasks';
import type { CreateImpegnoInput, ImpegnoEventKind, WorkArea, WorkEvent, WorkImpegno, WorkProceeding } from '../../../../types/work';
import { parseLabels } from '../../planner/taskDraft';
import { PRIORITY_LABEL, RECURRENCE_LABEL } from '../../planner/taskDates';
import { usePracticeNames } from '../usePracticeNames';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { FormButtons, MUTED, WriteError, WorkInput } from '../WorkRegisterParts';
import { AREA_LABEL } from '../workLabels';
import { BADGE, BADGE_TONE } from '../workStyles';
import { ImpegnoResponsible } from './ImpegnoResponsible';

/** What a proceeding is called where there is no code to say it: its type and court, its docket number. */
function proceedingName(proceeding: WorkProceeding, index: number): string {
  const parts = [proceeding.type, proceeding.court, proceeding.docketNumber].filter((part): part is string => Boolean(part?.trim()));
  return parts.length > 0 ? parts.join(' · ') : `Procedimento ${index + 1}`;
}

const KIND_HINT: Record<ImpegnoEventKind, string> = {
  hearing: 'L’udienza la fissa il giudice: non si ripete.',
  deadline: 'Un termine si calcola una volta dall’atto che lo fa decorrere: non si ripete.',
  check: 'Una verifica può ripetersi.',
};

/**
 * «Nuovo impegno» for a hearing, a term or a check (`POST /work/impegni`): where it goes first (the kind of activity narrows
 * the practices, then the practice by its name, then the proceeding; where a practice has a single proceeding it is
 * chosen), then the title, the date by hand or computed by a rule from another event of the practice (the date the rule
 * gives is read from the server and shown before saving), who answers for it, the priority and the labels. Only a check
 * offers «Si ripete». The code of a practice or of a proceeding is never said.
 */
export function ImpegnoEventForm({ kind, initialTitle = '', onClose, onCreated }: {
  kind: ImpegnoEventKind;
  initialTitle?: string;
  onClose: () => void;
  onCreated: (impegno: WorkImpegno) => void;
}) {
  const [area, setArea] = useState<WorkArea | ''>('');
  const [practice, setPractice] = useState('');
  const [proceeding, setProceeding] = useState('');
  const [title, setTitle] = useState(initialTitle);
  const [how, setHow] = useState<'hand' | 'rule'>('hand');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [origin, setOrigin] = useState('');
  const [rule, setRule] = useState('');
  const [peremptory, setPeremptory] = useState(false);
  const [responsible, setResponsible] = useState<string | null>(null);
  const [priority, setPriority] = useState<'' | TaskPriority>('');
  const [labels, setLabels] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceRule | ''>('');
  const names = usePracticeNames();
  const { busy, error, run } = useWorkWrite();

  const practices = useWorkRead(() => workService.listPractices({ ...(area ? { area } : {}) }), `impegno-practices:${area}`);
  const proceedings = useWorkRead(() => (practice ? workService.listProceedings({ practice }) : Promise.resolve([] as WorkProceeding[])), `impegno-proceedings:${practice}`);
  const events = useWorkRead(() => (practice ? workService.listEvents({ practice }) : Promise.resolve([] as WorkEvent[])), `impegno-events:${practice}`);
  const rules = useWorkRead(() => workService.listRules(), 'impegno-rules');

  const list = proceedings.data ?? [];
  // The only proceeding of a practice is the one chosen; one chosen for another practice is not this one's.
  const chosen = list.find((p) => p.code === proceeding) ?? (list.length === 1 ? list[0] : undefined);
  const origins = (events.data ?? []).filter((event) => event.origin === null && event.date !== null);
  const start = origins.find((o) => o.code === origin);
  const ready = how === 'rule' && chosen !== undefined && start !== undefined && rule !== '';
  const preview = useWorkRead(
    async () =>
      ready
        ? workService.previewRule(rule, {
            origin: start.date as string,
            ...(start.receivedAtTime ? { time: start.receivedAtTime } : {}),
            ...(start.channel === 'pec' ? { pec: true } : {}),
            suspension: chosen.summerSuspension ?? 'not_stated',
            ...(chosen.court ? { court: chosen.court } : {}),
          })
        : null,
    ready ? `${rule}|${origin}` : 'none',
  );
  const answer = preview.data;

  const practiceOptions = useMemo<ListboxOption[]>(
    () => [{ value: '', label: 'Scegli la pratica' }, ...(practices.data ?? []).map((p) => ({ value: p.code, label: names.name(p.code) }))],
    [practices.data, names],
  );
  const procOptions: ListboxOption[] = [{ value: '', label: 'Scegli il procedimento' }, ...list.map((p, index) => ({ value: p.code, label: proceedingName(p, index) }))];
  const areaOptions: ListboxOption[] = [{ value: '', label: 'Ogni attività' }, ...(Object.entries(AREA_LABEL) as Array<[WorkArea, string]>).map(([value, label]) => ({ value, label }))];

  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const missing = !title.trim() ? 'Il titolo è obbligatorio.'
      : !chosen ? 'Scegli la pratica e il procedimento.'
      : how === 'hand' && !date ? 'Scrivi il giorno.'
      : how === 'rule' && (!origin || !rule) ? 'Scegli l’evento di partenza e la regola.'
      : recurrence && !date && how === 'hand' ? 'Una verifica che si ripete ha bisogno di una data.'
      : null;
    setProblem(missing);
    if (missing || !chosen) return;
    const eventPart: NonNullable<Extract<CreateImpegnoInput, { kind: ImpegnoEventKind }>['event']> = how === 'hand'
      ? { date, ...(time ? { time } : {}) }
      : { origin, rule };
    if (kind === 'deadline' && peremptory) eventPart.peremptory = true;
    const input: CreateImpegnoInput = {
      kind,
      title: title.trim(),
      proceeding: chosen.code,
      event: eventPart,
      responsibleMemberId: responsible,
      ...(priority !== '' ? { priority } : {}),
      ...(parseLabels(labels).length > 0 ? { labels: parseLabels(labels) } : {}),
      ...(kind === 'check' && recurrence ? { recurrence } : {}),
    };
    const created = await run(() => workService.createImpegno(input), 'Non riesco a creare l’impegno. Riprova.');
    if (created) onCreated(created);
  };

  return (
    <form onSubmit={submit} noValidate aria-label={`Nuovo impegno: ${kind === 'hearing' ? 'udienza' : kind === 'deadline' ? 'termine' : 'verifica'}`} className="grid gap-4">
      <p className={cn('text-sm', MUTED)}>{KIND_HINT[kind]}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Listbox label="Attività" value={area} onChange={(next) => { setArea(next as WorkArea | ''); setPractice(''); setProceeding(''); }} options={areaOptions} />
        <Listbox label="Pratica" value={practice} onChange={(next) => { setPractice(next); setProceeding(''); setOrigin(''); }} options={practiceOptions} />
        <Listbox label="Procedimento" value={chosen?.code ?? ''} onChange={setProceeding} options={procOptions} disabled={!practice || list.length === 0} />
      </div>
      {practices.data !== null && practices.data.length === 0 && <p className={`text-sm ${MUTED}`}>Nessuna pratica{area ? ' di questa attività' : ''}: l’impegno sta in un procedimento di una pratica.</p>}
      {practice && proceedings.data !== null && list.length === 0 && <p className={`text-sm ${MUTED}`}>Questa pratica non ha ancora procedimenti: aggiungine uno dalla sua pagina.</p>}

      <Input label="Titolo" required value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />

      <fieldset className="grid gap-2">
        <legend className={FIELD_LABEL}>Data</legend>
        <div className="flex flex-wrap gap-x-4">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="impegno-how" checked={how === 'hand'} onChange={() => setHow('hand')} /> Scritta a mano
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="impegno-how" checked={how === 'rule'} onChange={() => setHow('rule')} /> Calcolata da un altro evento
          </label>
        </div>
        {how === 'hand' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <WorkInput type="date" label="Giorno" required value={date} onChange={(e) => setDate(e.target.value)} />
            <WorkInput type="time" label="Ora" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Select size="lg" label="Evento di partenza" required value={origin} onChange={(e) => setOrigin(e.target.value)} helperText={practice && origins.length === 0 ? 'Serve un evento della pratica con la data scritta a mano.' : undefined}>
              <option value="">—</option>
              {origins.map((o) => <option key={o.code} value={o.code}>{o.title}</option>)}
            </Select>
            <Select size="lg" label="Regola" required value={rule} onChange={(e) => setRule(e.target.value)}>
              <option value="">—</option>
              {(rules.data ?? []).map((r) => <option key={r.code} value={r.code}>{r.description}{r.validated ? '' : ' (non convalidata)'}</option>)}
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
          {ready && answer?.ok === true && answer.marks.some((m) => m.code === 'rule-unvalidated') && (
            <p className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>Regola non convalidata: la data è indicativa.</p>
          )}
          {ready && preview.failed && <p className={MUTED}>Non riesco a calcolare la data ora.</p>}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <ImpegnoResponsible value={responsible} onChange={setResponsible} />
        <Select size="lg" label="Priorità" value={String(priority)} onChange={(e) => setPriority(e.target.value === '' ? '' : (Number(e.target.value) as TaskPriority))} helperText="Se non scegli, vale quella che lo studio dà a questo tipo di impegno.">
          <option value="">Come da regola dello studio</option>
          {([1, 2, 3, 4] as TaskPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </Select>
      </div>
      <Input label="Etichette" value={labels} onChange={(e) => setLabels(e.target.value)} helperText="Separate da virgole: cliente, udienza." autoComplete="off" />
      {kind === 'deadline' && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={peremptory} onChange={(e) => setPeremptory(e.target.checked)} /> Termine perentorio
        </label>
      )}
      {kind === 'check' && (
        <Select size="lg" label="Si ripete" value={recurrence} onChange={(e) => setRecurrence(e.target.value as RecurrenceRule | '')}>
          <option value="">No</option>
          {(Object.values(RECURRENCE_RULES) as RecurrenceRule[]).map((rule) => <option key={rule} value={rule}>{RECURRENCE_LABEL[rule]}</option>)}
        </Select>
      )}

      {problem && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{problem}</p>}
      <WriteError message={error} />
      <FormButtons busy={busy} saveLabel="Aggiungi" onCancel={onClose} />
    </form>
  );
}

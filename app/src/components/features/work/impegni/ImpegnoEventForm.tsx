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
import { MUTED, ReadError, WriteError, WorkInput } from '../WorkRegisterParts';
import { readQuickAddLine } from '../../planner/quickAddLine';
import { ImpegnoFormButtons } from './ImpegnoFormButtons';
import { ImpegnoLineHint } from './ImpegnoLineHint';
import { guessKind } from './impegnoLine';
import { AREA_LABEL } from '../workLabels';
import { BADGE, BADGE_TONE } from '../workStyles';
import { ImpegnoResponsible } from './ImpegnoResponsible';
import { ruleGroups, ruleLabel } from '../ruleGroups';
import { NOWHERE, type ImpegnoWhere } from './impegniUi';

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
 *
 * The window changes `kind` under the same form (a hearing, a term and a check are one form), so what was chosen stays
 * across the three; the window also holds `where`, so the choice of practice survives a pass through «Compito» too.
 * Without `where` the form keeps its own.
 */
export function ImpegnoEventForm({ kind, title, onTitleChange, today, titleRef, defaultPractice = '', where, onWhereChange, onClose, onCreated }: {
  kind: ImpegnoEventKind;
  /** The title as typed, with its signs (`udienza 12 marzo p1 #Rossi`): read here, kept by the window across the kinds. */
  title: string;
  onTitleChange: (title: string) => void;
  today: string;
  /** The window's own ref to the title field: the first word may change the kind and so this form, and the typing goes on. */
  titleRef?: React.Ref<HTMLInputElement>;
  /** A practice already chosen (the window opened from its page). */
  defaultPractice?: string;
  /** Where it goes, held by the window (with `onWhereChange`) so it outlives this form; else the form's own. */
  where?: ImpegnoWhere;
  onWhereChange?: (where: ImpegnoWhere) => void;
  onClose: () => void;
  onCreated: (impegno: WorkImpegno) => void;
}) {
  const [ownWhere, setOwnWhere] = useState<ImpegnoWhere>({ ...NOWHERE, practice: defaultPractice });
  const { area, practice: practiceChosen, proceeding } = where ?? ownWhere;
  const setWhere = (next: Partial<ImpegnoWhere>) => (onWhereChange ?? setOwnWhere)({ area, practice: practiceChosen, proceeding, ...next });
  const [how, setHow] = useState<'hand' | 'rule'>('hand');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  // What the user wrote in the field wins; until then the field shows the date and time read from the title.
  const [dateTouched, setDateTouched] = useState(false);
  const [timeTouched, setTimeTouched] = useState(false);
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
  // `#Rossi` in the title names a practice, by the name it has on screen; a practice chosen in the list wins.
  const practiceNames = useMemo(() => (practices.data ?? []).map((p) => ({ id: p.code, title: names.name(p.code) })), [practices.data, names]);
  const line = useMemo(() => readQuickAddLine(title, today, { dossiers: practiceNames }), [title, today, practiceNames]);
  const fromLine = (kindOfPart: 'date' | 'priority') => line.parts.find((part) => part.kind === kindOfPart);
  const readDate = fromLine('date');
  const day = dateTouched ? date : readDate?.kind === 'date' ? readDate.value.date : '';
  const at = timeTouched ? time : readDate?.kind === 'date' ? readDate.value.time ?? '' : '';
  const readPractice = line.parts.find((part) => part.kind === 'dossier');
  const practice = practiceChosen || (readPractice?.kind === 'dossier' ? readPractice.id : '');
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
  const areaOptions: ListboxOption[] = [{ value: '', label: 'Ogni area' }, ...(Object.entries(AREA_LABEL) as Array<[WorkArea, string]>).map(([value, label]) => ({ value, label }))];

  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const readPriority = fromLine('priority');
    const chosenPriority: '' | TaskPriority = priority !== '' ? priority : readPriority?.kind === 'priority' ? readPriority.priority : '';
    const allLabels = [...parseLabels(labels), ...line.parts.flatMap((part) => (part.kind === 'label' ? [part.label] : []))];
    const missing = !line.title.trim() ? 'Il titolo è obbligatorio.'
      : !chosen ? 'Scegli la pratica e il procedimento.'
      : how === 'hand' && !day ? 'Scrivi il giorno.'
      : how === 'rule' && (!origin || !rule) ? 'Scegli l’evento di partenza e la regola.'
      : how === 'rule' && ready && answer?.ok === false ? answer.refused
      : recurrence && !day && how === 'hand' ? 'Una verifica che si ripete ha bisogno di una data.'
      : null;
    setProblem(missing);
    if (missing || !chosen) return;
    const eventPart: NonNullable<Extract<CreateImpegnoInput, { kind: ImpegnoEventKind }>['event']> = how === 'hand'
      ? { date: day, ...(at ? { time: at } : {}) }
      : { origin, rule };
    if (kind === 'deadline' && peremptory) eventPart.peremptory = true;
    const input: CreateImpegnoInput = {
      kind,
      title: line.title.trim(),
      proceeding: chosen.code,
      event: eventPart,
      responsibleMemberId: responsible,
      ...(chosenPriority !== '' ? { priority: chosenPriority } : {}),
      ...(allLabels.length > 0 ? { labels: allLabels } : {}),
      ...(kind === 'check' && recurrence ? { recurrence } : {}),
    };
    const created = await run(() => workService.createImpegno(input), 'Non riesco a creare l’impegno. Riprova.');
    if (created) onCreated(created);
  };

  return (
    <form onSubmit={submit} noValidate aria-label={`Nuovo impegno: ${kind === 'hearing' ? 'udienza' : kind === 'deadline' ? 'termine' : 'verifica'}`} className="grid grid-cols-1 gap-4 [&>*]:min-w-0">
      <p className={cn('text-sm', MUTED)}>{KIND_HINT[kind]}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 [&>*]:min-w-0">
        <Listbox label="Area" value={area} onChange={(next) => setWhere({ area: next as WorkArea | '', practice: '', proceeding: '' })} options={areaOptions} />
        <Listbox label="Pratica" value={practice} onChange={(next) => { setWhere({ practice: next, proceeding: '' }); setOrigin(''); }} options={practiceOptions} />
        <Listbox label="Procedimento" value={chosen?.code ?? ''} onChange={(next) => setWhere({ proceeding: next })} options={procOptions} disabled={!practice || list.length === 0} />
      </div>
      {practices.failed && <ReadError what="le pratiche" onRetry={practices.retry} />}
      {practice && proceedings.failed && <ReadError what="i procedimenti" onRetry={proceedings.retry} />}
      {practices.data !== null && practices.data.length === 0 && <p className={`text-sm ${MUTED}`}>Nessuna pratica{area ? ' di questa area' : ''}: l’impegno sta in un procedimento di una pratica.</p>}
      {practice && proceedings.data !== null && list.length === 0 && <p className={`text-sm ${MUTED}`}>Questa pratica non ha ancora procedimenti: aggiungine uno dalla sua pagina.</p>}

      <Input ref={titleRef} label="Titolo" required value={title} onChange={(e) => onTitleChange(e.target.value)} autoComplete="off" />
      <ImpegnoLineHint line={line} kind={kind} guessed={guessKind(line.title)} today={today} practice={readPractice?.kind === 'dossier' ? names.name(readPractice.id) : undefined} />

      <fieldset className="grid min-w-0 grid-cols-1 gap-2 [&>*]:min-w-0">
        <legend className={FIELD_LABEL}>Data</legend>
        <div className="flex flex-wrap gap-x-4">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="impegno-how" checked={how === 'hand'} onChange={() => setHow('hand')} /> Scritta a mano
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="impegno-how" checked={how === 'rule'} onChange={() => setHow('rule')} /> Calcolata da un altro evento
          </label>
        </div>
        {how === 'rule' && practice && events.failed && <ReadError what="gli eventi della pratica" onRetry={events.retry} />}
        {how === 'rule' && rules.failed && <ReadError what="le regole" onRetry={rules.retry} />}
        {how === 'hand' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
            <WorkInput type="date" label="Giorno" required value={day} onChange={(e) => { setDate(e.target.value); setDateTouched(true); }} />
            <WorkInput type="time" label="Ora" value={at} onChange={(e) => { setTime(e.target.value); setTimeTouched(true); }} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
            <Select size="lg" label="Evento di partenza" required value={origin} onChange={(e) => setOrigin(e.target.value)} helperText={practice && origins.length === 0 ? 'Serve un evento della pratica con la data scritta a mano.' : undefined}>
              <option value="">—</option>
              {origins.map((o) => <option key={o.code} value={o.code}>{o.title}</option>)}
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
          {ready && answer?.ok === true && answer.marks.some((m) => m.code === 'rule-unvalidated') && (
            <p className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>Regola non convalidata: la data è indicativa.</p>
          )}
          {ready && preview.failed && <p className={MUTED}>Non riesco a calcolare la data ora.</p>}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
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
      <ImpegnoFormButtons busy={busy} onCancel={onClose} />
    </form>
  );
}

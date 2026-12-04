import { useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { ChevronDown, Folder, Plus, SlidersHorizontal, X } from 'lucide-react';
import { FIELD_TEXT } from '../../../constants/interactions';
import { Expand } from '../../ui/Expand';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';
import { taskService } from '../../../services/taskService';
import { RECURRENCE_RULES, type RecurrenceFrom, type RecurrenceRule, type TaskPriority, type TaskView } from '../../../types/tasks';
import { workService } from '../../../services/workService';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { FOCUS_RING } from '../studia/progress/tokens';
import { Button } from '../../ui/Button';
import { CARD_RADIUS, CONTROL_BORDER, CONTROL_RADIUS, FIELD_HELP, FIELD_SURFACE } from '../../ui/controlStyles';
import { belongsTo, draftProblem, emptyDraft, inputFromDraft, MAX_TITLE, parseLabels, type TaskDraft } from './taskDraft';
import { PRIORITY_LABEL, RECURRENCE_FROM_LABEL, RECURRENCE_LABEL, shortDay } from './taskDates';
import { draftWithLine, guessKind, readQuickAddLine, suggestDossiers, type DossierName, type FoundPart, type ImpegnoKind } from './quickAddLine';
import { failureMessage, plannerStore } from './plannerStore';
import { TaskFields } from './TaskFields';
import { newTaskOrigin, useTaskSection } from './taskSection';
import { workChanged, workStore } from '../work/workStore';
import { ImpegnoEventFields } from '../work/ImpegnoEventFields';
import { ImpegnoResponsible } from '../work/ImpegnoResponsible';
import { emptyEventDate, useImpegnoPlace, type EventDateDraft } from '../work/impegnoPlace';
import { useWorkWrite } from '../work/WorkRegisterRead';
import { PRIORITY_LABEL as PRIORITY_WORDS } from './taskDates';

interface Props {
  /** The view it sits on: a task that will not show there is announced. Null where no list is under it (the month). */
  view: TaskView | null;
  today: string;
  /** What a new task starts with: today's date on «Oggi», the dossier in its panel. */
  defaults: Partial<TaskDraft>;
  /** The dossier panel's: the dossier is fixed. */
  dossierLocked?: boolean;
  /** Work's Quadro of a practice: the practice (its code) is fixed for a hearing, a term or a check. */
  practice?: string;
  /** After an impegno is saved (the «c» window closes on it). */
  onDone?: () => void;
  autoFocus?: boolean;
  /** The title's input, for a window that puts the focus there itself. */
  inputRef?: RefObject<HTMLInputElement | null>;
}

const KINDS = [
  { id: 'task', label: 'Compito' },
  { id: 'hearing', label: 'Udienza' },
  { id: 'deadline', label: 'Termine' },
  { id: 'check', label: 'Verifica' },
] as const;
const KIND_NOUN: Record<Exclude<ImpegnoKind, 'task'>, string> = { hearing: 'Udienza aggiunta', deadline: 'Termine aggiunto', check: 'Verifica aggiunta' };

/** Where a new task is going, in a line under the field: its day and time, deadline, priority, labels and place. */
function summary(draft: TaskDraft, today: string, dossierTitle: string | undefined): string {
  const parts: string[] = [];
  const at = (time: string) => (time ? ` alle ${time}` : '');
  parts.push(draft.plannedDate ? `Per ${shortDay(draft.plannedDate, today).toLowerCase()}${at(draft.plannedTime)}` : 'Senza data');
  if (draft.dueDate) parts.push(`termine finale ${shortDay(draft.dueDate, today).toLowerCase()}${at(draft.dueTime)}`);
  if (draft.priority < 4) parts.push(`priorità ${PRIORITY_LABEL[draft.priority].toLowerCase()}`);
  const labels = draft.labels.split(',').map((label) => label.trim()).filter(Boolean);
  if (labels.length > 0) parts.push(`${labels.length === 1 ? 'etichetta' : 'etichette'} ${labels.map((label) => `«${label}»`).join(', ')}`);
  parts.push(draft.dossierId ? `nella pratica «${dossierTitle ?? '…'}»` : "nella lista d'ingresso");
  return parts.join(' · ');
}

/** A part read from the line, in words, on its chip. */
function partLabel(part: FoundPart, today: string): string {
  const at = (time: string | null) => (time ? ` alle ${time}` : '');
  switch (part.kind) {
    case 'date': {
      const { date, time, recurrence, recurrenceFrom } = part.value;
      if (!recurrence) return `${shortDay(date, today)}${at(time)}`;
      const from = recurrenceFrom === 'completamento' ? ', dal completamento' : '';
      return `${RECURRENCE_LABEL[recurrence]}${at(time)}${from}, da ${shortDay(date, today).toLowerCase()}`;
    }
    case 'due':
      return `Termine finale ${shortDay(part.value.date, today).toLowerCase()}${at(part.value.time)}`;
    case 'dossier':
      return `Pratica «${part.title}»`;
    case 'label':
      return `Etichetta «${part.label}»`;
    case 'priority':
      return `Priorità ${PRIORITY_LABEL[part.priority].toLowerCase()}`;
  }
}

/**
 * The field at the top of each view: a title and Enter. The line is read as it is typed (LC78, `quickAddLine.ts`): a
 * date in words, `#pratica`, `@etichetta`, `p1`–`p4` and `{termine}`; what was read shows as chips in a row under the
 * field, in the flow (L-73: nothing over the content), and a chip clicked turns its words back into text. The
 * dossiers a `#` may mean are listed there too. «Dettagli» opens the dates, the priority and the dossier in a
 * `ui/Expand` under the row (U1b: the box grows, never a jump); what the line says wins over them.
 */
export function QuickAddField({ view, today, defaults, dossierLocked = false, practice: lockedPractice, onDone, autoFocus = false, inputRef }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<TaskDraft>(() => emptyDraft(defaults));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ownRef = useRef<HTMLInputElement>(null);
  const titleRef = inputRef ?? ownRef;
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(-1);
  // The `#…` whose list Esc closed, until it changes.
  const [closedQuery, setClosedQuery] = useState<string | null>(null);
  const caretTo = useRef<number | null>(null);
  // Work's entry (the desktop app): one field for a task, a hearing, a term and a check; the kind a segment above the title.
  const [kindPicked, setKindPicked] = useState<ImpegnoKind | null>(null);
  const [practicePicked, setPracticePicked] = useState<string | null>(null);
  const [proceedingPicked, setProceedingPicked] = useState('');
  const [when, setWhen] = useState<EventDateDraft>(emptyEventDate);
  const [priorityPicked, setPriorityPicked] = useState<TaskPriority | null>(null);
  // The responsible, a name of the firm's list, for every kind; and a check's repetition (the only kind that repeats).
  const [responsible, setResponsible] = useState('');
  const [repeatPicked, setRepeatPicked] = useState<RecurrenceRule | '' | null>(null);
  const [repeatFrom, setRepeatFrom] = useState<RecurrenceFrom | null>(null);
  const [missing, setMissing] = useState<ReadonlySet<'practice' | 'proceeding' | 'date'>>(() => new Set());
  const formRef = useRef<HTMLFormElement>(null);
  const write = useWorkWrite();
  const dossiers = useAppStore((s) => s.dossiers);
  const line = useMemo(
    () => readQuickAddLine(draft.title, today, { dossiers, dossierLocked, dismissed, caret }),
    [draft.title, today, dossiers, dossierLocked, dismissed, caret],
  );
  const task = useMemo(() => draftWithLine(draft, line), [draft, line]);
  const queryKey = line.dossierQuery ? `${line.dossierQuery.start}:${line.dossierQuery.query}` : null;
  const listOpen = line.dossierQuery !== null && queryKey !== closedQuery;
  const suggestions: DossierName[] = listOpen ? suggestDossiers(line.dossierQuery!.query, dossiers) : [];
  // The row Enter takes: the first while none is chosen, as in ⌘K, so «#Ros» and Enter choose the pratica (LC130).
  const current = suggestions.length === 0 ? -1 : active < 0 || active >= suggestions.length ? 0 : active;
  const dossierTitle = task.dossierId ? dossiers.find((d) => d.id === task.dossierId)?.title : undefined;
  const dossierKind = task.dossierId ? dossiers.find((d) => d.id === task.dossierId)?.kind : undefined;
  // Work's or Learn's page (LC130): a task with no dossier is the section's; on a dossier's page, the dossier's kind.
  const section = useTaskSection();
  // Work's page with Work there: a hearing or a term is made in the same window as a task (`TaskDialog`).
  const withWork = workStore((s) => s.gate.state === 'present') && section === 'work';
  // The kind the lawyer chose, else the one the title's first word says («udienza…», «termine…»), else a task.
  const guessed = withWork ? guessKind(line.title) : null;
  const kind: ImpegnoKind = withWork ? (kindPicked ?? guessed ?? 'task') : 'task';
  const isEvent = kind !== 'task';
  const place = useImpegnoPlace({ enabled: withWork && isEvent, practicePicked: lockedPractice ?? practicePicked, dossierId: task.dossierId, proceedingPicked });
  const linePriority = line.parts.some((part) => part.kind === 'priority');
  const eventPriority: TaskPriority = priorityPicked ?? (linePriority ? task.priority : kind === 'hearing' ? 1 : 4);
  // A check repeats; a hearing is the court's and a term runs once, so a repetition read in the line is not applied to them.
  const lineRepeat = task.recurrence ?? '';
  const repeat: RecurrenceRule | '' = kind === 'check' ? (repeatPicked ?? lineRepeat) : '';
  const repeatSource: RecurrenceFrom = repeatFrom ?? task.recurrenceFrom;
  const repeatIgnored = (kind === 'hearing' || kind === 'deadline') && lineRepeat !== '';
  const lineDate = line.parts.find((part) => part.kind === 'date' || part.kind === 'due');
  const eventWhen: EventDateDraft = {
    ...when,
    date: when.date || (lineDate ? lineDate.value.date : ''),
    time: when.time || (lineDate ? lineDate.value.time ?? '' : ''),
  };
  // Where the fields stand: always for a hearing, a term or a check; for a task once there is a title (it is optional there).
  const fieldsOpen = withWork ? isEvent || draft.title.trim() !== '' : open;

  useLayoutEffect(() => {
    if (autoFocus) titleRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  // A dossier chosen from the list puts the caret after its name.
  useLayoutEffect(() => {
    if (caretTo.current === null) return;
    titleRef.current?.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = null;
  });

  const setTitle = (title: string, at: number) => {
    setDraft((current) => ({ ...current, title }));
    setCaret(at);
    setActive(-1);
    if (!title) setDismissed(new Set());
  };

  const choose = (dossier: DossierName) => {
    const query = line.dossierQuery!;
    const rest = draft.title.slice(query.end);
    const inserted = `#${dossier.title}${/^\s/.test(rest) ? '' : ' '}`;
    caretTo.current = query.start + inserted.length;
    setTitle(draft.title.slice(0, query.start) + inserted + rest, caretTo.current);
    titleRef.current?.focus();
  };

  const dismiss = (part: FoundPart) => {
    setDismissed((current) => new Set(current).add(part.key));
    titleRef.current?.focus();
  };

  const onTitleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!listOpen) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (suggestions.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + suggestions.length) % suggestions.length);
    } else if (event.key === 'Enter' && suggestions[current]) {
      event.preventDefault();
      choose(suggestions[current]);
    } else if (event.key === 'Escape') {
      // This Esc closes the list; the next one empties the title.
      event.preventDefault();
      event.stopPropagation();
      setClosedQuery(queryKey);
      setActive(-1);
    }
  };

  /** Enter found a field missing: say which, open it and put the focus there; no window opens. */
  const needs = (fields: Array<'practice' | 'proceeding' | 'date'>, words: string) => {
    setMissing(new Set(fields));
    setError(words);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[data-field="${fields[0]}"] :is(button, input, select)`)?.focus());
  };

  const submitEvent = async () => {
    const practiceCode = place.practice;
    if (!practiceCode) return needs(['practice'], 'Scegli la pratica: un’udienza, un termine o una verifica sta in un procedimento.');
    if (!place.chosen) return needs(['proceeding'], place.noProceeding ? 'Questa pratica non ha procedimenti: aggiungine uno dalla sua pagina.' : 'Scegli il procedimento.');
    const byRule = eventWhen.how === 'rule';
    if (byRule ? !eventWhen.origin || !eventWhen.rule : !eventWhen.date) return needs(['date'], byRule ? 'Scegli l’evento di partenza e la regola.' : 'Scrivi il giorno, o calcolalo da una regola.');
    const labels = parseLabels(task.labels);
    const answer = await write.run(
      () => workService.createImpegno({
        kind: kind as Exclude<ImpegnoKind, 'task'>,
        title: task.title.trim(),
        practice: practiceCode,
        proceeding: place.chosen!.code,
        priority: eventPriority,
        ...(labels.length > 0 ? { labels } : {}),
        ...(responsible ? { responsible } : {}),
        ...(repeat ? { recurrence: repeat, recurrenceFrom: repeatSource } : {}),
        event: byRule ? { origin: eventWhen.origin, rule: eventWhen.rule } : { date: eventWhen.date, ...(eventWhen.time ? { time: eventWhen.time } : {}) },
      }),
      'Non riesco ad aggiungere l’impegno. Riprova.',
    );
    if (!answer) return;
    // A notice that names no title (a title may be a client's).
    setWhen(emptyEventDate);
    setPriorityPicked(null);
    setRepeatPicked(null);
    setRepeatFrom(null);
    setTitle('', 0);
    titleRef.current?.focus();
    plannerStore.getState().changed();
    workChanged();
    plannerStore.getState().notify(KIND_NOUN[kind as Exclude<ImpegnoKind, 'task'>]);
    onDone?.();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !task.title.trim()) return;
    setMissing(new Set());
    if (withWork && isEvent) {
      setBusy(true);
      setError(null);
      try {
        await submitEvent();
      } finally {
        setBusy(false);
      }
      return;
    }
    const problem = draftProblem(task);
    if (problem) {
      setError(problem);
      setOpen(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const input = inputFromDraft(task, { withDossier: true, origin: newTaskOrigin(dossierKind, section ?? 'work') });
      // Where Work is, a task goes in by the same door as a hearing or a term (the MCP will use one model).
      const created = withWork ? (await workService.createImpegno({ kind: 'task', ...input, ...(responsible ? { responsible } : {}) })).task : await taskService.create(input);
      setTitle('', 0);
      setResponsible('');
      // Back in the field, for the next task: the disabled button had dropped the focus on the body (LC111).
      titleRef.current?.focus();
      plannerStore.getState().changed();
      if (view !== null && !belongsTo(created, view, today, defaults.dossierId || undefined, section)) plannerStore.getState().notify('Compito aggiunto: non è in questa vista', 'info');
      onDone?.();
    } catch (failure) {
      setError(failureMessage(failure, 'Non riesco ad aggiungere il compito. Riprova.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && draft.title && e.target instanceof HTMLInputElement && e.target.id === `${id}-title`) {
          e.preventDefault();
          setTitle('', 0);
        }
      }}
      // A box that holds things, with `Card`'s corners and outline, on a field's ground: a field must look like a field (LC111).
      // Open, it holds fields of its own: the box is then a card's paper, or the fields' veil would lie on a veil (Luca 4-12).
      className={cn(fieldsOpen ? 'bg-card' : FIELD_SURFACE, CARD_RADIUS, CONTROL_BORDER)}
    >
      {/* The field keeps its hint whole — 12 em of its own text, «Aggiungi un compito» and its padding with some room,
          whatever the reader's text size (the field stays 16 px on a phone while the page's rem shrinks) — but never
          wider than its line; where the row has no room for it and the two buttons (a phone), the buttons go under it,
          at the right (it was cut to «Aggiun» at 320 px). The ＋ stays with the field. On a phone the ＋ is «Aggiungi»
          itself, an icon, so the field and both buttons fit one row and the box stays 56 px tall (it was 104, LC91). */}
      {withWork && (
        <div className="px-2.5 pt-2.5">
          <SegmentedTabs
            size="sm"
            label="Che impegno è"
            className="w-fit max-w-full"
            tabs={KINDS.map((k) => ({ id: k.id, label: k.label }))}
            value={kind}
            onChange={(next) => { setKindPicked(next); setMissing(new Set()); setError(null); }}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1 p-1.5 max-sm:p-[5px]">
        <div className="flex min-w-0 flex-[1_1_auto] items-center gap-1">
          <Plus size={18} aria-hidden className="ml-2 shrink-0 text-slate-500 max-sm:hidden dark:text-slate-400" />
          <label htmlFor={`${id}-title`} className="sr-only">{withWork ? 'Nuovo impegno' : 'Nuovo compito'}</label>
          <input
            ref={titleRef}
            id={`${id}-title`}
            value={draft.title}
            maxLength={MAX_TITLE}
            onChange={(e) => setTitle(e.target.value, e.target.selectionStart ?? e.target.value.length)}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
            onKeyDown={onTitleKey}
            placeholder={withWork ? 'Nuovo impegno: «udienza Rossi 12 marzo p1»' : 'Aggiungi un compito'}
            aria-describedby={`${id}-summary`}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestions.length > 0}
            aria-controls={suggestions.length > 0 ? `${id}-dossiers` : undefined}
            aria-activedescendant={suggestions[current] ? `${id}-dossier-${current}` : undefined}
            autoComplete="off"
            className={cn(CONTROL_RADIUS, 'min-h-[44px] min-w-[min(12em,100%)] flex-1 bg-transparent px-2 text-slate-900 placeholder:text-slate-500 focus-visible:outline-none dark:text-slate-100 dark:placeholder:text-slate-500 dark:placeholder:text-slate-400', FIELD_TEXT)}
          />
        </div>
        <div className="ml-auto flex items-center gap-1">
          {!withWork && (
          <Button
              type="button"
              variant="quiet"
              aria-expanded={open}
              aria-controls={`${id}-details`}
              onClick={() => setOpen((v) => !v)}
              // A square on a phone, where the word is for a screen reader only.
              className={cn('gap-1.5 px-2 max-sm:min-w-11 sm:px-3', open && 'bg-ink-100 text-ink-900 dark:bg-ink-800 dark:text-ink-50')}
            >
              <SlidersHorizontal size={16} aria-hidden />
              <span className="sr-only sm:not-sr-only sm:text-sm sm:font-medium">Dettagli</span>
              {/* Turns as the panel opens, with its height: the button's state at every width. */}
              <ChevronDown size={14} aria-hidden className={cn('shrink-0 transition-transform duration-(--dur-pop) motion-reduce:transition-none', open && 'rotate-180')} />
            </Button>
          )}
          <Button type="submit" disabled={busy || !task.title.trim()} className="shrink-0 px-3 max-sm:w-11 max-sm:px-0 sm:px-4">
            <Plus size={18} aria-hidden className="sm:hidden" />
            {busy ? <span className="max-sm:sr-only">Aggiungo…</span> : <><span className="max-sm:sr-only">Aggiungi</span><span className="sr-only"> il compito</span></>}
          </Button>
        </div>
      </div>
      {/* What the line says, in the flow under the field: a chip clicked turns its words back into text. */}
      {line.parts.length > 0 && (
        <ul aria-label="Letto nella riga" className="flex flex-wrap gap-x-1 px-2.5">
          {line.parts.map((part) => (
            <li key={part.key}>
              {/* bare-button: a chip of what the line read, its 44 px of hit area round the pill. */}
              <button
                type="button"
                onClick={() => dismiss(part)}
                aria-label={`${partLabel(part, today)}: togli, «${part.raw}» resta nel titolo`}
                className={cn('group inline-flex min-h-[44px] max-w-full items-center px-0.5', CONTROL_RADIUS, FOCUS_RING)}
              >
                <span className="inline-flex min-w-0 items-center gap-1 rounded-full border border-primary-200 bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-900 group-hover:border-primary-400 dark:border-primary-800 dark:bg-primary-950/40 dark:text-primary-100">
                  <span className="truncate">{partLabel(part, today)}</span>
                  <X size={12} aria-hidden className="shrink-0" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {listOpen && (
        suggestions.length > 0 ? (
          <ul id={`${id}-dossiers`} role="listbox" aria-label="Pratiche" className="mx-1.5 mb-1 border-t border-slate-200 pt-1 dark:border-slate-800">
            {suggestions.map((dossier, index) => (
              <li
                key={dossier.id}
                id={`${id}-dossier-${index}`}
                role="option"
                aria-selected={index === current}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(dossier)}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-2.5 text-sm text-slate-800 dark:text-slate-100',
                  index === current && 'bg-slate-100 dark:bg-slate-800',
                )}
              >
                <Folder size={15} aria-hidden className="shrink-0 text-slate-500" />
                <span className="min-w-0 truncate">{dossier.title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cn(FIELD_HELP, 'px-4 pb-1')}>
            {line.dossierQuery!.query.trim() ? `Nessuna pratica «${line.dossierQuery!.query.trim()}»: resta nel titolo.` : 'Nessuna pratica.'}
          </p>
        )
      )}
      {/* Only once there is a task to sum up (LC83). Always mounted, empty when idle, and polite: what the line read is
          said aloud as it changes, since the chips come in silently. */}
      <p id={`${id}-summary`} aria-live="polite" className={cn(FIELD_HELP, 'px-4 pb-2 empty:p-0')}>
        {draft.title.trim() ? (isEvent ? `${KINDS.find((k) => k.id === kind)!.label} · ${eventWhen.how === 'hand' ? (eventWhen.date ? `per ${shortDay(eventWhen.date, today).toLowerCase()}` : 'senza data') : 'data da una regola'} · priorità ${PRIORITY_WORDS[eventPriority].toLowerCase()}` : summary(task, today, dossierTitle)) : ''}
        {line.lockedHash && ' · In una pratica il compito resta qui: «#» resta nel titolo.'}
      </p>
      {/* Where Work is it opens as the line is typed or the kind chosen: the focus stays in the title (it would go to the space). */}
      <Expand id={`${id}-details`} open={fieldsOpen} onClose={() => setOpen(false)} initialFocusRef={withWork ? titleRef : undefined}>
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {withWork && isEvent ? (
            <div className="grid gap-4">
              <ImpegnoEventFields
                place={place}
                practice={place.practice}
                onPractice={(code) => { setPracticePicked(code); setProceedingPicked(''); setMissing(new Set()); }}
                practiceLocked={lockedPractice !== undefined}
                proceedingValue={proceedingPicked}
                onProceeding={(code) => { setProceedingPicked(code); setMissing(new Set()); }}
                value={eventWhen}
                onChange={(next) => { setWhen(next); setMissing(new Set()); }}
                invalid={missing}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Priorità" value={String(eventPriority)} onChange={(e) => setPriorityPicked(Number(e.target.value) as TaskPriority)}>
                  {([1, 2, 3, 4] as const).map((level) => <option key={level} value={level}>{PRIORITY_WORDS[level]}</option>)}
                </Select>
                <Input label="Etichette" value={task.labels} onChange={(e) => setDraft((current) => ({ ...current, labels: e.target.value }))} helperText="Separate da una virgola." autoComplete="off" />
                <ImpegnoResponsible value={responsible} onChange={setResponsible} />
                {/* Only a check repeats: a hearing is fixed by the court, a term runs once from the act that starts it. */}
                {kind === 'check' && (
                  <div className="grid gap-4 sm:grid-cols-2 sm:col-span-2">
                    <Select label="Si ripete" value={repeat} onChange={(e) => setRepeatPicked(e.target.value as RecurrenceRule | '')} helperText="Chiusa la verifica, ne nasce un’altra alla data successiva.">
                      <option value="">Non si ripete</option>
                      {Object.values(RECURRENCE_RULES).map((rule) => <option key={rule} value={rule}>{RECURRENCE_LABEL[rule]}</option>)}
                    </Select>
                    {repeat && (
                      <Select label="Conta" value={repeatSource} onChange={(e) => setRepeatFrom(e.target.value as RecurrenceFrom)}>
                        {(['pianificata', 'completamento'] as const).map((from) => <option key={from} value={from}>{RECURRENCE_FROM_LABEL[from]}</option>)}
                      </Select>
                    )}
                  </div>
                )}
              </div>
              {repeatIgnored && (
                <p role="status" className={cn(FIELD_HELP)}>
                  {kind === 'hearing' ? 'Un’udienza non si ripete: la fissa il giudice.' : 'Un termine non si ripete: si calcola una volta dall’atto che lo fa decorrere. Per un controllo periodico scegli «Verifica».'}
                </p>
              )}
            </div>
          ) : (
            <>
              <TaskFields draft={draft} onChange={setDraft} dossierLocked={dossierLocked} full={withWork} />
              {withWork && <div className="mt-4 grid gap-4 sm:grid-cols-2"><ImpegnoResponsible value={responsible} onChange={setResponsible} /></div>}
            </>
          )}
        </div>
      </Expand>
      {(error ?? write.error) && (
        <p role="alert" className="border-t border-slate-200 px-4 py-2 text-sm text-red-800 dark:border-slate-800 dark:text-red-200">
          {error ?? write.error}
        </p>
      )}
    </form>
  );
}

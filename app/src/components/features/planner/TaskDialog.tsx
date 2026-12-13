import { useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Modal } from '../../ui/Modal';
import { useAppStore } from '../../../store/useAppStore';
import { taskService } from '../../../services/taskService';
import type { Task } from '../../../types/tasks';
import { Button } from '../../ui/Button';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { ImpegnoEventForm } from '../work/impegni/ImpegnoEventForm';
import { ImpegnoResponsible } from '../work/impegni/ImpegnoResponsible';
import { dur, ease } from '../../../lib/motion';
import { prefersReducedMotion } from '../../../features/sections/sectionTransition';
import { IMPEGNO_KIND_LABEL, IMPEGNO_KINDS, NOWHERE, type ImpegnoWhere } from '../work/impegni/impegniUi';
import { workService } from '../../../services/workService';
import { taskFromApi } from '../../../services/taskService';
import type { ImpegnoKind } from '../../../types/work';
import { ImpegnoFormButtons } from '../work/impegni/ImpegnoFormButtons';
import { ImpegnoLineHint } from '../work/impegni/ImpegnoLineHint';
import { guessKind } from '../work/impegni/impegnoLine';
import { todayInRome } from '../../../utils/dateUtils';
import { draftWithLine, readQuickAddLine } from './quickAddLine';
import { workChanged, workStore } from '../work/workStore';
import { draftProblem, emptyDraft, inputFromDraft, type TaskDraft } from './taskDraft';
import { failureMessage, plannerStore } from './plannerStore';
import { TaskFields } from './TaskFields';
import { newTaskOrigin, type TaskSection } from './taskSection';

interface Props {
  defaults: Partial<TaskDraft>;
  /** Where «c» was pressed (LC130): a task with no dossier is that section's. */
  section: TaskSection;
  onClose: () => void;
  onCreated?: (task: Task) => void;
  /** Where Work is: the window opens on a task, or on an event (a hearing, the first of the three). */
  startKind?: 'task' | 'event' | ImpegnoKind;
  /** The window opened from a practice's page: its Work code, chosen for a hearing, a term or a check. */
  practice?: string;
}

/**
 * A new task in full («c» from anywhere): title, description, dates, priority, labels, repetition, dossier. Saving
 * waits for the server; a refusal keeps what was typed and says why, in the server's words. An existing task opens
 * in its sheet (`TaskSheet`), which saves each field as it changes.
 */
export function TaskDialog({ defaults, section, onClose, onCreated, startKind = 'task', practice }: Props) {
  const [draft, setDraft] = useState<TaskDraft>(() => emptyDraft(defaults));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const dossiers = useAppStore((s) => s.dossiers);
  const formId = `${useId()}-form`;
  // Work's page, with Work there (the desktop app): the one window for a new item is for a task or for a hearing or term
  // (Luca 4 Dec 2026: «un solo modo di creare»). Elsewhere it is the task window as it was.
  const withWork = workStore((s) => s.gate.state === 'present') && section === 'work';
  const [chosenKind, setChosenKind] = useState<ImpegnoKind>(withWork ? (startKind === 'event' ? 'hearing' : startKind) : 'task');
  // A kind chosen by hand wins over the one the title's first word says (a help, never an obligation).
  const [picked, setPicked] = useState(startKind !== 'task');
  const [responsible, setResponsible] = useState<string | null>(null);
  // Where a hearing, a term or a check goes (area, practice, proceeding): the window's, so it stays across the kinds
  // and across a pass through «Compito», whose form is another one.
  const [where, setWhere] = useState<ImpegnoWhere>({ ...NOWHERE, practice: practice ?? '' });
  const gate = workStore((s) => s.gate);
  const today = gate.state === 'present' ? gate.status.today : todayInRome();
  const line = useMemo(() => readQuickAddLine(draft.title, today, { dossiers }), [draft.title, today, dossiers]);
  const guessed = withWork ? guessKind(line.title) : null;
  const what: ImpegnoKind = withWork && !picked && guessed ? guessed : chosenKind;
  const eventKind = withWork && what !== 'task';
  // The title's first word can change the kind, and so the form under it: the field is another one, and the typing goes on.
  const typing = useRef(false);
  useLayoutEffect(() => {
    const field = titleRef.current;
    if (!typing.current || !field || document.activeElement === field) return;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [what]);

  // The form under the choice comes in the way the choice moved (the way `SegmentedTabPanel` does for tabs). The form of a
  // hearing, a term and a check is one, kept across them with what was chosen, so the entrance is played on the box that
  // holds it, not by drawing the form again.
  const content = useRef<HTMLDivElement>(null);
  const shown = useRef(what);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = what;
    const box = content.current;
    if (before === what || !box || typeof box.animate !== 'function' || prefersReducedMotion()) return undefined;
    const from = IMPEGNO_KINDS.indexOf(what) > IMPEGNO_KINDS.indexOf(before) ? 12 : -12;
    const coming = box.animate(
      [{ opacity: 0, transform: `translateX(${from}px)` }, { opacity: 1, transform: 'none' }],
      { duration: dur.pop * 1000, easing: `cubic-bezier(${ease.out.join(', ')})` },
    );
    return () => coming.cancel();
  }, [what]);

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    // Where Work is, what the title says (day, priority, practice, labels) fills the fields it names.
    const read = withWork ? draftWithLine(draft, line) : draft;
    const problem = draftProblem(read);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const kind = dossiers.find((d) => d.id === read.dossierId)?.kind;
      const fields = inputFromDraft(read, { withDossier: true, origin: newTaskOrigin(kind, section) });
      // Where Work is the task goes in by the impegno's door too, with whoever answers for it.
      const created = withWork
        ? taskFromApi((await workService.createImpegno({ kind: 'task', ...fields, responsibleMemberId: responsible })).task)
        : await taskService.create(fields);
      plannerStore.getState().changed();
      if (withWork) workChanged();
      // The host says where it went when it knows the page's view; else the plain notice.
      if (onCreated) onCreated(created);
      else plannerStore.getState().notify('Compito aggiunto');
      onClose();
    } catch (failure) {
      setError(failureMessage(failure, 'Non riesco a salvare il compito. Riprova.'));
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={withWork ? 'Nuovo impegno' : 'Nuovo compito'}
      size="lg"
      initialFocusRef={eventKind ? undefined : titleRef}
      footer={withWork ? undefined : (
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Annulla</Button>
          <Button type="submit" form={formId} disabled={busy}>
            {busy ? 'Salvo…' : 'Aggiungi'}
          </Button>
        </div>
      )}
    >
      {withWork && (
        <SegmentedTabs
          size="sm"
          label="Che cos’è"
          className="mb-4 w-fit"
          tabs={IMPEGNO_KINDS.map((id) => ({ id, label: IMPEGNO_KIND_LABEL[id] }))}
          value={what}
          onChange={(next) => { setChosenKind(next); setPicked(true); }}
        />
      )}
      {/* Clipped at the sides, 8 px out, so the shift never widens the window while focus rings keep their room. */}
      <div ref={content} data-impegno-content className="-mx-2 overflow-x-clip px-2">
      {eventKind ? (
        <ImpegnoEventForm
          kind={what as Exclude<ImpegnoKind, 'task'>}
          title={draft.title}
          onTitleChange={(title) => { typing.current = true; setDraft((current) => ({ ...current, title })); }}
          titleRef={titleRef}
          today={today}
          where={where}
          onWhereChange={setWhere}
          onClose={onClose}
          onCreated={() => {
            plannerStore.getState().changed();
            plannerStore.getState().notify(`${IMPEGNO_KIND_LABEL[what]} aggiunt${what === 'hearing' ? 'a' : 'o'}`);
            onClose();
          }}
        />
      ) : (
      <form id={formId} onSubmit={save} noValidate className="grid grid-cols-1 gap-5 [&>*]:min-w-0">
        {error && (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </p>
        )}
        <TaskFields draft={draft} onChange={(next) => { typing.current = true; setDraft(next); }} withText full titleRef={titleRef} noneLabel={withWork ? 'Nessuna pratica' : undefined} />
        {withWork && (
          <>
            <ImpegnoResponsible value={responsible} onChange={setResponsible} />
            <ImpegnoLineHint line={line} kind={what} guessed={guessed} today={today} />
            <ImpegnoFormButtons busy={busy} onCancel={onClose} />
          </>
        )}
      </form>
      )}
      </div>
    </Modal>
  );
}

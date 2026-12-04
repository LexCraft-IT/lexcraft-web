import { useId, useRef, useState, type FormEvent } from 'react';
import { Modal } from '../../ui/Modal';
import { useAppStore } from '../../../store/useAppStore';
import { taskService } from '../../../services/taskService';
import type { Task } from '../../../types/tasks';
import { Button } from '../../ui/Button';
import { QuickAddField } from './QuickAddField';
import { workStore } from '../work/workStore';
import { todayInRome } from '../../../utils/dateUtils';
import { draftProblem, emptyDraft, inputFromDraft, type TaskDraft } from './taskDraft';
import { failureMessage, plannerStore } from './plannerStore';
import { TaskFields } from './TaskFields';
import { newTaskOrigin, TaskSectionContext, type TaskSection } from './taskSection';

interface Props {
  defaults: Partial<TaskDraft>;
  /** Where «c» was pressed (LC130): a task with no dossier is that section's. */
  section: TaskSection;
  onClose: () => void;
  onCreated?: (task: Task) => void;
  /** Where Work is: the window opens on the kind of impegno the line names; «event» is the old name of «udienza». */
  startKind?: 'task' | 'event';
}

/**
 * A new task in full («c» from anywhere): title, description, dates, priority, labels, repetition, dossier. Saving
 * waits for the server; a refusal keeps what was typed and says why, in the server's words. An existing task opens
 * in its sheet (`TaskSheet`), which saves each field as it changes.
 */
export function TaskDialog({ defaults, section, onClose, onCreated }: Props) {
  const [draft, setDraft] = useState<TaskDraft>(() => emptyDraft(defaults));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const dossiers = useAppStore((s) => s.dossiers);
  const formId = `${useId()}-form`;
  // Work's page, with Work there (the desktop app): the one window for a new item is for a task or for a hearing or term
  // (Luca 4 Dec 2026: «un solo modo di creare»). Elsewhere it is the task window as it was.
  const withWork = workStore((s) => s.gate.state === 'present') && section === 'work';
  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    const problem = draftProblem(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const kind = dossiers.find((d) => d.id === draft.dossierId)?.kind;
      const created = await taskService.create(inputFromDraft(draft, { withDossier: true, origin: newTaskOrigin(kind, section) }));
      plannerStore.getState().changed();
      // The host says where it went when it knows the page's view; else the plain notice.
      if (onCreated) onCreated(created);
      else plannerStore.getState().notify('Compito aggiunto');
      onClose();
    } catch (failure) {
      setError(failureMessage(failure, 'Non riesco a salvare il compito. Riprova.'));
      setBusy(false);
    }
  };

  // Where Work is, «c» opens the same entry as the Agenda's top: one field, the kind a segment, the fields of the kind under it.
  if (withWork) {
    return (
      <Modal isOpen onClose={onClose} title="Nuovo impegno" size="lg" initialFocusRef={titleRef}>
        <TaskSectionContext.Provider value={section}>
          <QuickAddField view={null} today={defaults.plannedDate || todayInRome()} defaults={defaults} onDone={onClose} inputRef={titleRef} />
        </TaskSectionContext.Provider>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Nuovo compito"
      size="lg"
      initialFocusRef={titleRef}
      footer={(
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Annulla</Button>
          <Button type="submit" form={formId} disabled={busy}>
            {busy ? 'Salvo…' : 'Aggiungi'}
          </Button>
        </div>
      )}
    >
      <form id={formId} onSubmit={save} noValidate className="grid gap-5">
        {error && (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </p>
        )}
        <TaskFields draft={draft} onChange={setDraft} withText full titleRef={titleRef} />
      </form>
    </Modal>
  );
}

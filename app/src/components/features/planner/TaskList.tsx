import { useMemo, useState } from 'react';
import type { Task } from '../../../types/tasks';
import { completeForeverWithUndo, completeWithUndo, trashWithUndo, type Optimistic } from './taskActions';
import { nestTasks } from './taskTree';
import { useMissingSubtasks } from './useMissingSubtasks';
import { TaskRow } from './TaskRow';
import { useTaskSheet } from './TaskSheetScope';
import { focusAwayFrom, moveBetweenRows } from './moveBetweenRows';

interface Props {
  tasks: Task[];
  today: string;
  optimistic: Optimistic;
  showDossier?: boolean;
  /** The list's name for a screen reader («Termini scaduti», «In ritardo», «Oggi», a day). */
  label: string;
  /**
   * Whether a row's subtasks start open: in a dated view each one is listed because it is due, so they show; in a
   * list (the inbox, a dossier) they wait behind the row's counter.
   */
  subtasksOpen?: boolean;
  /** The day the list's block names («Prossimi giorni»): the rows do not repeat it. */
  dayShown?: string;
  /**
   * The list is of tasks chosen by their own day («Oggi», «Prossimi giorni», «Senza data»), which leaves out a subtask with
   * no day of its own: the subtasks of its rows are read from their lists and shown under them all the same.
   */
  withSubtasks?: boolean;
}

/** A view's tasks as rows, subtasks one level under their parent, open or folded in place; a row opens the sheet. */
export function TaskList({ tasks, today, optimistic: viewOptimistic, showDossier = true, label, subtasksOpen = false, dayShown, withSubtasks = false }: Props) {
  const sheet = useTaskSheet();
  const nodes = useMemo(() => nestTasks(tasks), [tasks]);
  const missing = useMissingSubtasks(useMemo(() => nodes.map((node) => node.task), [nodes]), withSubtasks);
  const optimistic = missing.wrap(viewOptimistic);
  // The rows whose subtasks are the other way round from the list's default.
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setFlipped((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const actions = {
    onTick: (task: Task) => {
      focusAwayFrom(task.id);
      void completeWithUndo(task, today, optimistic);
    },
    onTrash: (task: Task) => {
      focusAwayFrom(task.id);
      void trashWithUndo(task, optimistic);
    },
    onCompleteForever: (task: Task) => {
      focusAwayFrom(task.id);
      void completeForeverWithUndo(task, optimistic);
    },
    onOpen: (task: Task, focus?: 'subtask') => sheet.open(task, focus),
  };

  return (
    // A container: each row lays itself out by the list's width, not the window's (`TaskRow`).
    <ul aria-label={label} onKeyDown={moveBetweenRows} className="@container grid min-w-0 grid-cols-1">
      {nodes.map(({ task, children: listed }) => {
        // The subtasks the list does not carry (no day of their own) come after the ones it does, in their own order.
        const children = [...listed, ...(missing.subtasks.get(task.id) ?? []).filter((child) => !listed.some((known) => known.id === child.id))];
        const open = subtasksOpen !== flipped.has(task.id);
        return (
          <TaskRow
            key={task.id}
            task={task}
            today={today}
            showDossier={showDossier}
            dayShown={dayShown}
            subtasks={children.length > 0 ? { count: children.length, open, onToggle: () => toggle(task.id) } : undefined}
            {...actions}
          >
            {children.length > 0 && open && (
              <ul aria-label={`Sottocompiti di ${task.title}`} className="ml-6 grid min-w-0 grid-cols-1 border-l border-slate-200 pl-2 dark:border-slate-800">
                {children.map((child) => (
                  <TaskRow key={child.id} task={child} today={today} showDossier={false} dayShown={dayShown} {...actions} />
                ))}
              </ul>
            )}
          </TaskRow>
        );
      })}
    </ul>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { taskService } from '../../../services/taskService';
import type { Task } from '../../../types/tasks';
import { useHiddenRows } from '../work/impegni/useHiddenRows';
import { workStore } from '../work/workStore';
import { plannerStore } from './plannerStore';

/** How long a read of a task's list is shared between the lists of the page: they mount together, the reads are one. */
const SHARE_MS = 5000;
const reads = new Map<string, { at: number; version: string; read: Promise<Task[]> }>();

/** Every open task of a dossier (`dossierId`) or of the inbox ('') — the subtasks of a listed task among them, flat. */
function readList(dossierId: string, version: string): Promise<Task[]> {
  const shared = reads.get(dossierId);
  if (shared && shared.version === version && Date.now() - shared.at < SHARE_MS) return shared.read;
  const read = taskService.list(dossierId ? 'dossier' : 'inbox', dossierId || undefined).then((answer) => answer.tasks);
  const mine = { at: Date.now(), version, read };
  reads.set(dossierId, mine);
  // A failed read is not kept for the next list to find.
  read.catch(() => { if (reads.get(dossierId) === mine) reads.delete(dossierId); });
  return read;
}

/** Forgets what the lists have read (a test starts from nothing; a sign-out leaves nobody's tasks behind). */
export function forgetSubtaskReads(): void {
  reads.clear();
}

const NONE: ReadonlyMap<string, Task[]> = new Map();

/**
 * The open subtasks of the tasks a dated list shows, which that list does not carry. «Oggi» and «Prossimi giorni» answer the
 * tasks whose own day falls in them (`view=today`, `view=upcoming`), and a subtask has a day of its own only when one was
 * written: the usual one has none, so a task whose subtasks were all undated looked like a task with none, until its sheet
 * was opened (it reads the task's own list). The same for «Senza data», which lists the top-level tasks alone. The subtasks
 * are read from the list each parent belongs to — its dossier's, or the inbox — once per list for the whole page, and again
 * after every write. A subtask the list already has is not read twice; a read that fails is logged by its status and leaves
 * the list as the view gave it.
 *
 * Returns the missing subtasks by their parent's id, and `wrap`, which adds to a view's `Optimistic` the hiding of a row the
 * view does not own (a tick or a trash on one of these hides it while the write travels).
 */
export function useMissingSubtasks(parents: readonly Task[], enabled: boolean) {
  const plannerVersion = plannerStore((s) => s.version);
  const workVersion = workStore((s) => s.version);
  const version = `${plannerVersion}:${workVersion}`;
  const { hidden, wrap, reset } = useHiddenRows();
  const [found, setFound] = useState<Task[]>([]);
  // The parents by id and by list, and the same as one string: a new array of the same tasks does not read again.
  const lists = new Map<string, Set<string>>();
  for (const task of parents) {
    if (!task.parentId) lists.set(task.dossierId ?? '', (lists.get(task.dossierId ?? '') ?? new Set()).add(task.id));
  }
  const key = `${version}|${[...lists].map(([list, ids]) => `${list}:${[...ids].sort().join(',')}`).sort().join(';')}`;
  const wanted = useRef(lists);
  useEffect(() => {
    wanted.current = lists;
  });

  useEffect(() => {
    if (!enabled || wanted.current.size === 0) return undefined;
    let live = true;
    // Only the subtasks with no day of their own: one with a day is listed by the views on that day, and under its parent
    // too it would be on the page twice (the review of #150: a subtask late yesterday under a parent due today).
    const undated = (task: Task, ids: Set<string>) => task.parentId !== null && ids.has(task.parentId) && !task.plannedDate && !task.dueDate;
    // One list that cannot be read (a dossier gone) leaves the others' subtasks in place.
    void Promise.allSettled([...wanted.current].map(([list, ids]) => readList(list, version).then((tasks) => tasks.filter((task) => undated(task, ids))))).then(
      (results) => {
        if (!live) return;
        for (const result of results) {
          // Logged by its status alone: the request carries no title, and the answer is not read.
          if (result.status === 'rejected') console.warn('[planner] the subtasks could not be read', (result.reason as { status?: number } | null)?.status ?? 'no answer');
        }
        setFound(results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])));
        reset();
      },
    );
    return () => {
      live = false;
    };
    // `key` says which parents and which write counter; the parents themselves are read from `wanted`.
  }, [enabled, key, version, reset]);

  const subtasks = useMemo(() => {
    if (!enabled || found.length === 0) return NONE;
    const byParent = new Map<string, Task[]>();
    for (const task of found) {
      if (task.parentId === null || hidden.has(task.id)) continue;
      byParent.set(task.parentId, [...(byParent.get(task.parentId) ?? []), task]);
    }
    return byParent;
  }, [enabled, found, hidden]);
  return { subtasks, wrap };
}

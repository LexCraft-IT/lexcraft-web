import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { spring } from '../../../lib/motion';
import { FOCUS_RING } from '../studia/progress/tokens';
import type { Task } from '../../../types/tasks';
import { blockHeading, countdown } from './taskDates';
import { followersOf, plannerDayOf } from './weekPlanner';

/**
 * «Planner» of «Settimana / Prossimi giorni» (pattern Talmo, reimplemented from scratch: a
 * weekly drag planner whose followers move together, with an undo toast — Talmo is a paid
 * template, no code or layout copied). Seven day columns over the tasks the view already
 * read; dragging a card to another day reschedules its planned day (never the deadline),
 * its open subtasks following by the same days (`weekPlanner.ts`, `rescheduleWithUndo`).
 * The drag is never the only way: every card carries «giorno prima / giorno dopo» buttons,
 * so keyboard and VoiceOver move it too, and the move is announced. Cards travel on the
 * Pietra spring; under reduced motion they are simply there. Subtasks are not cards of
 * their own here — they follow their parent, and the card says how many.
 */
export function WeekPlanner({
  tasks,
  today,
  days,
  onReschedule,
}: {
  tasks: readonly Task[];
  today: string;
  days: readonly string[];
  onReschedule: (task: Task, targetDay: string) => void;
}) {
  const still = useReducedMotion() ?? false;
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const roots = tasks.filter((task) => !task.parentId && plannerDayOf(task) !== null && days.includes(plannerDayOf(task)!));

  const move = (task: Task, targetDay: string) => {
    setSaid(`«${task.title}» spostato a ${blockHeading(targetDay, today).toLowerCase()}`);
    onReschedule(task, targetDay);
  };

  return (
    <div>
      <p aria-live="polite" className="sr-only">{said}</p>
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-224 grid-cols-7 gap-2">
          {days.map((day) => {
            const listed = roots.filter((task) => plannerDayOf(task) === day);
            return (
              <section
                key={day}
                aria-label={blockHeading(day, today)}
                onDragOver={(event) => {
                  if (!dragging) return;
                  event.preventDefault();
                  setOver(day);
                }}
                onDragLeave={() => setOver((current) => (current === day ? null : current))}
                onDrop={(event) => {
                  event.preventDefault();
                  const task = roots.find((candidate) => candidate.id === dragging);
                  setDragging(null);
                  setOver(null);
                  if (task && plannerDayOf(task) !== day) move(task, day);
                }}
                className={cn(
                  'min-h-32 rounded-lg border border-slate-200 bg-slate-50 p-2 transition-colors dark:border-slate-800 dark:bg-slate-950/40',
                  over === day && dragging !== null && 'border-slate-900 bg-slate-100 dark:border-slate-50 dark:bg-slate-900',
                  day === today && 'border-slate-400 dark:border-slate-600',
                )}
              >
                <h3 className={cn('px-1 text-xs font-semibold text-slate-700 dark:text-slate-300', day === today && 'text-slate-900 dark:text-slate-50')}>
                  {blockHeading(day, today)}
                </h3>
                <ul className="mt-2 space-y-2">
                  {listed.map((task) => {
                    const followers = followersOf(tasks, task.id).filter((follower) => follower.plannedDate !== null).length;
                    const index = days.indexOf(day);
                    return (
                      <motion.li
                        key={task.id}
                        layout={!still}
                        transition={still ? { duration: 0 } : spring.snappy}
                        draggable
                        onDragStart={() => setDragging(task.id)}
                        onDragEnd={() => {
                          setDragging(null);
                          setOver(null);
                        }}
                        className={cn(
                          'rounded-md border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-800 dark:bg-slate-900',
                          dragging === task.id && 'opacity-50',
                        )}
                      >
                        <p className="flex items-start gap-1 text-sm font-medium text-slate-900 dark:text-slate-50">
                          <GripVertical size={14} aria-hidden className="mt-0.5 shrink-0 cursor-grab text-slate-400" />
                          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{task.title}</span>
                        </p>
                        {task.dueDate !== null && (
                          <p className="mt-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
                            Termine: {countdown(task.dueDate, today).text}
                          </p>
                        )}
                        {followers > 0 && (
                          <p className="mt-0.5 pl-5 text-xs text-slate-600 dark:text-slate-400">
                            {followers === 1 ? '1 sottocompito segue' : `${followers} sottocompiti seguono`}
                          </p>
                        )}
                        <p className="mt-1.5 flex gap-1 pl-5">
                          {/* bare-button: the card's own day steppers, the keyboard way to drag. */}
                          <button
                            type="button"
                            disabled={index === 0}
                            aria-label={`Sposta «${task.title}» al giorno prima`}
                            onClick={() => move(task, days[index - 1])}
                            className={cn('inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800', FOCUS_RING)}
                          >
                            <ChevronLeft size={16} aria-hidden />
                          </button>
                          <button
                            type="button"
                            disabled={index === days.length - 1}
                            aria-label={`Sposta «${task.title}» al giorno dopo`}
                            onClick={() => move(task, days[index + 1])}
                            className={cn('inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800', FOCUS_RING)}
                          >
                            <ChevronRight size={16} aria-hidden />
                          </button>
                        </p>
                      </motion.li>
                    );
                  })}
                </ul>
                {listed.length === 0 && <p className="mt-2 px-1 text-xs text-slate-500 dark:text-slate-500">Niente</p>}
              </section>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Trascina una scheda su un altro giorno, o usa le frecce sulla scheda: si sposta il giorno pianificato, mai il termine.
      </p>
    </div>
  );
}


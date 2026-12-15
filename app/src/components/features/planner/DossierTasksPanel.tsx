import { useState } from 'react';
import { Upload } from 'lucide-react';
import { todayInRome } from '../../../utils/dateUtils';
import { IconButton } from '../../ui/IconButton';
import { Tooltip } from '../../ui/Tooltip';
import { BLOCK_HEADING, TILE } from '../studia/progress/tokens';
import { cn } from '../../../lib/utils';
import { QuickAddField } from './QuickAddField';
import { TaskList } from './TaskList';
import { TaskSheetScope } from './TaskSheetScope';
import { TodoistImport } from './TodoistImport';
import { MENU_TRIGGER } from './plannerStyles';
import { QUADRO_HEADING } from '../work/workStyles';
import { TaskListSkeleton, TaskViewError, TruncatedNote } from './TaskViewStates';
import { useTaskView } from './useTaskView';

/**
 * «Compiti» on a dossier's page (the planner's row 13): the dossier's open tasks, with the quick add, the dossier
 * already chosen. The rows do not repeat the dossier's name. Nothing here touches the dossier's entries. Its icon button is
 * «Importa da Todoist (CSV)», which opens a space under the heading (LC80). `quadro`: the panel is a block of a
 * practice's «Quadro» (R9) — no box of its own, the Quadro's heading, and it is «Da fare».
 */
export function DossierTasksPanel({ dossierId, quadro = false }: { dossierId: string; quadro?: boolean }) {
  const state = useTaskView('dossier', dossierId);
  const today = state.answer?.today ?? todayInRome();
  const tasks = state.answer?.tasks ?? [];
  // The dossier the import space is open for: another dossier on the same panel opens closed.
  const [importingFor, setImportingFor] = useState<string | null>(null);
  const importId = `todoist-import-${dossierId}`;
  return (
    <section aria-labelledby="dossier-tasks-heading" className={cn('min-w-0 space-y-3', quadro ? '' : cn(TILE, 'mb-6 p-3 md:p-4'))}>
      <div className="flex items-center justify-between gap-2">
        <h3 id="dossier-tasks-heading" tabIndex={-1} data-focus-fallback className={cn(quadro ? QUADRO_HEADING : BLOCK_HEADING, 'focus-visible:outline-none')}>
          {quadro ? 'Da fare' : 'Compiti'}
          {tasks.length > 0 && (
            <span className="ml-2 font-sans text-sm font-normal text-slate-600 dark:text-slate-400">
              <span className="sr-only">, </span>
              {tasks.length}
              <span className="sr-only">{tasks.length === 1 ? ' compito' : ' compiti'}</span>
            </span>
          )}
        </h3>
        {/* One command: an icon button, not a «⋯» menu. */}
        <Tooltip content="Importa da Todoist (CSV)">
          <IconButton
            aria-label="Importa da Todoist (CSV)"
            aria-expanded={importingFor === dossierId}
            aria-controls={importId}
            icon={<Upload aria-hidden />}
            onClick={() => setImportingFor(importingFor === dossierId ? null : dossierId)}
            className={MENU_TRIGGER}
          />
        </Tooltip>
      </div>
      {/* Keyed on the dossier, so another dossier opens them fresh; each its own key, siblings as they are. */}
      <TodoistImport key={`import-${dossierId}`} id={importId} open={importingFor === dossierId} onClose={() => setImportingFor(null)} dossierId={dossierId} today={today} />
      <QuickAddField key={`add-${dossierId}`} view="dossier" today={today} defaults={{ dossierId }} dossierLocked />
      <div aria-busy={state.status === 'loading'}>
        {state.status === 'error' && <TaskViewError onRetry={state.reload} />}
        {state.answer === null ? (
          state.status === 'loading' && <TaskListSkeleton rows={2} />
        ) : (
          // Mounted on an empty list too: a sheet open on the last task stays open when it moves to another dossier.
          <TaskSheetScope tasks={tasks} today={today} optimistic={state.optimistic}>
            {tasks.length === 0 ? (
              <p className="px-1 text-sm text-slate-600 dark:text-slate-400">Nessun compito in questa pratica.</p>
            ) : (
              <TaskList label="Compiti della pratica" tasks={tasks} today={today} optimistic={state.optimistic} showDossier={false} />
            )}
          </TaskSheetScope>
        )}
        {state.answer?.truncated && <TruncatedNote />}
      </div>
    </section>
  );
}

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
import { TaskListSkeleton, TaskViewError, TruncatedNote } from './TaskViewStates';
import { useTaskView } from './useTaskView';
import { workStore } from '../work/workStore';

/**
 * «Compiti» on a dossier's page (the planner's row 13): the dossier's open tasks, with the quick add, the dossier
 * already chosen. The rows do not repeat the dossier's name. Nothing here touches the dossier's entries. Its icon button is
 * «Importa da Todoist (CSV)», which opens a space under the heading (LC80).
 */
export function DossierTasksPanel({ dossierId }: { dossierId: string }) {
  // Where Work is (the desktop app) the practice's page has its one entry, «Nuovo impegno», and this is the one list of its impegni.
  const withWork = workStore((state) => state.gate.state === 'present');
  const entry = !withWork;
  const heading = withWork ? 'Impegni' : 'Compiti';
  const state = useTaskView('dossier', dossierId);
  const today = state.answer?.today ?? todayInRome();
  const tasks = state.answer?.tasks ?? [];
  // The dossier the import space is open for: another dossier on the same panel opens closed.
  const [importingFor, setImportingFor] = useState<string | null>(null);
  const importId = `todoist-import-${dossierId}`;
  return (
    <section aria-labelledby="dossier-tasks-heading" className={cn(TILE, 'mb-6 min-w-0 space-y-3 p-3 md:p-4')}>
      <div className="flex items-center justify-between gap-2">
        <h3 id="dossier-tasks-heading" tabIndex={-1} data-focus-fallback className={cn(BLOCK_HEADING, 'focus-visible:outline-none')}>
          {heading}
          {tasks.length > 0 && (
            <span className="ml-2 font-sans text-sm font-normal text-slate-600 dark:text-slate-400">
              <span className="sr-only">, </span>
              {tasks.length}
              <span className="sr-only">{heading === 'Compiti' ? (tasks.length === 1 ? ' compito' : ' compiti') : tasks.length === 1 ? ' impegno' : ' impegni'}</span>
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
      {entry && <QuickAddField key={`add-${dossierId}`} view="dossier" today={today} defaults={{ dossierId }} dossierLocked />}
      <div aria-busy={state.status === 'loading'}>
        {state.status === 'error' && <TaskViewError onRetry={state.reload} />}
        {state.answer === null ? (
          state.status === 'loading' && <TaskListSkeleton rows={2} />
        ) : (
          // Mounted on an empty list too: a sheet open on the last task stays open when it moves to another dossier.
          <TaskSheetScope tasks={tasks} today={today} optimistic={state.optimistic}>
            {tasks.length === 0 ? (
              <p className="px-1 text-sm text-slate-600 dark:text-slate-400">{heading === 'Compiti' ? 'Nessun compito in questa pratica.' : 'Nessun impegno in questa pratica.'}</p>
            ) : (
              <TaskList label={heading === 'Compiti' ? 'Compiti della pratica' : 'Impegni della pratica'} tasks={tasks} today={today} optimistic={state.optimistic} showDossier={false} />
            )}
          </TaskSheetScope>
        )}
        {state.answer?.truncated && <TruncatedNote />}
      </div>
    </section>
  );
}

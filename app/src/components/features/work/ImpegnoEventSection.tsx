import { useState } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { workService } from '../../../services/workService';
import type { TaskPriority } from '../../../types/tasks';
import type { WorkEvent } from '../../../types/work';
import { parseLabels } from '../planner/taskDraft';
import { PRIORITY_LABEL } from '../planner/taskDates';
import { plannerStore } from '../planner/plannerStore';
import { ImpegnoResponsible } from './impegni/ImpegnoResponsible';
import { impegnoFailure } from './impegni/impegniUi';
import { MUTED, SECTION } from './WorkRegisterParts';
import { workChanged } from './workStore';
import { useReportDirty } from './WorkDirtyGuard';

/**
 * The impegno side of a hearing, a term or a check: who answers for it, its priority and its labels, saved through
 * `PATCH /work/impegni/:taskId` (the event's own fields are the register's, below). The date is never sent from here: it is the
 * event's, and the core refuses it from the impegno (409), so the sheet says where to change it. A refusal is shown in the
 * server's words; a stale one says the sheet was read again.
 */
export function ImpegnoEventSection({ event }: { event: WorkEvent }) {
  const impegno = event.impegno;
  const [labels, setLabels] = useState(() => impegno?.labels.join(', ') ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useReportDirty(!!impegno && parseLabels(labels).join('\u0000') !== impegno.labels.join('\u0000'));
  if (!impegno) return null;
  const save = async (patch: { responsibleMemberId?: string | null; priority?: TaskPriority; labels?: string[] }) => {
    setBusy(true);
    setError(null);
    try {
      await workService.updateImpegno(impegno.id, patch);
      workChanged();
      plannerStore.getState().changed();
    } catch (failure) {
      setError(impegnoFailure(failure, 'Non riesco a salvare l’impegno. Riprova.'));
      workChanged();
    } finally {
      setBusy(false);
    }
  };
  const labelsChanged = parseLabels(labels).join('\u0000') !== impegno.labels.join('\u0000');
  return (
    <section aria-label="Impegno" className={cn('grid gap-3', SECTION)}>
      <h3 className={cn('text-xs font-semibold', MUTED)}>Impegno</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <ImpegnoResponsible value={event.responsible?.id ?? null} disabled={busy} onChange={(memberId) => void save({ responsibleMemberId: memberId })} />
        <Select
          size="lg"
          label="Priorità"
          value={String(impegno.priority)}
          disabled={busy}
          onChange={(e) => void save({ priority: Number(e.target.value) as TaskPriority })}
        >
          {([1, 2, 3, 4] as TaskPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
        </Select>
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (labelsChanged) void save({ labels: parseLabels(labels) });
        }}
      >
        <div className="min-w-[12rem] flex-1">
          <Input label="Etichette" value={labels} onChange={(e) => setLabels(e.target.value)} helperText="Separate da virgole." autoComplete="off" />
        </div>
        <Button type="submit" size="lg" variant="secondary" disabled={busy || !labelsChanged}>Salva le etichette</Button>
      </form>
      <p className={cn('text-sm', MUTED)}>La data è quella dell’evento: per cambiarla modifica i dati dell’evento qui sotto.</p>
      {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
    </section>
  );
}

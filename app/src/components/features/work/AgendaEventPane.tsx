import { useMemo, useState } from 'react';
import { Listbox, type ListboxOption } from '../../ui/Listbox';
import { workService } from '../../../services/workService';
import type { WorkArea, WorkEvent, WorkProceeding } from '../../../types/work';
import { WorkEventNew } from './WorkEventNew';
import { usePracticeNames } from './usePracticeNames';
import { useWorkRead } from './WorkRegisterRead';
import { AREA_LABEL } from './workLabels';
import { MUTED } from './WorkRegisterParts';

/** What a proceeding is called where there is no code to say it: its type and court, its docket number. */
function proceedingName(proceeding: WorkProceeding, index: number): string {
  const parts = [proceeding.type, proceeding.court, proceeding.docketNumber].filter((part): part is string => Boolean(part?.trim()));
  return parts.length > 0 ? parts.join(' · ') : `Procedimento ${index + 1}`;
}

/**
 * «Udienza o termine» in the one window for a new item (`TaskDialog`, Luca 4 Dec 2026: one way to create): where it
 * goes first — the kind of activity (judicial, out of court, enforcement, insolvency: it narrows the practices), the
 * practice by its name, the proceeding — then `WorkEventNew`'s own form: title, kind (hearing, term, check), the date by
 * hand or computed by a rule of the catalogue, shown before saving. The code of a practice or a proceeding is never
 * said. Where a practice has one proceeding it is chosen; where it has none the window says so.
 */
export function AgendaEventPane({ onClose, onCreated, title = '' }: { onClose: () => void; onCreated: (event: WorkEvent) => void; title?: string }) {
  const [area, setArea] = useState<WorkArea | ''>('');
  const [practice, setPractice] = useState('');
  const [proceeding, setProceeding] = useState('');
  const names = usePracticeNames();
  const practices = useWorkRead(() => workService.listPractices({ ...(area ? { area } : {}) }), `pane-practices:${area}`);
  const proceedings = useWorkRead(() => (practice ? workService.listProceedings({ practice }) : Promise.resolve([] as WorkProceeding[])), `pane-proceedings:${practice}`);
  const events = useWorkRead(() => (practice ? workService.listEvents({ practice }) : Promise.resolve([] as WorkEvent[])), `pane-events:${practice}`);

  const practiceOptions = useMemo<ListboxOption[]>(
    () => [{ value: '', label: 'Scegli la pratica' }, ...(practices.data ?? []).map((p) => ({ value: p.code, label: names.name(p.code) }))],
    [practices.data, names],
  );
  const list = proceedings.data ?? [];
  const procOptions: ListboxOption[] = [{ value: '', label: 'Scegli il procedimento' }, ...list.map((p, index) => ({ value: p.code, label: proceedingName(p, index) }))];
  // The only proceeding of a practice is the one chosen; one chosen for another practice is not this one's.
  const chosen = list.find((p) => p.code === proceeding) ?? (list.length === 1 ? list[0] : undefined);
  const areaOptions: ListboxOption[] = [{ value: '', label: 'Ogni attività' }, ...(Object.entries(AREA_LABEL) as Array<[WorkArea, string]>).map(([value, label]) => ({ value, label }))];

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Listbox label="Attività" value={area} onChange={(next) => { setArea(next as WorkArea | ''); setPractice(''); setProceeding(''); }} options={areaOptions} />
        <Listbox label="Pratica" value={practice} onChange={(next) => { setPractice(next); setProceeding(''); }} options={practiceOptions} />
        <Listbox label="Procedimento" value={chosen?.code ?? ''} onChange={setProceeding} options={procOptions} disabled={!practice || list.length === 0} />
      </div>
      {practices.data !== null && practices.data.length === 0 && <p className={`text-sm ${MUTED}`}>Nessuna pratica{area ? ` di questa attività` : ''}: l’evento sta in un procedimento di una pratica.</p>}
      {practice && proceedings.data !== null && list.length === 0 && <p className={`text-sm ${MUTED}`}>Questa pratica non ha ancora procedimenti: aggiungine uno dalla sua pagina.</p>}
      {chosen && (
        <WorkEventNew key={chosen.code} proceeding={chosen} practiceEvents={events.data ?? []} onClose={onClose} onCreated={onCreated} initialTitle={title} />
      )}
    </div>
  );
}

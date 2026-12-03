import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { WireConfirm } from '../../ui/wireConfirm/WireConfirm';
import { workService } from '../../../services/workService';
import { WORK_LISTS, type ListItemInput, type WorkArea, type WorkListItem, type WorkListName } from '../../../types/work';
import { AREA_LABEL, LIST_LABEL } from './workLabels';
import { PersonalMark } from './PersonalMark';
import { listProblem } from './WorkSettingsChecks';
import { patchAt, useDraft, useLoad, useWrite } from './WorkSettingsHooks';
import { Live, SubHeading } from './WorkSettingsKit';

const AREAS = Object.keys(AREA_LABEL) as WorkArea[];

function WorkListEditor({ list, onDirty }: { list: WorkListName; onDirty: (dirty: boolean) => void }) {
  const { data, error } = useLoad(() => workService.list(list));
  const { draft, setDraft, dirty, reseed } = useDraft<WorkListItem>(data);
  const { note, busy, run, clear } = useWrite(reseed);
  const [problem, setProblem] = useState<string | null>(null);
  // Tells the panel whether rows are unsaved, so it asks before another list drops them.
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  const withArea = list === 'proceeding_types';

  const move = (i: number, by: -1 | 1) => {
    const next = [...draft];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setDraft(next);
  };
  function save() {
    const bad = listProblem(draft);
    setProblem(bad);
    if (bad) return;
    const items: ListItemInput[] = draft.map((r) => ({
      ...(r.id ? { id: r.id, version: r.version } : {}),
      value: r.value.trim(),
      ...(withArea && r.extra?.area ? { extra: { area: r.extra.area } } : {}),
    }));
    void run(() => workService.putList(list, items), 'Elenco salvato.');
  }

  return (
    <div className="grid gap-3">
      <div>
        <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={() => { setDraft([...draft, { id: '', list, value: '', position: draft.length, extra: null, version: 0 }]); clear(); }}>Aggiungi una voce</Button>
      </div>
      {data && draft.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">L’elenco è vuoto. I valori sono suggerimenti: puoi scrivere una pratica anche senza.</p>}
      <ul className="grid gap-2">
        {draft.map((row, i) => (
          <li key={row.id || `new-${i}`} className="flex flex-wrap items-end gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
            <div className="min-w-48 flex-1">
              <Input label={`Voce ${i + 1}`} value={row.value} onChange={(e) => setDraft(patchAt(draft, i, { value: e.target.value }))} />
            </div>
            {withArea && (
              <div className="min-w-44">
                <Select size="lg" label="Area" value={row.extra?.area ?? ''} onChange={(e) => setDraft(patchAt(draft, i, { extra: e.target.value ? { area: e.target.value as WorkArea } : null }))}>
                  <option value="">Non indicata</option>
                  {AREAS.map((a) => <option key={a} value={a}>{AREA_LABEL[a]}</option>)}
                </Select>
              </div>
            )}
            <Button variant="quiet" size="lg" disabled={i === 0} icon={<ArrowUp size={16} aria-hidden />} aria-label={`Sposta in alto la voce ${i + 1}`} onClick={() => move(i, -1)}>{''}</Button>
            <Button variant="quiet" size="lg" disabled={i === draft.length - 1} icon={<ArrowDown size={16} aria-hidden />} aria-label={`Sposta in basso la voce ${i + 1}`} onClick={() => move(i, 1)}>{''}</Button>
            <Button variant="quiet" size="lg" icon={<Trash2 size={16} aria-hidden />} aria-label={`Togli la voce ${i + 1}`} onClick={() => setDraft(draft.filter((_, j) => j !== i))}>Togli</Button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={!dirty} loading={busy} onClick={save}>Salva l’elenco</Button>
        {dirty && <span className="text-sm text-slate-600 dark:text-slate-400">Modifiche non salvate.</span>}
      </div>
      <Live note={note} error={problem ?? error} />
    </div>
  );
}

/** «Liste dello studio»: one list at a time, chosen in the select and kept in the address by the parent. */
export function WorkListsPanel({ list, onList }: { list: WorkListName; onList: (list: WorkListName) => void }) {
  const [unsaved, setUnsaved] = useState(false);
  const [ask, setAsk] = useState<{ list: WorkListName; origin: HTMLElement | null } | null>(null);
  return (
    <section className="grid gap-3" aria-labelledby="work-settings-sub">
      <SubHeading id="work-settings-sub">Liste dello studio</SubHeading>
      <div className="max-w-xs">
        <Select
          size="lg"
          label="Elenco"
          value={list}
          onChange={(e) => (unsaved ? setAsk({ list: e.target.value as WorkListName, origin: e.currentTarget }) : onList(e.target.value as WorkListName))}
        >
          {WORK_LISTS.map((l) => <option key={l} value={l}>{LIST_LABEL[l]}</option>)}
        </Select>
      </div>
      {list === 'persons' && <p className="text-sm text-slate-600 dark:text-slate-400">Nomi di persone <PersonalMark model="WorkListItem" field="value" /></p>}
      <WorkListEditor key={list} list={list} onDirty={setUnsaved} />
      <WireConfirm
        open={ask !== null}
        variant="danger"
        title="Lasciare questo elenco?"
        message="Le modifiche non salvate di questo elenco andranno perse."
        confirmLabel="Lascia l’elenco"
        cancelLabel="Resta qui"
        origin={ask?.origin ?? null}
        onConfirm={() => {
          if (ask) onList(ask.list);
          setAsk(null);
        }}
        onCancel={() => setAsk(null)}
      />
    </section>
  );
}

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { workService } from '../../../../services/workService';
import type { WorkGroup, WorkMember } from '../../../../types/work';
import { useDraft } from '../WorkSettingsHooks';
import { Live, SubHeading } from '../WorkSettingsKit';
import { putGroups } from './studioApi';
import { useStudioWrite } from './useStudioWrite';

/**
 * The groups, written as a whole (`PUT /groups`): a group without an id is new, one taken out goes to the trash unless a
 * practice is visible only to it (409 `group_in_use`). The members of a group are chosen from those still in the firm.
 */
export function StudioGroups({ groups, members }: { groups: WorkGroup[]; members: WorkMember[] }) {
  const { draft, setDraft, dirty, reseed, withUnseen } = useDraft<WorkGroup>(groups);
  const write = useStudioWrite();
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const choosable = members.filter((m) => m.state !== 'left');
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? 'persona non più nell’elenco';

  const change = (i: number, patch: Partial<WorkGroup>) => setDraft(draft.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const toggle = (i: number, memberId: string) => {
    const has = draft[i].members.includes(memberId);
    change(i, { members: has ? draft[i].members.filter((id) => id !== memberId) : [...draft[i].members, memberId] });
  };

  function save() {
    const names = draft.map((g) => g.name.trim().toLowerCase());
    const bad = names.some((n) => n === '') ? 'Ogni gruppo ha bisogno di un nome.' : new Set(names).size !== names.length ? 'Due gruppi hanno lo stesso nome.' : null;
    setProblem(bad);
    if (bad) return;
    setSaved(false);
    void write.run(async () => putGroups(withUnseen(await workService.groups()).map((g) => ({ ...(g.id ? { id: g.id, version: g.version } : {}), name: g.name.trim(), members: g.members }))), 'I gruppi non sono stati salvati.').then((r) => {
      // Its rows carry versions that are no longer the server's: the next read replaces them.
      if (r.ok || r.stale) reseed();
      setSaved(r.ok);
    });
  }

  return (
    <section className="grid gap-3" aria-labelledby="studio-groups-h">
      <SubHeading id="studio-groups-h" hint="Un gruppo riunisce alcune persone, per esempio per decidere chi vede una pratica.">Gruppi</SubHeading>
      <div>
        <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={() => { setDraft([...draft, { id: '', name: '', members: [], version: 0 }]); setProblem(null); }}>Nuovo gruppo</Button>
      </div>
      {draft.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Nessun gruppo.</p>}
      <ul className="grid gap-3">
        {draft.map((g, i) => (
          <li key={g.id || `new-${i}`} className="grid gap-2 rounded-lg border border-slate-300 p-3 dark:border-slate-700">
            <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,20rem)_auto]">
              <Input label="Nome del gruppo" value={g.name} maxLength={200} onChange={(e) => change(i, { name: e.target.value })} />
              <Button variant="quiet" size="lg" icon={<Trash2 size={16} aria-hidden />} aria-label={`Togli il gruppo ${g.name || i + 1}`} onClick={() => setDraft(draft.filter((_, j) => j !== i))}>Togli</Button>
            </div>
            <fieldset className="grid gap-1">
              <legend className="mb-1 text-sm font-medium text-ink-900 dark:text-ink-50">Persone del gruppo</legend>
              {choosable.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Prima aggiungi le persone dello studio.</p>}
              <div className="grid gap-1 sm:grid-cols-2">
                {choosable.map((m) => (
                  <label key={m.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-900 dark:text-ink-50">
                    <input type="checkbox" className="size-5" checked={g.members.includes(m.id)} onChange={() => toggle(i, m.id)} />
                    {m.name}
                  </label>
                ))}
                {g.members.filter((id) => !choosable.some((m) => m.id === id)).map((id) => (
                  <span key={id} className="flex min-h-11 items-center text-sm text-slate-600 dark:text-slate-400">{nameOf(id)} (uscita)</span>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={!dirty} loading={write.busy} onClick={save}>Salva i gruppi</Button>
        {dirty && <span className="text-sm text-slate-600 dark:text-slate-400">Modifiche non salvate.</span>}
      </div>
      <Live note={saved ? { kind: 'ok', text: 'Gruppi salvati.' } : null} error={problem ?? write.error} />
    </section>
  );
}

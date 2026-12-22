import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import { workService } from '../../../services/workService';
import type { EventType, TaskTemplateInput, WorkTaskTemplate } from '../../../types/work';
import { EVENT_TYPE_LABEL } from './workLabels';
import { templateProblem } from './WorkSettingsChecks';
import { patchAt, useDraft, useLoad, useWrite } from './WorkSettingsHooks';
import { Live, LoadState, SubHeading } from './WorkSettingsKit';

const EVENT_TYPES = Object.keys(EVENT_TYPE_LABEL) as EventType[];
const lines = (rows: string[]) => rows.join('\n');
const parseLines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

/**
 * «Modelli di compito»: for an event type or for one rule, a task proposed some days before the event's date, with its
 * subtasks. The lawyer confirms each proposal on the event; nothing is created by itself.
 */
export function WorkTemplatesPanel() {
  const { data, error, reload } = useLoad(() => workService.taskTemplates());
  const rules = useLoad(() => workService.listRules());
  const { draft, setDraft, dirty, reseed, withUnseen } = useDraft<WorkTaskTemplate>(data);
  const { note, busy, run, clear } = useWrite(reseed);
  const [problem, setProblem] = useState<string | null>(null);
  // A template for a rule needs the rule: with the rules not read (or none) its code is '' and the server would refuse it.
  const noRule = draft.some((r) => r.ruleCode === '');

  function save() {
    const bad = templateProblem(draft);
    setProblem(bad);
    if (bad) return;
    const templates = (rows: WorkTaskTemplate[]): TaskTemplateInput[] => rows.map((r) => ({
      ...(r.id ? { id: r.id, version: r.version } : {}),
      eventType: r.eventType, ruleCode: r.ruleCode, title: r.title.trim(), daysBefore: r.daysBefore, subtasks: r.subtasks,
    }));
    void run(async () => workService.putTaskTemplates(templates(withUnseen(await workService.taskTemplates()))), 'Modelli salvati.');
  }

  return (
    <section className="grid gap-3" aria-labelledby="work-settings-sub">
      <SubHeading id="work-settings-sub">Modelli di compito</SubHeading>
      <div>
        <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={() => { setDraft([...draft, { id: '', eventType: 'deadline', ruleCode: null, title: '', daysBefore: 0, subtasks: [], version: 0 }]); clear(); }}>Aggiungi un modello</Button>
      </div>
      {data && draft.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Nessun modello di compito.</p>}
      <ul className="grid gap-4">
        {draft.map((row, i) => (
          <li key={row.id || `new-${i}`} className="grid gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="grid gap-2 sm:grid-cols-3">
              <Select size="lg" label="Vale per" value={row.ruleCode !== null ? 'rule' : 'type'}
                onChange={(e) => setDraft(patchAt(draft, i, e.target.value === 'rule' ? { eventType: null, ruleCode: rules.data?.[0]?.code ?? '' } : { eventType: 'deadline', ruleCode: null }))}>
                <option value="type">Un tipo di evento</option>
                <option value="rule">Una regola</option>
              </Select>
              {row.ruleCode !== null ? (
                <Select size="lg" label="Regola" value={row.ruleCode} onChange={(e) => setDraft(patchAt(draft, i, { ruleCode: e.target.value }))}>
                  {row.ruleCode === '' && <option value="">Scegli la regola</option>}
                  {rules.data?.map((r) => <option key={r.code} value={r.code}>{r.code}</option>)}
                </Select>
              ) : (
                <Select size="lg" label="Tipo di evento" value={row.eventType ?? 'deadline'} onChange={(e) => setDraft(patchAt(draft, i, { eventType: e.target.value as EventType }))}>
                  {EVENT_TYPES.map((t) => <option key={t} value={t}>{EVENT_TYPE_LABEL[t]}</option>)}
                </Select>
              )}
              <Input label="Giorni prima" inputMode="numeric" value={String(row.daysBefore)}
                onChange={(e) => setDraft(patchAt(draft, i, { daysBefore: e.target.value.trim() === '' ? Number.NaN : Number(e.target.value) }))} />
            </div>
            <Input label="Titolo del compito" value={row.title} onChange={(e) => setDraft(patchAt(draft, i, { title: e.target.value }))} />
            {/* Uncontrolled, keyed by the saved version: typing a new line must not be eaten, a fresh read must show fresh text. */}
            <Textarea key={`${row.id}-${row.version}-${i}`} label="Sottocompiti (uno per riga)" rows={3} defaultValue={lines(row.subtasks)}
              onChange={(e) => setDraft(patchAt(draft, i, { subtasks: parseLines(e.target.value) }))} />
            <div>
              <Button variant="quiet" size="lg" icon={<Trash2 size={16} aria-hidden />} aria-label={`Togli il modello ${i + 1}`} onClick={() => { setDraft(draft.filter((_, j) => j !== i)); }}>Togli</Button>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={!dirty || noRule} loading={busy} onClick={save}>Salva i modelli</Button>
        {noRule && <span className="text-sm text-slate-600 dark:text-slate-400">Scegli la regola di ogni modello.</span>}
        {dirty && !noRule && <span className="text-sm text-slate-600 dark:text-slate-400">Modifiche non salvate.</span>}
      </div>
      <LoadState data={data} error={error} reload={reload} what="i modelli" />
      <Live note={note} error={problem} />
    </section>
  );
}

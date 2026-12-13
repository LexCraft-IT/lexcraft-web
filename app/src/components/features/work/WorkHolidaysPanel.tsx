import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { workService } from '../../../services/workService';
import type { HolidayInput, WorkHoliday } from '../../../types/work';
import { holidayProblem } from './WorkSettingsChecks';
import { patchAt, useDraft, useLoad, useWrite } from './WorkSettingsHooks';
import { Live, LoadState, SubHeading } from './WorkSettingsKit';

/**
 * «Festività e sospensione»: the firm's own days off (a court's patron saint, a closure), which the server adds to the
 * national holidays it computes itself. The feriale period (1-31 August) is not a list: each rule says whether it applies.
 */
export function WorkHolidaysPanel() {
  const { data, error, reload } = useLoad(() => workService.holidays());
  const { draft, setDraft, dirty, reseed, withUnseen } = useDraft<WorkHoliday>(data);
  const { note, busy, run, clear } = useWrite(reseed);
  const [problem, setProblem] = useState<string | null>(null);

  function add() {
    setDraft([...draft, { id: '', date: '', label: '', court: '', version: 0 }]);
    clear();
  }
  function save() {
    const bad = holidayProblem(draft);
    setProblem(bad);
    if (bad) return;
    const items = (rows: WorkHoliday[]): HolidayInput[] => rows.map((r) => (r.id ? { id: r.id, version: r.version, date: r.date, label: r.label.trim(), court: r.court.trim() } : { date: r.date, label: r.label.trim(), court: r.court.trim() }));
    void run(async () => workService.putHolidays(items(withUnseen(await workService.holidays()))), 'Giorni festivi salvati. I termini calcolati toccati sono stati ricalcolati.');
  }

  return (
    <section className="grid gap-3" aria-labelledby="work-settings-sub">
      <SubHeading id="work-settings-sub" hint="I festivi nazionali sono già nel calcolo: qui solo i giorni di chiusura dello studio.">Festività e sospensione</SubHeading>
      <div>
        <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={add}>Aggiungi un giorno</Button>
      </div>
      {data && draft.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Nessun giorno festivo dello studio.</p>}
      <ul className="grid gap-3">
        {draft.map((row, i) => (
          <li key={row.id || `new-${i}`} className="grid items-end gap-2 border-b border-slate-200 pb-3 sm:grid-cols-[10rem_1fr_1fr_auto] dark:border-slate-800">
            <Input label="Data" type="date" value={row.date} onChange={(e) => setDraft(patchAt(draft, i, { date: e.target.value }))} />
            <Input label="Etichetta" value={row.label} onChange={(e) => setDraft(patchAt(draft, i, { label: e.target.value }))} />
            <Input label="Ufficio (vuoto: tutti)" value={row.court} onChange={(e) => setDraft(patchAt(draft, i, { court: e.target.value }))} />
            <Button variant="quiet" size="lg" icon={<Trash2 size={16} aria-hidden />} aria-label={`Togli il giorno ${i + 1}`} onClick={() => setDraft(draft.filter((_, j) => j !== i))}>Togli</Button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" disabled={!dirty} loading={busy} onClick={save}>Salva</Button>
        {dirty && <span className="text-sm text-slate-600 dark:text-slate-400">Modifiche non salvate.</span>}
      </div>
      <LoadState data={data} error={error} reload={reload} what="i giorni festivi" />
      <Live note={note} error={problem} />
    </section>
  );
}

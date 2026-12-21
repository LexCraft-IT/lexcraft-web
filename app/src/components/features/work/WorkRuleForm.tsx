import { useRef, useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Switch } from '../../ui/Switch';
import { Modal } from '../../ui/Modal';
import { checkRule, DIRECTION_LABEL, POLICY_LABEL } from './WorkRuleLogic';
import { Live } from './WorkSettingsKit';
import { changedFields } from './changedFields';
import type { WriteNote } from './WorkSettingsHooks';
import type { CreateRuleInput, HolidayPolicy, RuleDirection, RuleUnit, WorkRule } from '../../../types/work';

/**
 * A new rule (no `rule`) or the edit of one. Only the fields changed since the form opened go in the PATCH, with the
 * version read last: after a conflict the panel gives the fresh rule, and a second «Salva» writes what was typed.
 */
export function WorkRuleForm({ rule, onClose, onCreate, onUpdate, busy, note }: {
  note: WriteNote | null;
  rule: WorkRule | null;
  onClose: () => void;
  onCreate: (input: CreateRuleInput) => Promise<boolean>;
  onUpdate: (code: string, patch: Partial<CreateRuleInput>, version: number) => Promise<boolean>;
  busy: boolean;
}) {
  const [opened] = useState(rule);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState(rule?.description ?? '');
  const [reference, setReference] = useState(rule?.reference ?? '');
  const [direction, setDirection] = useState<RuleDirection>(rule?.direction ?? 'forward');
  const [quantity, setQuantity] = useState(String(rule?.quantity ?? 30));
  const [unit, setUnit] = useState<RuleUnit>(rule?.unit ?? 'days');
  const [summer, setSummer] = useState(rule?.summerSuspension ?? true);
  const [policy, setPolicy] = useState<HolidayPolicy>(rule?.holidayPolicy ?? 'extend');
  const [saturday, setSaturday] = useState(rule?.saturdayIsHoliday ?? true);
  const [follows, setFollows] = useState(rule?.followsPostponement ?? false);
  const [notes, setNotes] = useState(rule?.notes ?? '');
  const firstRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<ReturnType<typeof checkRule>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = checkRule({ code: rule ? undefined : code.trim(), description, reference, quantity, unit, direction, notes });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const values = {
      description: description.trim(), reference: reference.trim() || null, direction, quantity: Number(quantity), unit,
      summerSuspension: summer, holidayPolicy: policy, saturdayIsHoliday: saturday, followsPostponement: follows, notes: notes.trim() || null,
    };
    const ok = rule
      ? await onUpdate(rule.code, changedFields<Partial<CreateRuleInput>>((opened ?? rule) as Partial<CreateRuleInput>, values), rule.version)
      : await onCreate({ code: code.trim(), ...values });
    if (ok) onClose();
  }

  const row = 'flex min-h-11 items-center justify-between gap-3 text-sm text-ink-800 dark:text-ink-100';
  return (
    <Modal isOpen onClose={onClose} initialFocusRef={firstRef} title={rule ? `Modifica la regola ${rule.code}` : 'Nuova regola'} size="lg">
      <form onSubmit={submit} className="grid gap-3" noValidate>
        {rule?.validated && (
          <p role="note" className="text-sm text-slate-700 dark:text-slate-300">
            La regola è convalidata. Se cambi direzione, quantità, unità, sospensione, giorni festivi o sabato, torna «Non convalidata» e va riconvalidata.
          </p>
        )}
        {!rule && <Input ref={firstRef} label="Codice" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} error={errors.code} helperText="Esempio: MEM183-3" autoComplete="off" />}
        <Input ref={rule ? firstRef : undefined} label="Descrizione" value={description} onChange={(e) => setDescription(e.target.value)} error={errors.description} />
        <Input label="Riferimento normativo (facoltativo)" value={reference} onChange={(e) => setReference(e.target.value)} error={errors.reference} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Select size="lg" label="Direzione" value={direction} onChange={(e) => setDirection(e.target.value as RuleDirection)}>
            {(Object.keys(DIRECTION_LABEL) as RuleDirection[]).map((d) => <option key={d} value={d}>{DIRECTION_LABEL[d]}</option>)}
          </Select>
          <Input label="Quantità" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} error={errors.quantity} />
          <Select size="lg" label="Unità" value={unit} onChange={(e) => setUnit(e.target.value as RuleUnit)} error={errors.unit}>
            <option value="days">Giorni</option>
            <option value="months">Mesi</option>
            <option value="years">Anni</option>
          </Select>
        </div>
        <Select size="lg" label="Se il termine cade in un giorno festivo" value={policy} onChange={(e) => setPolicy(e.target.value as HolidayPolicy)}>
          {(Object.keys(POLICY_LABEL) as HolidayPolicy[]).map((p) => <option key={p} value={p}>{POLICY_LABEL[p]}</option>)}
        </Select>
        <div className={row}>
          <span id="rule-summer">Sospensione feriale (1-31 agosto)</span>
          <Switch checked={summer} onCheckedChange={setSummer} aria-labelledby="rule-summer" />
        </div>
        <div className={row}>
          <span id="rule-saturday">Il sabato vale come festivo</span>
          <Switch checked={saturday} onCheckedChange={setSaturday} aria-labelledby="rule-saturday" />
        </div>
        <div className={row}>
          <span id="rule-follows">Segue il rinvio dell’udienza</span>
          <Switch checked={follows} onCheckedChange={setFollows} aria-labelledby="rule-follows" />
        </div>
        <Input label="Note (facoltative)" value={notes} onChange={(e) => setNotes(e.target.value)} error={errors.notes} />
        <Live note={note?.kind === 'error' ? note : null} />
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="lg" onClick={onClose}>Annulla</Button>
          <Button type="submit" size="lg" loading={busy}>{rule ? 'Salva la regola' : 'Crea la regola'}</Button>
        </div>
      </form>
    </Modal>
  );
}

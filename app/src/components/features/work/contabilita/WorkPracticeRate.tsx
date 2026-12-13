import { useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import { workService } from '../../../../services/workService';
import type { WorkPracticeAccounts } from '../../../../types/work';
import { cn } from '../../../../lib/utils';
import { Button } from '../../../ui/Button';
import { FormButtons, MUTED, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkWrite } from '../WorkRegisterRead';
import { eurosText, money, parseEuros } from '../addebiti/addebitiFormat';

/**
 * The practice's hourly rate, said and written where its accounts are (K5 of the acceptance test, 13 December: «Nessuna
 * tariffa scritta sulla pratica» had no way to write one). Empty means none: the time then follows its member's rate.
 */
export function WorkPracticeRate({ practice, version, accounts }: { practice: string; version: number; accounts: WorkPracticeAccounts }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const write = useWorkWrite();
  const open = () => {
    setText(accounts.rateCents === null ? '' : eurosText(accounts.rateCents));
    setInvalid(null);
    write.clear();
    setEditing(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cents = text.trim() === '' ? null : parseEuros(text);
    if (text.trim() !== '' && cents === null) {
      setInvalid('Scrivi un importo, per esempio 150,00; lascia vuoto per nessuna tariffa.');
      return;
    }
    const saved = await write.run(() => workService.updatePractice(practice, { hourlyRateCents: cents, version }), 'Non riesco a salvare la tariffa. Riprova.');
    if (saved !== undefined) setEditing(false);
  };
  if (editing) {
    return (
      <form onSubmit={submit} className="grid gap-2 sm:max-w-md" aria-label="Tariffa oraria della pratica">
        <WorkInput label="Tariffa oraria della pratica, in euro" inputMode="decimal" autoFocus value={text} onChange={(e) => setText(e.target.value)} error={invalid ?? undefined} />
        <p className={cn('text-xs', MUTED)}>Vale per le voci di tempo senza una tariffa propria, prima di quella della persona.</p>
        <WriteError message={write.error} />
        <FormButtons busy={write.busy} onCancel={() => setEditing(false)} />
      </form>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className={MUTED}>
        {accounts.rateCents !== null
          ? `Tariffa della pratica: ${money(accounts.rateCents)} l’ora.`
          : accounts.responsibleRateCents !== null
            ? `La pratica non ha una tariffa: vale quella del responsabile (${money(accounts.responsibleRateCents)} l’ora), solo per le sue ore.`
            : 'Nessuna tariffa scritta sulla pratica.'}
        {accounts.quote.amountCents !== null && ` Preventivo: ${money(accounts.quote.amountCents)}.`}
      </span>
      <Button size="lg" variant="quiet" icon={<Pencil size={16} aria-hidden />} onClick={open}>
        {accounts.rateCents === null ? 'Scrivi la tariffa' : 'Cambia la tariffa'}
      </Button>
    </div>
  );
}

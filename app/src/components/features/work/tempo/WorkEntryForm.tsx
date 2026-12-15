import { useState, type FormEvent } from 'react';
import { Select } from '../../../ui/Select';
import { workService } from '../../../../services/workService';
import type { EntryInput, EntryKind, ExpenseKind, UpdateEntryInput, WorkEntry, WorkProceeding } from '../../../../types/work';
import { todayInRome } from '../../../../utils/dateUtils';
import { cn } from '../../../../lib/utils';
import { choosableMembers, memberLabel, useWorkMembers } from '../useWorkMembers';
import { FormButtons, MUTED, PANEL, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkWrite } from '../WorkRegisterRead';
import { centsToField, duration, eurosToCents } from './tempoFormat';
import { changedFields } from '../changedFields';

/**
 * «Registra un tempo» / «Aggiungi una spesa» / «Aggiungi un compenso» on a practice, and the change of an entry. A time
 * has hours and minutes (sent as minutes), a rate of its own that may stay empty (the practice's or the member's
 * applies); an expense has an amount in euros (sent in cents) and its kind, advanced for the client or taxable (core spec
 * 2026-12-13 §2.2); a fixed fee (§2.1) has an amount, for an act, a phase or the practice. `kind` never changes after
 * creation. A refusal is shown in the server's words.
 */
export function WorkEntryForm({ practice, kind, entry, proceedings, today, onClose, onSaved }: {
  practice: string;
  kind: EntryKind;
  entry?: WorkEntry;
  proceedings: WorkProceeding[];
  today?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { members, self } = useWorkMembers();
  const { busy, error, run } = useWorkWrite();
  // The entry as the form opened on it: a change sends what differs from this, with the version read last (`entry`).
  const [opened] = useState(entry);
  const [date, setDate] = useState(entry?.date ?? today ?? todayInRome());
  const [hours, setHours] = useState(entry?.minutes ? String(Math.floor(entry.minutes / 60)) : '');
  const [mins, setMins] = useState(entry?.minutes ? String(entry.minutes % 60) : '');
  const [amount, setAmount] = useState(centsToField(entry?.amountCents));
  const [rate, setRate] = useState(centsToField(entry?.rateCents));
  const [memberId, setMemberId] = useState<string>(entry?.member?.id ?? '');
  const [proceeding, setProceeding] = useState(entry?.proceeding?.code ?? '');
  const [description, setDescription] = useState(entry?.description ?? '');
  const [billable, setBillable] = useState(entry?.billable ?? true);
  const [expenseKind, setExpenseKind] = useState<ExpenseKind>(entry?.expenseKind ?? 'exempt');
  const [problem, setProblem] = useState<string | null>(null);
  const isTime = kind === 'time';
  const who = memberId || self?.id || '';
  const whole = /^\d*$/;
  /** The duration as it will be saved, written out: «1 h 50 min». Nothing while the two fields are not whole numbers. */
  const written = whole.test(hours) && whole.test(mins) ? Number(hours || 0) * 60 + Number(mins || 0) : 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    const text = description.trim();
    if (!text) return setProblem('Scrivi che cosa è stato fatto.');
    const base = { date, description: text, billable, proceeding: proceeding || null, memberId: who || null };
    let fields: Partial<Pick<EntryInput, 'minutes' | 'amountCents' | 'rateCents' | 'expenseKind'>>;
    if (isTime) {
      if (!whole.test(hours) || !whole.test(mins)) return setProblem('Ore e minuti sono numeri interi: per 1 ora e 50 scrivi 1 e 50.');
      if (Number(mins || 0) > 59) return setProblem('I minuti sono al massimo 59: il resto va nelle ore.');
      const total = (Number(hours || 0) * 60) + Number(mins || 0);
      if (!Number.isInteger(total) || total < 1) return setProblem('La durata è di almeno un minuto.');
      if (total > 1440) return setProblem('Una voce non supera le 24 ore: registra più voci.');
      const own = rate.trim() ? eurosToCents(rate) : null;
      if (rate.trim() && own === null) return setProblem('La tariffa oraria è un importo in euro, per esempio 150 o 150,50.');
      fields = { minutes: total, rateCents: own };
    } else {
      const cents = eurosToCents(amount);
      if (cents === null || cents < 1) return setProblem('L’importo è in euro e maggiore di zero, per esempio 45 o 45,50.');
      fields = kind === 'expense' ? { amountCents: cents, expenseKind } : { amountCents: cents };
    }
    const before: typeof base & typeof fields | null = opened
      ? {
        date: opened.date, description: opened.description, billable: opened.billable, proceeding: opened.proceeding?.code ?? null,
        // An entry that names nobody shows the session's member: not a change until one is chosen.
        memberId: opened.member?.id ?? (memberId ? null : base.memberId),
        ...(isTime
          ? { minutes: opened.minutes ?? undefined, rateCents: opened.rateCents }
          : { amountCents: opened.amountCents ?? undefined, ...(kind === 'expense' ? { expenseKind: opened.expenseKind ?? 'exempt' } : {}) }),
      }
      : null;
    const saved = await run(
      () => (entry && before
        ? workService.updateEntry(entry.id, { ...changedFields(before, { ...base, ...fields }), version: entry.version } satisfies UpdateEntryInput)
        : workService.createEntry({ kind, practice, ...base, ...fields })),
      'Non riesco a salvare la voce. Riprova.',
    );
    if (saved) onSaved();
  };

  const TITLES: Record<EntryKind, [string, string]> = { time: ['Registra un tempo', 'Modifica il tempo'], expense: ['Aggiungi una spesa', 'Modifica la spesa'], fee: ['Aggiungi un compenso', 'Modifica il compenso'] };
  const title = TITLES[kind][entry ? 1 : 0];
  return (
    <form onSubmit={submit} aria-label={title} className={cn('grid gap-3', PANEL)}>
      <h4 className="text-base font-semibold text-ink-900 dark:text-ink-50">{title}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <WorkInput type="date" label="Giorno" required value={date} onChange={(e) => setDate(e.target.value)} />
        <Select size="lg" label={kind === 'expense' ? 'Chi ha pagato' : 'Chi ha lavorato'} value={who} onChange={(e) => setMemberId(e.target.value)}>
          {choosableMembers(members, entry?.member?.id).map((m) => <option key={m.id} value={m.id}>{memberLabel(m)}</option>)}
        </Select>
      </div>
      {isTime ? (
        <>
        <div className="grid gap-3 sm:grid-cols-3">
          <WorkInput type="number" inputMode="numeric" min={0} max={24} step={1} label="Ore" value={hours} onChange={(e) => setHours(e.target.value)} />
          <WorkInput type="number" inputMode="numeric" min={0} max={59} step={1} label="Minuti" value={mins} onChange={(e) => setMins(e.target.value)} />
          <WorkInput inputMode="decimal" label="Tariffa oraria (€)" value={rate} onChange={(e) => setRate(e.target.value)} helperText="Lasciala vuota: vale quella della pratica o della persona." />
        </div>
        <p aria-live="polite" className={cn('text-sm', written > 0 ? 'font-medium' : MUTED)}>
          {written > 0 ? `Durata che verrà salvata: ${duration(written)}.` : 'Scrivi ore e minuti interi: la durata comparirà qui prima di salvare.'}
        </p>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <WorkInput inputMode="decimal" label={kind === 'fee' ? 'Compenso (€)' : 'Importo (€)'} required value={amount} onChange={(e) => setAmount(e.target.value)} />
          {kind === 'expense' && (
            <Select size="lg" label="Tipo di spesa" value={expenseKind} onChange={(e) => setExpenseKind(e.target.value as ExpenseKind)}>
              <option value="exempt">Anticipata per il cliente (contributo unificato, marca, notifica)</option>
              <option value="taxable">Imponibile (trasferta, copie, costi dello studio)</option>
            </Select>
          )}
        </div>
      )}
      {kind === 'expense' && (
        <p className={cn('text-xs', MUTED)}>
          {expenseKind === 'exempt'
            ? 'Anticipata in nome e per conto del cliente: fuori IVA, CPA e ritenuta (art. 15 d.P.R. 633/1972).'
            : 'Riaddebitata come parte del compenso: su di essa si calcolano CPA, IVA e ritenuta.'}
        </p>
      )}
      <WorkInput label={kind === 'fee' ? 'Per che cosa (atto, fase, forfait)' : 'Descrizione'} required maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      {proceedings.length > 0 && (
        <Select size="lg" label="Procedimento (facoltativo)" value={proceeding} onChange={(e) => setProceeding(e.target.value)}>
          <option value="">Nessuno</option>
          {proceedings.map((p) => <option key={p.code} value={p.code}>{p.code}</option>)}
        </Select>
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={billable} onChange={(e) => setBillable(e.target.checked)} /> Da addebitare al cliente
      </label>
      {!billable && <p className={cn('text-sm', MUTED)}>Una voce non addebitabile resta nel registro ma non finisce in nessun documento.</p>}
      <WriteError message={problem ?? error} />
      <FormButtons busy={busy} onCancel={onClose} />
    </form>
  );
}

import { useState, type FormEvent, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Textarea } from '../../ui/Textarea';
import { FIELD_LABEL } from '../../ui/controlStyles';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import type { EventDoneInput, WorkEvent } from '../../../types/work';
import { FormButtons, MUTED, SECTION, ReadError, ReadSkeleton, WriteError, WorkInput } from './WorkRegisterParts';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { EVENT_STATUS_LABEL } from './workLabels';
import { openWorkEvent } from './workStore';
import { parseEuros } from './addebiti/addebitiFormat';
import { useReportDirty } from './WorkDirtyGuard';

type Write = ReturnType<typeof useWorkWrite>;
type Open = 'filed' | 'accepted' | 'done' | 'not_due' | 'held' | 'postpone' | 'recheck' | 'payment' | null;
type Result = { text: string; next?: { code: string; label: string } };

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

/** What closes an event of each kind, as buttons; the others (reopen aside) are the kind's own actions. */
const BUTTONS: Record<WorkEvent['type'], Array<{ id: Exclude<Open, null>; label: string }>> = {
  hearing: [{ id: 'held', label: 'Tenuta' }, { id: 'postpone', label: 'Rinvia' }, { id: 'not_due', label: 'Non dovuta' }],
  deadline: [
    { id: 'filed', label: 'Depositato' }, { id: 'accepted', label: 'Accettato' }, { id: 'done', label: 'Fatto' },
    { id: 'payment', label: 'Pagamento' }, { id: 'not_due', label: 'Non dovuto' },
  ],
  check: [{ id: 'recheck', label: 'Ricontrolla' }],
};

function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

function DoneForm({ event, status, today, act, finish }: { event: WorkEvent; status: EventDoneInput['status']; today: string; act: Write; finish: (r: Result) => void }) {
  // Accepted after it was filed: the day of the filing stays, unless the lawyer writes another.
  const proposed = (event.status === 'filed' ? event.doneDate : null) ?? today;
  const [date, setDate] = useState(proposed);
  useReportDirty(status !== 'not_due' && date !== proposed);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input: EventDoneInput = { version: event.version, status, ...(status === 'not_due' ? {} : { date }) };
    if (await act.run(() => workService.markDone(event.code, input), 'Non riesco a chiudere l’evento. Riprova.')) finish({ text: `Evento segnato «${EVENT_STATUS_LABEL[status]}».` });
  };
  return (
    <form onSubmit={submit} className="grid gap-3" aria-label={`Segna «${EVENT_STATUS_LABEL[status]}»`}>
      {status === 'not_due' ? <p className="text-sm">L’evento si chiude senza data: non è dovuto.</p> : <WorkInput type="date" label="Data" required value={date} onChange={(e) => setDate(e.target.value)} />}
      <WriteError message={act.error} />
      <FormButtons busy={act.busy} saveLabel={`Segna «${EVENT_STATUS_LABEL[status]}»`} onCancel={() => finish({ text: '' })} />
    </form>
  );
}

function HeldForm({ event, act, finish }: { event: WorkEvent; act: Write; finish: (r: Result) => void }) {
  const [outcome, setOutcome] = useState('');
  const [next, setNext] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [dateProblem, setDateProblem] = useState<string | null>(null);
  useReportDirty(outcome.trim() !== '' || next || date !== '' || time !== '');
  // The server asks for the outcome of a judicial hearing, and of one whose type has no area in the firm's list; only a type
  // placed in another area is spared it. Where that cannot be read the form does not ask: the server still does.
  const where = useWorkRead(async () => {
    const proceeding = await workService.getProceeding(event.proceeding);
    return { type: proceeding.type, items: await workService.list('proceeding_types') };
  }, `held:${event.proceeding}`);
  const area = where.data?.type ? where.data.items.find((item) => item.value === where.data?.type)?.extra?.area : undefined;
  const outcomeRequired = !where.failed && (where.data === null || area === undefined || area === 'judicial');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (outcomeRequired && !outcome.trim()) {
      setProblem('Per un’udienza giudiziale serve l’esito.');
      return;
    }
    setProblem(null);
    if (next && !date) {
      setDateProblem('Scrivi il giorno della prossima udienza.');
      return;
    }
    setDateProblem(null);
    const input = { version: event.version, ...(outcome.trim() ? { outcome: outcome.trim() } : {}), ...(next ? { nextHearing: { date, ...(time ? { time } : {}) } } : {}) };
    const answer = await act.run(() => workService.markHeld(event.code, input), 'Non riesco a registrare l’udienza. Riprova.');
    if (answer) finish({ text: 'Udienza segnata «Tenuta».', next: answer.nextHearing ? { code: answer.nextHearing.code, label: 'Apri la prossima udienza' } : undefined });
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-3" aria-label="Udienza tenuta">
      <Textarea label="Esito" rows={3} required={outcomeRequired} helperText="Per un’udienza giudiziale l’esito è obbligatorio." value={outcome} onChange={(e) => { setOutcome(e.target.value); setProblem(null); }} error={problem ?? undefined} />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" checked={next} onChange={(e) => setNext(e.target.checked)} /> Fissa la prossima udienza
      </label>
      {next && (
        <Row>
          <WorkInput type="date" label="Giorno della prossima udienza" required value={date} onChange={(e) => { setDate(e.target.value); setDateProblem(null); }} error={dateProblem ?? undefined} />
          <WorkInput type="time" label="Ora" value={time} onChange={(e) => setTime(e.target.value)} />
        </Row>
      )}
      <WriteError message={act.error} />
      <FormButtons busy={act.busy} saveLabel="Segna «Tenuta»" onCancel={() => finish({ text: '' })} />
    </form>
  );
}

/** The states the server treats as closed (`alarms.ts` `CLOSING_STATES`). */
const CLOSING_STATES: readonly string[] = ['done', 'filed', 'accepted', 'held', 'postponed', 'not_due'];

function PostponeForm({ event, act, finish }: { event: WorkEvent; act: Write; finish: (r: Result) => void }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  useReportDirty(date !== '' || time !== '' || Object.keys(chosen).length > 0);
  const around = useWorkRead(async () => ({ events: await workService.listEvents({ practice: event.practice }), rules: await workService.listRules() }), event.code);
  // The events computed from this hearing that are not in a closing state, in any proceeding of the practice (an origin may
  // sit in another one), and what the server would move by default. Not `e.open`: that is also false in a closed practice,
  // where the server still lists them.
  const dependents = (around.data?.events ?? []).filter((e) => e.origin === event.code && !CLOSING_STATES.includes(e.status));
  const follows = (e: WorkEvent) => chosen[e.code] ?? around.data?.rules.find((r) => r.code === e.rule)?.followsPostponement ?? false;
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Without the events computed from this hearing the postponement would leave their terms on the old hearing, unsaid.
    if (around.data === null) {
      setProblem(around.failed ? 'Non riesco a leggere i termini collegati: riprova a leggerli prima di rinviare.' : 'Sto leggendo i termini collegati: riprova tra un attimo.');
      return;
    }
    setProblem(null);
    const input = { version: event.version, date, ...(time ? { time } : {}), ...(dependents.length > 0 ? { follow: dependents.filter(follows).map((d) => d.code) } : {}) };
    const answer = await act.run(() => workService.postponeHearing(event.code, input), 'Non riesco a rinviare l’udienza. Riprova.');
    if (!answer) return;
    const moved = answer.relinked.length > 0 ? ` Passano alla nuova udienza: ${answer.relinked.join(', ')}.` : '';
    const kept = answer.notRelinked.length > 0 ? ` Restano sull’udienza rinviata: ${answer.notRelinked.join(', ')}.` : '';
    finish({ text: `Udienza rinviata al ${formatDateForDisplay(answer.nextHearing.date ?? date)}.${moved}${kept}`, next: { code: answer.nextHearing.code, label: 'Apri la nuova udienza' } });
  };
  return (
    <form onSubmit={submit} className="grid gap-3" aria-label="Rinvio dell’udienza">
      <Row>
        <WorkInput type="date" label="Nuova data" required value={date} onChange={(e) => setDate(e.target.value)} />
        <WorkInput type="time" label="Ora" value={time} onChange={(e) => setTime(e.target.value)} />
      </Row>
      {around.loading && <ReadSkeleton rows={1} />}
      {around.failed && <ReadError what="i termini collegati a questa udienza" onRetry={around.retry} />}
      {problem && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{problem}</p>}
      {dependents.length > 0 && (
        <fieldset className="grid gap-1">
          <legend className={FIELD_LABEL}>Eventi calcolati da questa udienza</legend>
          {dependents.map((d) => (
            <label key={d.code} className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="size-5" checked={follows(d)} onChange={(e) => setChosen((c) => ({ ...c, [d.code]: e.target.checked }))} />
              <span>{d.code} · {d.title}{d.effectiveDate ? `, ora ${formatDateForDisplay(d.effectiveDate)}` : ''}</span>
            </label>
          ))}
          <p className={cn('text-xs', MUTED)}>Quelli spuntati passano alla nuova udienza e la loro data si ricalcola; gli altri restano sull’udienza rinviata.</p>
        </fieldset>
      )}
      <WriteError message={act.error} />
      <FormButtons busy={act.busy} saveLabel="Rinvia l’udienza" onCancel={() => finish({ text: '' })} />
    </form>
  );
}

function RecheckForm({ event, act, finish }: { event: WorkEvent; act: Write; finish: (r: Result) => void }) {
  const [close, setClose] = useState(false);
  const [date, setDate] = useState(event.recheckOn ?? '');
  useReportDirty(close || date !== (event.recheckOn ?? ''));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input = close ? { version: event.version, close: true as const } : { version: event.version, recheckOn: date };
    if (await act.run(() => workService.recheckEvent(event.code, input), 'Non riesco ad aggiornare il monitoraggio. Riprova.')) {
      finish({ text: close ? 'Monitoraggio chiuso.' : 'Nuova data di controllo registrata.' });
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-3" aria-label="Ricontrollo">
      <fieldset className="flex flex-wrap gap-x-4">
        <legend className={FIELD_LABEL}>Che cosa fai</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="recheck" checked={!close} onChange={() => setClose(false)} /> Guardo di nuovo il</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="recheck" checked={close} onChange={() => setClose(true)} /> Chiudo il monitoraggio</label>
      </fieldset>
      {!close && <WorkInput type="date" label="Nuova data di controllo" required value={date} onChange={(e) => setDate(e.target.value)} />}
      <WriteError message={act.error} />
      <FormButtons busy={act.busy} onCancel={() => finish({ text: '' })} />
    </form>
  );
}

function PaymentForm({ event, today, act, finish }: { event: WorkEvent; today: string; act: Write; finish: (r: Result) => void }) {
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [full, setFull] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  useReportDirty(amount.trim() !== '' || full || date !== today);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cents = parseEuros(amount);
    if (cents === null || cents <= 0) {
      setInvalid('Scrivi un importo in euro maggiore di zero, per esempio 1.250,00.');
      return;
    }
    setInvalid(null);
    const input = { version: event.version, date, amount: cents, full };
    if (await act.run(() => workService.recordPayment(event.code, input), 'Non riesco a registrare il pagamento. Riprova.')) {
      finish({ text: full ? 'Pagamento registrato: la scadenza è chiusa.' : 'Pagamento parziale registrato.' });
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-3" aria-label="Pagamento">
      {(event.expectedAmountCents !== null || event.paidAmountCents !== null) && (
        <p className={cn('text-sm', MUTED)}>
          {event.expectedAmountCents !== null && <>Atteso {euro.format(event.expectedAmountCents / 100)}. </>}
          {event.paidAmountCents !== null && <>Già pagato {euro.format(event.paidAmountCents / 100)}.</>}
        </p>
      )}
      <Row>
        <WorkInput type="date" label="Data del pagamento" required value={date} onChange={(e) => setDate(e.target.value)} />
        <WorkInput inputMode="decimal" label="Importo (€)" required value={amount} onChange={(e) => { setAmount(e.target.value); setInvalid(null); }} error={invalid ?? undefined} />
      </Row>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" checked={full} onChange={(e) => setFull(e.target.checked)} /> Salda per intero: chiude la scadenza
      </label>
      <WriteError message={act.error} />
      <FormButtons busy={act.busy} saveLabel="Registra il pagamento" onCancel={() => finish({ text: '' })} />
    </form>
  );
}

/**
 * The event's actions as clear buttons, each opening one short form under them: «Depositato», «Accettato», «Fatto»,
 * «Non dovuto» (with the date), «Tenuta» (outcome, next hearing), «Rinvia» (new date and the events that follow it),
 * «Ricontrolla», «Pagamento». They name the version read; a refusal (a 409 included) is shown in the server's words
 * and the sheet reads again. What an action did is said in a live region; `onDone` tells the sheet an action landed and
 * the code of the hearing it created, whose tasks the lawyer may now confirm (a closed event generates none). A closed event offers
 * «Riapri» only, and a filed one «Accettato» too: the acceptance comes after the filing, and the term is not opened again for it.
 */
export function WorkEventActions({ event, today, act, onDone }: { event: WorkEvent; today: string; act: Write; onDone: (nextEvent?: string) => void }) {
  const [open, setOpen] = useState<Open>(null);
  const [result, setResult] = useState<Result | null>(null);
  const finish = (r: Result) => {
    setOpen(null);
    if (r.text) {
      setResult(r);
      onDone(r.next?.code);
    }
  };
  const reopen = async () => {
    if (await act.run(() => workService.updateEvent(event.code, { version: event.version, status: 'to_do' }), 'Non riesco a riaprire l’evento. Riprova.')) setResult({ text: 'Evento riaperto.' });
  };
  const toggle = (id: Exclude<Open, null>) => {
    act.clear();
    setResult(null);
    setOpen((current) => (current === id ? null : id));
  };
  return (
    <div className="grid gap-3">
      {event.open ? (
        <div role="group" aria-label="Azioni sull’evento" className="flex flex-wrap gap-2">
          {BUTTONS[event.type].map((button) => (
            <Button size="lg" key={button.id} variant={open === button.id ? 'primary' : 'secondary'} aria-expanded={open === button.id} onClick={() => toggle(button.id)}>
              {button.label}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {event.type === 'deadline' && event.status === 'filed' && (
            <Button size="lg" variant={open === 'accepted' ? 'primary' : 'secondary'} aria-expanded={open === 'accepted'} onClick={() => toggle('accepted')}>Accettato</Button>
          )}
          <Button size="lg" variant="secondary" loading={act.busy} onClick={reopen}>Riapri</Button>
        </div>
      )}
      {!open && <WriteError message={act.error} />}
      {open && (
        <div className={SECTION}>
          {(open === 'filed' || open === 'accepted' || open === 'done' || open === 'not_due') && <DoneForm key={open} {...{ event, today, act, finish }} status={open} />}
          {open === 'held' && <HeldForm {...{ event, act, finish }} />}
          {open === 'postpone' && <PostponeForm {...{ event, act, finish }} />}
          {open === 'recheck' && <RecheckForm {...{ event, act, finish }} />}
          {open === 'payment' && <PaymentForm {...{ event, today, act, finish }} />}
        </div>
      )}
      <div role="status" className="text-sm">
        {result && (
          <p className="flex flex-wrap items-center gap-2">
            <span>{result.text}</span>
            {result.next && <Button size="lg" variant="secondary" onClick={() => openWorkEvent(result.next!.code)}>{result.next.label}</Button>}
          </p>
        )}
      </div>
    </div>
  );
}

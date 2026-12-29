/**
 * «Iscrizioni» in Amministrazione (G-874): how many seats are taken, whether sign-up is open and why not, and the two
 * limits. Both may be empty: then nothing closes. The server alone decides at each sign-up; this only sets and shows.
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getSignupSeats, setSignupLimits, type SignupSeats } from '../../../services/adminService';
import { getErrorMessage } from '../../../utils/errors';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';

const TERM = 'text-sm text-slate-500 dark:text-slate-400';
const VALUE = 'text-sm font-medium tabular-nums text-slate-900 dark:text-slate-50';

/** An empty field is no limit; anything that is not a whole number is NaN, refused here. */
const read = (text: string): number | null => (text.trim() === '' ? null : /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);
const write = (value: number | null) => (value === null ? '' : String(value));

function stateOf(s: SignupSeats): string {
  if (s.open) return s.seats === null && s.loadLimit === null ? 'Aperte, senza limiti' : 'Aperte';
  const why = [s.closedBy.includes('seats') && 'posti finiti', s.closedBy.includes('mail') && 'email di oggi finite', s.closedBy.includes('load') && 'carico oltre la soglia'].filter((reason): reason is string => Boolean(reason));
  return `Chiuse: ${new Intl.ListFormat('it').format(why)}`;
}

export function SignupSeatsAdmin() {
  const [data, setData] = useState<SignupSeats | null>(null);
  const [seats, setSeats] = useState('');
  const [loadLimit, setLoadLimit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const show = useCallback((answer: SignupSeats) => {
    setData(answer);
    setSeats(write(answer.seats));
    setLoadLimit(write(answer.loadLimit));
  }, []);

  useEffect(() => {
    let live = true;
    getSignupSeats()
      .then((answer) => { if (live) show(answer); })
      .catch((err: unknown) => { if (live) setError(getErrorMessage(err) || 'Errore nel caricamento delle iscrizioni'); });
    return () => { live = false; };
  }, [show]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    const limits = { seats: read(seats), loadLimit: read(loadLimit) };
    if (Number.isNaN(limits.seats) || Number.isNaN(limits.loadLimit)) {
      setError('Scrivi un numero intero, oppure lascia vuoto per non mettere limiti.');
      return;
    }
    if ((limits.seats ?? 0) > 1_000_000 || (limits.loadLimit !== null && (limits.loadLimit < 30 || limits.loadLimit > 400))) {
      setError('I posti vanno da 0 a 1.000.000, la soglia di carico da 30 a 400.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      show(await setSignupLimits(limits));
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err) || 'Errore nel salvataggio dei limiti');
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return error
      ? <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>
      : <p className={TERM}>Caricamento delle iscrizioni…</p>;
  }

  const rows: Array<[string, string]> = [
    ['Stato', stateOf(data)],
    ['Iscritti', data.unconfirmed ? `${data.accounts}, di cui ${data.unconfirmed} da confermare` : String(data.accounts)],
    ['Posti occupati', data.seats === null ? String(data.taken) : `${data.taken} su ${data.seats}`],
    ['Email di oggi', data.mails === null ? 'non contate' : data.mailsPerDay === null ? String(data.mails) : `${data.mails} su ${data.mailsPerDay}`],
    ['Carico del server', data.load === null ? 'non misurato' : `${data.load}%`],
    ['Avvisi', data.alerts ? 'attivi: posti, carico ed email' : 'non configurati sul server'],
  ];

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 border-y border-slate-200 py-4 dark:border-slate-800">
        {rows.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className={TERM}>{term}</dt>
            <dd className={VALUE}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className={TERM}>
        Il posto si occupa quando l’indirizzo è confermato: un’iscrizione da confermare non ne tiene nessuno. Con un limite
        di email al giorno, le iscrizioni ne usano al massimo il 70%.
      </p>
      <form onSubmit={(event) => void save(event)} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input id="admin-signup-seats" label="Posti" inputMode="numeric" autoComplete="off" placeholder="Senza limite" value={seats}
            onChange={(e) => { setSeats(e.target.value); setSaved(false); }} helperText="Raggiunti i posti, «Registrati» mostra «La fine della beta»." />
          <Input id="admin-signup-load" label="Soglia di carico (%)" inputMode="numeric" autoComplete="off" placeholder="Nessuna soglia" value={loadLimit}
            onChange={(e) => { setLoadLimit(e.target.value); setSaved(false); }} helperText="Da 30 a 400. Oltre la soglia per 5 minuti le iscrizioni si chiudono, poi riaprono da sole." />
        </div>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={busy}>Salva i limiti</Button>
          <span role="status" className={TERM}>{saved ? 'Limiti salvati.' : ''}</span>
        </div>
      </form>
      <p className={TERM}>«Nuovo utente», qui sopra, crea un account anche a iscrizioni chiuse.</p>
    </div>
  );
}

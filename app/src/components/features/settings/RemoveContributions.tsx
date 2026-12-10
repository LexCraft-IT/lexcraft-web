import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Eraser } from 'lucide-react';
import { accountService, type ContributionsRemoved } from '../../../services/accountService';
import { getErrorMessage } from '../../../utils/errors';
import { Button } from '../../ui/Button';
import { Expand } from '../../ui/Expand';
import { Input } from '../../ui/Input';
import { removedLines } from './removedLines';

const LIST = 'list-disc space-y-1 pl-4';
const HEADING = 'text-xs font-semibold text-slate-700 dark:text-slate-200';

export interface RemoveContributionsProps {
  /** Open or not is the page's: «Elimina l’account…» opens it too. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * «Togli i miei contributi…» (G-502, G-558): what the person wrote for others in the Forum and in Learn, removed at
 * once. It says what goes, what stays without their name and what it does not touch, then asks for the password: it
 * cannot be undone. The answer is told kind by kind.
 */
export function RemoveContributions({ open, onOpenChange }: RemoveContributionsProps) {
  const id = useId();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<ContributionsRemoved | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  // Each opening, whoever asked for it, starts from the summary: the last outcome is not shown as this one's.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDone(null);
  }

  // The form gives way to the outcome: the focus follows it.
  useEffect(() => {
    if (done) resultRef.current?.focus({ preventScroll: true });
  }, [done]);

  const close = () => {
    // On its way to the server it cannot be called back: it stays in sight until the answer.
    if (busy) return;
    setPassword('');
    setFailure(null);
    onOpenChange(false);
  };

  const toggle = () => (open ? close() : onOpenChange(true));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setFailure(null);
    try {
      setDone(await accountService.removeContributions(password));
    } catch (error: unknown) {
      setFailure(getErrorMessage(error) ?? 'Non risulta che i contributi siano stati tolti. Riprova tra poco.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  };

  return (
    <div>
      <Button
        type="button"
        variant="quiet"
        className="w-full"
        icon={<Eraser size={16} aria-hidden />}
        onClick={toggle}
        aria-expanded={open}
        aria-controls={`${id}-space`}
      >
        Togli i miei contributi…
      </Button>
      {/* In the page, under its button (L-73). */}
      <Expand id={`${id}-space`} open={open} onClose={close} aria-label="Togli i miei contributi" role="group">
        <div className="space-y-3 border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
          {done ? (
            <div ref={resultRef} tabIndex={-1} role="status" className="space-y-2 focus:outline-none">
              <p className={HEADING}>{removedLines(done).length > 0 ? 'Fatto.' : 'Non c’era niente da togliere.'}</p>
              {removedLines(done).length > 0 && (
                <ul className={LIST}>{removedLines(done).map((line) => <li key={line}>{line}</li>)}</ul>
              )}
            </div>
          ) : (
            <>
              <p>Toglie in una volta sola ciò che hai scritto per gli altri nel Forum e in Learn. Non si può annullare.</p>
              <div className="space-y-1">
                <h4 className={HEADING}>Sparisce</h4>
                <ul className={LIST}>
                  <li>le tue discussioni, risposte e commenti a cui nessun altro ha risposto;</li>
                  <li>le validazioni che hai dato nel Forum;</li>
                  <li>le tue schede validate che nessun altro sta studiando;</li>
                  <li>le motivazioni dei tuoi voti sulle schede: il voto resta.</li>
                </ul>
              </div>
              <div className="space-y-1">
                <h4 className={HEADING}>Resta, senza il tuo nome</h4>
                <ul className={LIST}>
                  <li>il posto delle discussioni, delle risposte e dei commenti a cui altri hanno risposto: il tuo testo si cancella, le loro risposte restano;</li>
                  <li>le schede validate che altri stanno studiando: il testo resta.</li>
                </ul>
              </div>
              <div className="space-y-1">
                <h4 className={HEADING}>Resta tuo</h4>
                <ul className={LIST}>
                  <li>le schede in attesa di validazione, che tornano bozze;</li>
                  <li>pratiche, note, evidenziazioni, bozze, corsi e dossier pubblici, che non vengono toccati.</li>
                </ul>
              </div>
              <form className="space-y-3" onSubmit={(event) => void submit(event)}>
                <Input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Password corrente"
                  aria-label="Password corrente per togliere i contributi"
                  disabled={busy}
                />
                <Button type="submit" variant="danger" className="w-full" loading={busy} disabled={busy || !password}>
                  Togli i miei contributi
                </Button>
              </form>
              {failure && <p role="alert" className="text-red-700 dark:text-red-300">{failure}</p>}
            </>
          )}
          <Button type="button" variant="quiet" className="w-full" onClick={close} disabled={busy}>{done ? 'Chiudi' : 'Annulla'}</Button>
        </div>
      </Expand>
    </div>
  );
}

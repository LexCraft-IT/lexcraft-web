import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../../ui/Button';
import { Textarea } from '../../ui/Textarea';

/** The server's own limits on a decision's reason. */
const REASON_MIN = 3;
const REASON_MAX = 1000;

interface Props {
  /** What happens next, for each who is concerned: read before deciding. */
  consequences: ReadonlyArray<readonly [who: string, what: string]>;
  confirmLabel: string;
  danger?: boolean;
  /** Who reads the reason. */
  reasonHelp: string;
  busy: boolean;
  error: string | null;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  /** Fields of the decision's own, before the reason. */
  children?: ReactNode;
}

/** A decision of the moderation, in the page: who will see what, then the reason, always asked. */
export function DecisionForm({ consequences, confirmLabel, danger = false, reasonHelp, busy, error, onConfirm, onCancel, children }: Props) {
  const [reason, setReason] = useState('');
  const [short, setShort] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (reason.trim().length < REASON_MIN) {
      setShort(true);
      return;
    }
    onConfirm(reason.trim());
  };
  return (
    <form onSubmit={submit} noValidate className="grid max-w-measure gap-4">
      <dl className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
        {consequences.map(([who, what]) => (
          <div key={who}>
            <dt className="inline font-semibold text-slate-900 dark:text-slate-50">{who}</dt>{' '}
            <dd className="inline">{what}</dd>
          </div>
        ))}
      </dl>
      {children}
      <Textarea
        label="Motivo della decisione"
        value={reason}
        onChange={(event) => { setReason(event.target.value); setShort(false); }}
        rows={3}
        maxLength={REASON_MAX}
        required
        disabled={busy}
        error={short ? `Scrivi il motivo: almeno ${REASON_MIN} caratteri.` : undefined}
        helperText={reasonHelp}
      />
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="quiet" onClick={onCancel} disabled={busy}>Annulla</Button>
        <Button type="submit" variant={danger ? 'danger' : 'primary'} loading={busy}>{confirmLabel}</Button>
      </div>
    </form>
  );
}

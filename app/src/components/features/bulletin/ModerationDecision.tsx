import { useState, type FormEvent } from 'react';
import type { ContributionKind, ReportReason } from '../../../types/moderation';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import type { ModerationAction } from './moderationActions';
import { REPORT_REASONS, REPORT_REASON_LABEL } from './reportReasons';

/** The server's own limits on a decision's reason. */
const REASON_MIN = 3;
const REASON_MAX = 1000;

const CONFIRM: Record<ModerationAction, string> = { hide: 'Nascondi', dismiss: 'Archivia', show: 'Mostra di nuovo', empty: 'Svuota' };

/** What happens next, for whoever wrote it and for everyone else: read before deciding. */
function consequences(action: ModerationAction, kind: ContributionKind, hidden: boolean, anonymous: boolean): Array<[who: string, what: string]> {
  const thread = kind === 'thread';
  if (action === 'hide') {
    return [
      ...(anonymous ? [] : [['Chi l’ha scritto', 'lo vede ancora, con la scritta che è nascosto e la categoria scelta qui. Non vede il motivo scritto sotto.'] as [string, string]]),
      ['Gli altri', thread
        ? 'non trovano più la discussione, con tutte le risposte.'
        : 'non leggono più il testo né il nome di chi l’ha scritto. Se sotto ci sono commenti, resta il posto con «Rimossa dalla moderazione».'],
    ];
  }
  if (action === 'dismiss') {
    return [
      ['Chi l’ha scritto', 'non riceve niente.'],
      ['Gli altri', hidden ? 'continuano a non vederlo: resta nascosto.' : 'continuano a vederlo com’è.'],
    ];
  }
  if (action === 'show') {
    return [
      ['Chi l’ha scritto', 'lo rivede senza la scritta che è nascosto. Un suo ricorso ancora aperto si chiude come accolto.'],
      ['Gli altri', 'lo leggono di nuovo, al suo posto.'],
    ];
  }
  return [
    ['Chi l’ha scritto', 'non ha più un account: si svuota solo se lo ha chiesto.'],
    ['Gli altri', 'al posto del testo leggono «Cancellata dall’autore», se sotto c’è qualcosa; altrimenti non trovano più niente. Il testo non si recupera.'],
  ];
}

interface Props {
  action: ModerationAction;
  kind: ContributionKind;
  /** The contribution is hidden already. */
  hidden: boolean;
  /** Its author's account is gone. */
  anonymous: boolean;
  /** The reason most of the reports give: the category proposed. */
  proposed: ReportReason;
  busy: boolean;
  error: string | null;
  onConfirm: (decision: { reason: string; category: ReportReason }) => void;
  onCancel: () => void;
}

/** A moderator's decision, in the page under the contribution: who will see what, the category, the reason for the log. */
export function ModerationDecision({ action, kind, hidden, anonymous, proposed, busy, error, onConfirm, onCancel }: Props) {
  const [category, setCategory] = useState<ReportReason>(proposed);
  const [reason, setReason] = useState('');
  const [short, setShort] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (reason.trim().length < REASON_MIN) {
      setShort(true);
      return;
    }
    onConfirm({ reason: reason.trim(), category });
  };
  return (
    <form onSubmit={submit} noValidate className="grid max-w-measure gap-4">
      <dl className="grid gap-2 text-sm text-slate-700 dark:text-slate-300">
        {consequences(action, kind, hidden, anonymous).map(([who, what]) => (
          <div key={who}>
            <dt className="inline font-semibold text-slate-900 dark:text-slate-50">{who}</dt>{' '}
            <dd className="inline">{what}</dd>
          </div>
        ))}
      </dl>
      {action === 'hide' && (
        <Select label="Categoria" value={category} onChange={(event) => setCategory(event.target.value as ReportReason)} disabled={busy}>
          {REPORT_REASONS.map((key) => <option key={key} value={key}>{REPORT_REASON_LABEL[key]}</option>)}
        </Select>
      )}
      <Textarea
        label="Motivo della decisione"
        value={reason}
        onChange={(event) => { setReason(event.target.value); setShort(false); }}
        rows={3}
        maxLength={REASON_MAX}
        required
        disabled={busy}
        error={short ? `Scrivi il motivo: almeno ${REASON_MIN} caratteri.` : undefined}
        helperText="Resta nel registro della moderazione: lo leggono solo i moderatori e gli amministratori."
      />
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="quiet" onClick={onCancel} disabled={busy}>Annulla</Button>
        <Button type="submit" variant={action === 'hide' || action === 'empty' ? 'danger' : 'primary'} loading={busy}>{CONFIRM[action]}</Button>
      </div>
    </form>
  );
}

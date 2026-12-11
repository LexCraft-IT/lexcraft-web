import { useState } from 'react';
import type { ContributionKind, ReportReason } from '../../../types/moderation';
import { Select } from '../../ui/Select';
import { DecisionForm } from './DecisionForm';
import type { ModerationAction } from './moderationActions';
import { REPORT_REASONS, REPORT_REASON_LABEL } from './reportReasons';

const CONFIRM: Record<ModerationAction, string> = { hide: 'Nascondi', dismiss: 'Archivia', show: 'Mostra di nuovo', empty: 'Svuota' };

/** What happens next, for whoever wrote it and for everyone else: read before deciding. */
function consequences(action: ModerationAction, kind: ContributionKind, hidden: boolean, anonymous: boolean, nameless: boolean): Array<[who: string, what: string]> {
  const thread = kind === 'thread';
  if (action === 'hide') {
    return [
      ...(anonymous ? [] : [['Chi l’ha scritto', `${nameless ? 'se ha ancora un account, ' : ''}riceve una notifica e lo vede ancora, con la scritta che è nascosto e la categoria scelta qui. Non vede il motivo scritto sotto.`] as [string, string]]),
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
  /** Nobody is named: the account may be gone, or have no public name. */
  nameless: boolean;
  /** The reason most of the reports give: the category proposed. */
  proposed: ReportReason;
  busy: boolean;
  error: string | null;
  onConfirm: (decision: { reason: string; category: ReportReason }) => void;
  onCancel: () => void;
}

/** A moderator's decision, in the page under the contribution: who will see what, the category, the reason for the log. */
export function ModerationDecision({ action, kind, hidden, anonymous, nameless, proposed, busy, error, onConfirm, onCancel }: Props) {
  const [category, setCategory] = useState<ReportReason>(proposed);
  return (
    <DecisionForm
      consequences={consequences(action, kind, hidden, anonymous, nameless)}
      confirmLabel={CONFIRM[action]}
      danger={action === 'hide' || action === 'empty'}
      reasonHelp="Resta nel registro della moderazione: lo leggono solo i moderatori e gli amministratori."
      busy={busy}
      error={error}
      onConfirm={(reason) => onConfirm({ reason, category })}
      onCancel={onCancel}
    >
      {action === 'hide' && (
        <Select label="Categoria" value={category} onChange={(event) => setCategory(event.target.value as ReportReason)} disabled={busy}>
          {REPORT_REASONS.map((key) => <option key={key} value={key}>{REPORT_REASON_LABEL[key]}</option>)}
        </Select>
      )}
    </DecisionForm>
  );
}

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { forumModerationService } from '../../../services/forumModerationService';
import type { HiddenState } from '../../../types/community';
import type { ContributionKind } from '../../../types/moderation';
import { getErrorMessage } from '../../../utils/errors';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Textarea } from '../../ui/Textarea';
import { reasonLabel } from './reportReasons';

/** The server's own limits on an appeal's text. */
const TEXT_MIN = 3;
const TEXT_MAX = 2000;

interface Props {
  hidden: HiddenState;
  own: boolean;
  kind: ContributionKind;
  itemId: string;
  /** In the desktop app nothing is written online: the notice alone. */
  readOnly?: boolean;
  /** The appeal sent: the discussion is read again. */
  onAppealed: () => Promise<unknown>;
  className?: string;
}

/**
 * What the author and the moderators read on a contribution hidden by moderation, with the category it was hidden under.
 * Its author may appeal to the owners once per hiding: «Fai ricorso», then how it stands.
 */
export function HiddenNotice({ hidden, own, kind, itemId, readOnly = false, onAppealed, className }: Props) {
  const label = reasonLabel(hidden.category);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const state = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (open) form.current?.focus(); }, [open]);
  const close = () => {
    setOpen(false);
    setError(null);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (text.trim().length < TEXT_MIN) {
      setError('Scrivi perché il contributo va mostrato di nuovo.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await forumModerationService.appeal(kind, itemId, text.trim());
      await onAppealed();
      setOpen(false);
      // «Fai ricorso» is gone with the form: the focus on what the appeal says now.
      requestAnimationFrame(() => state.current?.focus({ preventScroll: true }));
    } catch (failure) {
      setError(getErrorMessage(failure) || 'Impossibile inviare il ricorso. Riprova.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={cn('text-xs text-amber-800 dark:text-amber-300', className)}>
      <p>
        Contributo nascosto dalla moderazione{label ? ` (${label.toLowerCase()})` : ''}. {own ? 'Lo vedi solo tu, con i moderatori.' : 'Lo vedono solo chi l’ha scritto e i moderatori.'}
      </p>
      {own && hidden.appeal && (
        <p ref={state} tabIndex={-1} className="mt-1 focus:outline-none">
          {hidden.appeal === 'pending'
            ? 'Hai fatto ricorso: decidono i responsabili del Forum.'
            : 'I responsabili del Forum hanno respinto il tuo ricorso: il contributo resta nascosto.'}
        </p>
      )}
      {own && hidden.appeal === 'rejected' && hidden.appealReason && (
        <p className="mt-1 max-w-measure whitespace-pre-wrap">Motivo: {hidden.appealReason}</p>
      )}
      {own && !hidden.appeal && !readOnly && (
        <Button ref={trigger} type="button" size="sm" variant="link" onClick={() => (open ? close() : setOpen(true))} disabled={busy} aria-expanded={open}>Fai ricorso</Button>
      )}
      {own && !hidden.appeal && !readOnly && open && (
        <form
          ref={form}
          tabIndex={-1}
          aria-label="Ricorso ai responsabili del Forum"
          noValidate
          onSubmit={(event) => void submit(event)}
          onKeyDown={(event) => { if (event.key === 'Escape' && !busy) { event.stopPropagation(); close(); } }}
          className="mt-2 grid max-w-measure gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 focus:outline-none dark:border-slate-700 dark:text-slate-300"
        >
          <p>Decidono i responsabili del Forum, non chi ha nascosto il contributo. Puoi fare un solo ricorso contro questa decisione.</p>
          <Textarea label="Perché va mostrato di nuovo" value={text} onChange={(event) => setText(event.target.value)} rows={4} maxLength={TEXT_MAX} required disabled={busy} error={error ?? undefined} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="quiet" onClick={close} disabled={busy}>Annulla</Button>
            <Button type="submit" loading={busy}>Invia il ricorso</Button>
          </div>
        </form>
      )}
    </div>
  );
}

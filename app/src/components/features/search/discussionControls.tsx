import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Send, ThumbsUp } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';
import type { ReportReason } from '../../../types/moderation';
import { REPORT_REASONS, REPORT_REASON_LABEL } from '../bulletin/reportReasons';

/**
 * The discussions' own controls, drawn by the panel under an article (`ArticleDiscussionPanel`) and by the Forum's
 * Community: the vote (a toggle, only positive), the reply box and «Segnala». Each is 44 px tall on a phone and keeps
 * the panel's small size from `md` (`TOUCH`).
 */

/** At least 44 px to touch below `md`, the compact size from it. */
export const TOUCH = 'min-h-11 md:min-h-0';

/**
 * The vote, named by what is voted and its count: «Vota la risposta di luigi, 1 voto». On one's own contribution
 * (`own`) only the count: the server refuses that vote (G-476).
 */
export function VoteButton({ voted, count, label, onVote, own = false }: { voted: boolean; count: number; label: string; onVote: () => void; own?: boolean }) {
  if (own) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 px-3 py-1 text-xs text-slate-600 md:px-2 dark:text-slate-300">
        <ThumbsUp size={13} aria-hidden /> {count}<span className="sr-only"> {count === 1 ? 'voto' : 'voti'}</span>
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant="quiet"
      onClick={onVote}
      aria-label={`${label}, ${count} ${count === 1 ? 'voto' : 'voti'}`}
      aria-pressed={voted}
      icon={<ThumbsUp size={13} aria-hidden />}
      className={cn('shrink-0 gap-1 px-3 md:px-2', voted && 'bg-primary-100 text-primary-700 hover:bg-primary-100 dark:bg-primary-900/40 dark:text-primary-300')}
    >
      {count}
    </Button>
  );
}

/**
 * A reply's text and its send button; `onSend` resolves true once it is published, and the box empties. `focusOnOpen`:
 * the box takes the focus as it appears, for a box the user opened to write in («Commenta», LC114) — on a phone the
 * keyboard rises, which is what was asked for. Never for the box always there at a discussion's foot.
 */
export function ReplyForm({ onSend, placeholder = 'Scrivi una risposta…', sendLabel = 'Invia risposta', focusOnOpen = false }: {
  onSend: (body: string) => Promise<boolean>;
  placeholder?: string;
  sendLabel?: string;
  focusOnOpen?: boolean;
}) {
  const [body, setBody] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);
  // Once, as it appears: `focusOnOpen` is read at the opening.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (focusOnOpen) field.current?.focus(); }, []);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // One at a time: a second press while the first is on its way would publish twice.
    if (!body.trim() || sending.current) return;
    sending.current = true;
    try {
      if (await onSend(body.trim())) setBody('');
    } finally {
      sending.current = false;
    }
  };
  return (
    <form onSubmit={event => void submit(event)} className="mt-3 flex gap-2">
      <textarea ref={field} value={body} onChange={event => setBody(event.target.value)} required rows={2} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-card dark:bg-slate-900 px-3 py-2 text-sm" />
      {/* LC114: 36 px from md (44 on a phone), the common control's height, as the commands beside it; it was 32. */}
      <IconButton type="submit" variant="primary" aria-label={sendLabel} icon={<Send aria-hidden />} className="self-end" />
    </form>
  );
}

/**
 * «Segnala», which asks first, in the page under its row (L-73): why, from the server's closed list, and a few words if
 * wanted. One touch meant for the control beside it must not reach the moderators. `onReport` resolves false when the
 * report was not sent: the question stays, with what was written. The parent row wraps, so it takes a line of its own.
 */
export function ReportButton({ onReport, label }: { onReport: (reason: ReportReason, details?: string) => Promise<boolean>; label?: string }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [missing, setMissing] = useState(false);
  const [sending, setSending] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLFormElement>(null);
  // The question itself, never its fields: an Enter pressed at once must not report (#449), nor a phone's keyboard rise.
  useEffect(() => { if (asking) question.current?.focus(); }, [asking]);
  const close = () => {
    setAsking(false);
    setReason('');
    setDetails('');
    setMissing(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (!reason) {
      setMissing(true);
      return;
    }
    setSending(true);
    const sent = await onReport(reason, details.trim() || undefined);
    setSending(false);
    if (sent) close();
  };
  return (
    <>
      <Button ref={trigger} type="button" variant="quiet" onClick={() => (asking ? close() : setAsking(true))} disabled={sending} aria-label={label} aria-expanded={asking} icon={<AlertTriangle size={12} aria-hidden />} className="gap-1 px-2 text-slate-500 hover:bg-transparent hover:text-red-600 dark:text-slate-400 dark:hover:bg-transparent dark:hover:text-red-400">
        Segnala
      </Button>
      {asking && (
        <form
          ref={question}
          tabIndex={-1}
          aria-label="Segnalare ai moderatori?"
          noValidate
          onSubmit={(event) => void submit(event)}
          onKeyDown={(event) => { if (event.key === 'Escape' && !sending) { event.stopPropagation(); close(); } }}
          className="grid max-w-measure basis-full gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 focus:outline-none dark:border-slate-700 dark:text-slate-300"
        >
          <p>La segnalazione arriva ai moderatori, che decidono se nascondere il contenuto. Chi l’ha scritto non sa chi ha segnalato.</p>
          <Select label="Motivo" value={reason} onChange={(event) => { setReason(event.target.value as ReportReason); setMissing(false); }} disabled={sending} error={missing ? 'Scegli il motivo.' : undefined}>
            <option value="" disabled>Scegli il motivo</option>
            {REPORT_REASONS.map((key) => <option key={key} value={key}>{REPORT_REASON_LABEL[key]}</option>)}
          </Select>
          <Textarea label="Dettagli (facoltativi)" value={details} onChange={(event) => setDetails(event.target.value)} rows={2} maxLength={1000} disabled={sending} />
          <div className="flex justify-end gap-2">
            {/* 44 px to touch at every width: the question is in the article's margin too. */}
            <Button type="button" variant="quiet" size="lg" onClick={close} disabled={sending} className="min-w-11 px-2">Annulla</Button>
            <Button type="submit" variant="danger" size="lg" loading={sending} className="min-w-11 px-2.5 font-semibold">Segnala</Button>
          </div>
        </form>
      )}
    </>
  );
}

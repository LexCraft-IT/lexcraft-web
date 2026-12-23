import { useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { studiaService } from '../../../services/studiaService';
import { formatDateForDisplay, todayInRome } from '../../../utils/dateUtils';
import { ClaudeMark } from '../../ui/ClaudeMark';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import type { AncoraScheda, RilievoValidatore, Scheda, TestoDaAccettare } from '../../../types/studia';
import { AcceptTextDialog, ConfirmTickDialog } from './AcceptTextDialog';
import { AiLabel } from '../../ui/AiLabel';
import { CardValidation } from './CardValidation';
import { recordXpSeen } from './progress/seenProgress';
import { gainOf, gainWords } from './progress/xpGains';
import { MUTED_TEXT, TILE } from './progress/tokens';
import { CardContent, PART_HEADING } from './CardContent';
import { FORMATO_LABEL, MATERIA_LABEL, TIPO_LABEL, formatOf, motivoNascosta } from './studiaLabels';

export interface CardDetailProps {
  card: Scheda;
  /** A phone shows the detail alone: «Indietro» returns to the list. */
  onBack?: () => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Opens the anchor's article in the reader. */
  onOpenAnchor: (anchor: AncoraScheda) => void;
  /**
   * Proposing or withdrawing ended, well or not: the words to show, and whether they are good news.
   * The caller reads its lists again; the card is the caller's to refresh.
   */
  onChanged: (message: string, type: 'success' | 'error') => void;
  /** The validators' remarks could not be read: the section says so, with a way to try again. */
  rilieviFailed?: boolean;
  onRetryRilievi?: () => void;
}

const RILIEVO_LABEL: Record<RilievoValidatore['giudizio'], string> = {
  MIGLIORABILE: 'Migliorabile',
  ERRATA: 'Errata',
};

/** The author's tick on every proposal (spec §3.3, §4.5): the server refuses a proposal without it. */
export const SENZA_DATI_PERSONALI = 'La scheda non contiene dati personali di clienti o di terzi';

const MEASURE = 'max-w-measure';

const statusOf = (error: unknown): number | undefined => (error as { status?: number } | null)?.status;

function proposeFailure(error: unknown): string {
  const status = statusOf(error);
  if (status === 404) return 'La scheda non c’è più. Ho aggiornato l’elenco.';
  if (status === 409) return 'Questa scheda non è più una bozza. Ho aggiornato l’elenco.';
  return 'Non sono riuscito a proporre la scheda. Riprova.';
}

function withdrawFailure(error: unknown): string {
  const status = statusOf(error);
  if (status === 404) return 'La scheda non c’è più. Ho aggiornato l’elenco.';
  if (status === 409) return 'Questa scheda non si può più ritirare. Ho aggiornato l’elenco.';
  return 'Non sono riuscito a ritirare la proposta. Riprova.';
}

// The destructive action keeps its red (a functional colour) on `Button`'s outline.
const DANGER = 'border-red-300 text-red-700 hover:border-red-400 hover:bg-red-50 hover:text-red-800 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-900/20 dark:hover:text-red-200';
/**
 * A card, read like the law it rests on: the article it rests on as a source line, then the
 * question and the answer in the reader's serif, set apart by one rule. Question, answer and
 * explanation are plain text, left to React as text nodes.
 *
 * A draft may be edited, proposed to the community and deleted, an archived card deleted; a
 * proposed card may only be withdrawn (it goes back to a draft); a validated or «da rivedere» card
 * is kept (spec D5, D6). Proposing asks the user to accept the server's current notice first.
 */
export function CardDetail({ card, onBack, onEdit, onDelete, onOpenAnchor, onChanged, rilieviFailed = false, onRetryRilievi }: CardDetailProps) {
  const canEdit = card.stato === 'BOZZA_PERSONALE';
  const canDelete = canEdit || card.stato === 'ARCHIVIATA';
  const canPropose = card.stato === 'BOZZA_PERSONALE';
  const canWithdraw = card.stato === 'PROPOSTA_COMMUNITY';
  // The proposal's question belongs to the card it was asked for: another card selected never inherits it. `text` is the
  // notice still to accept; null when it is accepted already and only the author's tick is asked.
  const [asked, setAsked] = useState<{ cardId: string; text: TestoDaAccettare | null } | null>(null);
  const proposing = asked !== null && asked.cardId === card.id;
  const notice = proposing ? asked.text : null;
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  // The buttons the confirmations grow from and give the focus back to (LC85).
  const [confirmFrom, setConfirmFrom] = useState<HTMLElement | null>(null);
  const [pending, setPending] = useState(false);
  // A second click before the first answer (the confirm button stays through the dialog's exit
  // animation) must not send a second request: state would still read idle in the same tick.
  const inFlight = useRef(false);

  // «Proponi alla comunità» asks first, always: the author's tick on every proposal, and the notice when this person has
  // not accepted its current version. Which of the two is the server's to say (`GET /lingo/testi`).
  const openProposal = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      const current = await studiaService.text('PROPOSTA_SCHEDA');
      setAsked({ cardId: card.id, text: current.accettata ? null : current });
    } catch (error) {
      onChanged(proposeFailure(error), 'error');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  // Sent with the author's tick (the dialog enables nothing without it) and, when the notice was accepted just now, its
  // version. The server may still answer a newer notice (an administrator saved one meanwhile): the dialog shows it, unticked.
  const propose = async (acceptedTextId?: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      const outcome = await studiaService.propose(card.id, true, acceptedTextId);
      if ('richiedeTesto' in outcome) {
        setAsked({ cardId: card.id, text: outcome.richiedeTesto });
        return;
      }
      setAsked(null);
      // The points ride on the message (G1c), once per card in its life: a card proposed again earns none.
      const gain = gainOf(card.id, outcome.xp);
      if (outcome.xp) recordXpSeen(outcome.xp);
      onChanged(gain ? `Scheda proposta alla comunità · ${gainWords(gain)}` : 'Scheda proposta alla comunità', 'success');
    } catch (error) {
      setAsked(null);
      onChanged(proposeFailure(error), 'error');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const withdraw = async () => {
    setConfirmWithdraw(false);
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      await studiaService.withdraw(card.id);
      onChanged('Proposta ritirata: la scheda è di nuovo una bozza', 'success');
    } catch (error) {
      onChanged(withdrawFailure(error), 'error');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const format = formatOf(card);

  return (
    <article aria-label="Scheda" className={cn(TILE, 'space-y-5 p-4 md:p-6')}>
      <div className="flex flex-wrap items-center gap-2">
        {onBack && (
          <Button type="button" variant="quiet" icon={<ArrowLeft size={16} aria-hidden />} onClick={onBack} className="-ml-2 px-2">
            Indietro
          </Button>
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {canEdit && (
            <Button type="button" variant="secondary" onClick={onEdit} className="whitespace-nowrap">
              Modifica
            </Button>
          )}
          {canPropose && (
            <Button type="button" onClick={() => void openProposal()} disabled={pending} className="whitespace-nowrap">
              Proponi alla comunità
            </Button>
          )}
          {canWithdraw && (
            <Button type="button" variant="secondary" onClick={(event) => { setConfirmFrom(event.currentTarget); setConfirmWithdraw(true); }} disabled={pending} className="whitespace-nowrap">
              Ritira
            </Button>
          )}
          {/* No confirmation (LC89, L-80): the card goes to the trash and the notification offers «Annulla». */}
          {canDelete && (
            <Button type="button" variant="secondary" onClick={onDelete} className={cn('whitespace-nowrap', DANGER)}>
              Elimina
            </Button>
          )}
        </div>
      </div>

      {card.nascosta && (
        <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-900/20 dark:text-amber-200">
          <span className="font-semibold">Nascosta dai moderatori</span>: {motivoNascosta(card.nascosta.motivo)}. Non la vede nessun altro, finché non viene mostrata di nuovo.
        </p>
      )}

      {card.generataConIa && <AiLabel />}

      <CardContent card={card} onOpenAnchor={onOpenAnchor} />

      {rilieviFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700 dark:text-red-400">
          <p>Non ho potuto leggere i rilievi dei validatori.</p>
          <Button type="button" variant="secondary" onClick={onRetryRilievi}>
            Riprova
          </Button>
        </div>
      )}

      {card.rilievi && card.rilievi.length > 0 && (
        <section aria-labelledby={`rilievi-${card.id}`}>
          <h4 id={`rilievi-${card.id}`} className={PART_HEADING}>Rilievi dei validatori</h4>
          <ul className="space-y-3">
            {card.rilievi.map((rilievo, index) => (
              <li key={index} className={MEASURE}>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{RILIEVO_LABEL[rilievo.giudizio]}</span>
                  {' · '}
                  <time dateTime={rilievo.createdAt}>{formatDateForDisplay(todayInRome(new Date(rilievo.createdAt)))}</time>
                </p>
                <p className="whitespace-pre-line break-words text-sm text-slate-700 dark:text-slate-300">{rilievo.motivazione}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 pt-3 text-sm dark:border-slate-800', MUTED_TEXT)}>
        <span className="min-w-0 break-words">{MATERIA_LABEL[card.materia]} · {card.istituto} · {TIPO_LABEL[card.tipo]} · {FORMATO_LABEL[format]}</span>
        <CardValidation card={card} />
        {/* A server from before the counts gives the approvals alone. */}
        {!card.validazione && typeof card.approvazioni === 'number' && card.stato === 'PROPOSTA_COMMUNITY' && <span>Approvazioni: {card.approvazioni}</span>}
        {!card.validazione && typeof card.approvazioni === 'number' && card.stato === 'VALIDATA' && <span>Validata da {card.approvazioni}</span>}
        <ClaudeMark createdBy={card.origine} />
      </div>

      {notice && <AcceptTextDialog text={notice} busy={pending} alsoConfirm={SENZA_DATI_PERSONALI} onAccept={(textId) => void propose(textId)} onCancel={() => setAsked(null)} />}
      {proposing && !notice && (
        <ConfirmTickDialog
          title="Proponi alla comunità"
          message="La scheda sarà pubblica. Prima di pubblicarla, conferma:"
          label={SENZA_DATI_PERSONALI}
          action="Pubblica"
          busy={pending}
          onConfirm={() => void propose()}
          onCancel={() => setAsked(null)}
        />
      )}
      <ConfirmDialog
        open={confirmWithdraw}
        origin={confirmFrom}
        variant="danger"
        title="Ritirare la proposta?"
        message="La scheda torna una tua bozza; i voti ricevuti si perdono."
        confirmLabel="Ritira"
        focusCancel
        onConfirm={() => void withdraw()}
        onCancel={() => setConfirmWithdraw(false)}
      />
    </article>
  );
}

import { useRef, useState } from 'react';
import { ArrowLeft, Check, Plus, ThumbsDown, ThumbsUp } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { comunitaService, explain } from '../../../services/comunitaService';
import type { SchedaPubblica } from '../../../types/comunita';
import type { AncoraScheda } from '../../../types/studia';
import { Button } from '../../ui/Button';
import { ClaudeMark } from '../../ui/ClaudeMark';
import { ReportButton } from '../search/discussionControls';
import { CardContent } from './CardContent';
import { AiLabel } from '../../ui/AiLabel';
import { CardValidation } from './CardValidation';
import { MUTED_TEXT, TILE } from './progress/tokens';
import { FORMATO_LABEL, MATERIA_LABEL, TIPO_LABEL, formatOf } from './studiaLabels';
import { LICENZA_URL, authorLine } from './communityLabels';

export interface CommunityCardDetailProps {
  card: SchedaPubblica;
  /** A phone shows the detail alone: «Indietro» returns to the list. */
  onBack?: () => void;
  /** Opens the anchor's article in the reader. */
  onOpenAnchor: (anchor: AncoraScheda) => void;
  /** The card as the answers (or the optimistic guess) leave it: the caller keeps its list and its copy in step. */
  onPatch: (changes: Partial<SchedaPubblica>) => void;
}

type Note = { text: string; tone: 'error' | 'success' };

/**
 * A community card read whole, with the three things a reader does with it: «Utile» / «Non utile» (a vote is a toggle,
 * answered at once and put back if the server refuses), «Aggiungi al mio ripasso» / «Nel mio ripasso», and «Segnala» (the
 * Forum's question and reasons, `ReportButton`). Not on one's own card, which the server refuses: it shows the score
 * only. The refusals are said as the server words them (the day's limit, a second report). The licence is in small print
 * with its link.
 */
export function CommunityCardDetail({ card, onBack, onOpenAnchor, onPatch }: CommunityCardDetailProps) {
  const [note, setNote] = useState<Note | null>(null);
  // One vote or addition at a time: a second click before the answer must not send a second request.
  // One request in flight per action: a vote and an addition never swallow each other's click.
  const voteInFlight = useRef(false);
  const addInFlight = useRef(false);
  const format = formatOf(card);

  const vote = async (target: 1 | -1) => {
    if (voteInFlight.current) return;
    voteInFlight.current = true;
    setNote(null);
    const next = card.mioVoto === target ? 0 : target;
    const before = { punteggio: card.punteggio, mioVoto: card.mioVoto };
    onPatch({ mioVoto: next, punteggio: card.punteggio + next - card.mioVoto });
    try {
      onPatch(await comunitaService.vote(card.id, next));
    } catch (error) {
      onPatch(before);
      setNote({ text: explain(error, 'Non sono riuscito a registrare il voto. Riprova.'), tone: 'error' });
    } finally {
      voteInFlight.current = false;
    }
  };

  const toggleAdded = async () => {
    if (addInFlight.current) return;
    addInFlight.current = true;
    setNote(null);
    const before = card.aggiunta;
    onPatch({ aggiunta: !before });
    try {
      if (before) await comunitaService.remove(card.id);
      else await comunitaService.add(card.id);
    } catch (error) {
      onPatch({ aggiunta: before });
      setNote({ text: explain(error, before ? 'Non sono riuscito a toglierla dal ripasso. Riprova.' : 'Non sono riuscito ad aggiungerla al ripasso. Riprova.'), tone: 'error' });
    } finally {
      addInFlight.current = false;
    }
  };

  // Resolves false when the report was not sent: the question stays, with what was written.
  const report = async (motivo: Parameters<typeof comunitaService.report>[1], dettagli?: string) => {
    setNote(null);
    try {
      await comunitaService.report(card.id, motivo, dettagli);
      setNote({ text: 'Segnalazione inviata ai moderatori.', tone: 'success' });
      return true;
    } catch (error) {
      setNote({ text: explain(error, 'Non sono riuscito a inviare la segnalazione. Riprova.'), tone: 'error' });
      return false;
    }
  };

  return (
    <article aria-label="Scheda della comunità" className={cn(TILE, 'space-y-5 p-4 md:p-6')}>
      {onBack && (
        <div className="flex">
          <Button type="button" variant="quiet" icon={<ArrowLeft size={16} aria-hidden />} onClick={onBack} className="-ml-2 px-2">
            Indietro
          </Button>
        </div>
      )}

      {card.generataConIa && <AiLabel />}

      <CardContent card={card} onOpenAnchor={onOpenAnchor} />

      <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {card.mia ? (
          <p className={cn('text-sm', MUTED_TEXT)}>
            È una tua scheda: la vedono tutti gli utenti. Punteggio: <span className="font-semibold text-slate-800 dark:text-slate-100">{card.punteggio}</span>.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              aria-pressed={card.mioVoto === 1}
              icon={<ThumbsUp size={16} aria-hidden />}
              onClick={() => void vote(1)}
              className={cn(card.mioVoto === 1 && 'bg-primary-100 text-primary-700 hover:bg-primary-100 dark:bg-primary-900/40 dark:text-primary-300')}
            >
              Utile
            </Button>
            <Button
              type="button"
              variant="secondary"
              aria-pressed={card.mioVoto === -1}
              icon={<ThumbsDown size={16} aria-hidden />}
              onClick={() => void vote(-1)}
              className={cn(card.mioVoto === -1 && 'bg-primary-100 text-primary-700 hover:bg-primary-100 dark:bg-primary-900/40 dark:text-primary-300')}
            >
              Non utile
            </Button>
            <span className={cn('text-sm', MUTED_TEXT)}>
              Punteggio: <span className="font-semibold text-slate-800 dark:text-slate-100">{card.punteggio}</span>
            </span>
          </div>
        )}
        {!card.mia && (
          <div className="flex flex-wrap items-start gap-2">
            <Button
              type="button"
              variant={card.aggiunta ? 'quiet' : 'primary'}
              icon={card.aggiunta ? <Check size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
              onClick={() => void toggleAdded()}
            >
              {card.aggiunta ? 'Nel mio ripasso' : 'Aggiungi al mio ripasso'}
            </Button>
            <ReportButton label="Segnala la scheda" onReport={report} />
          </div>
        )}
        {note && (
          <p role={note.tone === 'error' ? 'alert' : 'status'} className={cn('text-sm', note.tone === 'error' ? 'text-red-700 dark:text-red-400' : 'text-green-700 dark:text-green-400')}>
            {note.text}
          </p>
        )}
      </div>

      <div className={cn('grid gap-1 border-t border-slate-100 pt-3 text-sm dark:border-slate-800', MUTED_TEXT)}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="min-w-0 break-words">{MATERIA_LABEL[card.materia]} · {card.istituto} · {TIPO_LABEL[card.tipo]} · {FORMATO_LABEL[format]}</span>
          <CardValidation card={card} />
          <ClaudeMark createdBy={card.origine} />
        </div>
        <p className="break-words">{card.autore.identity === 'hidden' ? 'Autore non indicato' : `Scheda di ${authorLine(card.autore)}`}</p>
        {card.licenza && (
          <p className="text-xs">
            Licenza{' '}
            <a href={LICENZA_URL[card.licenza]} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-slate-700 dark:hover:text-slate-200">
              {card.licenza}
            </a>
          </p>
        )}
      </div>
    </article>
  );
}

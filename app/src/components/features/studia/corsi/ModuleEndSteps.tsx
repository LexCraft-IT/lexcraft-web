import { useId } from 'react';
import { cn } from '../../../../lib/utils';
import type { Chiave, DomandaModulo, ModuloLezione, RispostaAperta } from '../../../../types/corsi';
import { Textarea } from '../../../ui/Textarea';
import { BLOCK_HEADING, FOCUS_RING, MUTED_TEXT, TILE } from '../progress/tokens';
import { thePercent } from './corsiLabels';
import { OPEN_QUESTION_PERCENT, flaggedCount, quizScore } from './moduleSteps';
import { RecallQuestion, type FaseRichiamo } from './RecallStep';
import { RubricTicks } from './RubricTicks';

const TITLE = 'break-words font-serif text-2xl font-medium tracking-tight text-slate-900 focus:outline-none md:text-3xl dark:text-slate-50';
const TEXT = 'max-w-measure text-base leading-relaxed text-slate-700 dark:text-slate-300';
const WRITTEN = 'whitespace-pre-wrap break-words font-serif text-base leading-relaxed text-slate-900 dark:text-slate-100';

type HeadingRef = (el: HTMLHeadingElement | null) => void;
interface Answering {
  onAnswer: (domandaId: string, scelta: Chiave) => Promise<void>;
  onFlag: (domandaId: string) => Promise<void>;
  headingRef: HeadingRef;
}

/** The module's quiz (§5, step 5): every question on one page, each graded by the server as it is answered. */
export function QuizStep({ quiz, onAnswer, onFlag, headingRef }: Answering & { quiz: readonly DomandaModulo[] }) {
  const score = quizScore(quiz);
  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="grid grid-cols-1 gap-2">
        <h1 ref={headingRef} tabIndex={-1} className={TITLE}>
          Il quiz
        </h1>
        <p className={TEXT}>
          {score.completo ? `${score.giuste} giuste su ${score.totale}: ${thePercent(score.percentuale)}.` : 'Rispondi a tutte le domande. Ogni risposta si dà una volta sola, e vedi subito la spiegazione.'}
        </p>
      </div>
      <ol className="grid grid-cols-1 gap-6">
        {quiz.map((domanda, i) => (
          <li key={domanda.id}>
            <RecallQuestion domanda={domanda} numero={i + 1} totale={quiz.length} onAnswer={(scelta) => onAnswer(domanda.id, scelta)} onFlag={() => onFlag(domanda.id)} />
          </li>
        ))}
      </ol>
    </div>
  );
}

interface OpenQuestionStepProps extends Answering {
  domanda: DomandaModulo;
  fase: FaseRichiamo;
  scritto: string;
  onScritto: (value: string) => void;
  /** Under 70% in the quiz the question's options come after the writing (§5, step 6). */
  hybrid: boolean;
  modello: RispostaAperta | null;
  ticks: readonly number[];
  onToggle: (i: number) => void;
  /** The module is done: the rubric no longer changes. */
  closed: boolean;
}

/**
 * The open question (§5, step 6): written from memory, then — under 70% in the quiz — chosen among its options, then
 * compared with the model answer and the rubric. What is written never leaves the browser (§8).
 */
export function OpenQuestionStep({ domanda, fase, scritto, onScritto, hybrid, modello, ticks, onToggle, closed, onAnswer, onFlag, headingRef }: OpenQuestionStepProps) {
  const id = useId();
  return (
    <div className="grid grid-cols-1 gap-6">
      <h1 ref={headingRef} tabIndex={-1} className={TITLE}>
        {fase === 'domande' ? 'Ora scegli la risposta' : fase === 'confronta' ? 'Confronta con la risposta modello' : 'Una domanda aperta'}
      </h1>
      {fase === 'scrivi' && (
        <div className="grid grid-cols-1 gap-2">
          <p id={id} className="max-w-measure break-words font-serif text-lg leading-snug text-slate-900 dark:text-slate-50">
            {domanda.testo}
          </p>
          <Textarea label="La tua risposta" aria-describedby={id} value={scritto} onChange={(event) => onScritto(event.target.value)} rows={6} className="max-w-measure" />
          <p className={cn('max-w-measure text-sm', MUTED_TEXT)}>
            Tre o quattro righe a memoria: la questione, la regola, l’esito. Resta solo in questa scheda del browser e non viene inviato.
            {hybrid && ` Nel quiz sei sotto il ${OPEN_QUESTION_PERCENT}%: dopo aver scritto, scegli anche tra le opzioni.`}
          </p>
        </div>
      )}
      {fase === 'domande' && (
        <RecallQuestion domanda={domanda} numero={1} totale={1} onAnswer={(scelta) => onAnswer(domanda.id, scelta)} onFlag={() => onFlag(domanda.id)} />
      )}
      {fase === 'confronta' && modello && (
        <>
          <p className="max-w-measure break-words font-serif text-lg leading-snug text-slate-900 dark:text-slate-50">{domanda.testo}</p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section aria-labelledby={`${id}-scritto`} className={cn(TILE, 'grid content-start gap-2 p-4')}>
              <h2 id={`${id}-scritto`} className={BLOCK_HEADING}>
                Quello che hai scritto
              </h2>
              {scritto.trim() === '' ? <p className={cn('text-sm', MUTED_TEXT)}>Non hai scritto nulla in questa pagina.</p> : <p className={WRITTEN}>{scritto}</p>}
            </section>
            <section aria-labelledby={`${id}-modello`} className={cn(TILE, 'grid content-start gap-2 p-4')}>
              <h2 id={`${id}-modello`} className={BLOCK_HEADING}>
                La risposta modello
              </h2>
              <p className={WRITTEN}>{modello.rispostaModello}</p>
            </section>
          </div>
          <fieldset className={cn(TILE, 'grid min-w-0 grid-cols-1 gap-2 p-4')}>
            <legend className="px-1 text-sm font-semibold text-slate-800 dark:text-slate-100">Che cosa c’era nella tua risposta</legend>
            <RubricTicks rubric={modello.rubrica} ticks={ticks} onToggle={onToggle} disabled={closed} />
            <p className={cn('text-sm', MUTED_TEXT)}>Serve solo a te: non dà punteggio.</p>
          </fieldset>
        </>
      )}
    </div>
  );
}

const JUDGEMENTS = [1, 2, 3, 4, 5] as const;

interface EndStepProps {
  modulo: ModuloLezione;
  giudizio: number | null;
  onGiudizio: (value: number) => void;
  nota: string;
  onNota: (value: string) => void;
  headingRef: HeadingRef;
}

/** The module's end (§5, step 7): the quiz's result, the judgement of the drafts, then that the module is done. */
export function EndStep({ modulo, giudizio, onGiudizio, nota, onNota, headingRef }: EndStepProps) {
  const id = useId();
  const score = quizScore(modulo.quiz);
  const done = modulo.stato === 'fatto';
  const flagged = flaggedCount(modulo);
  if (modulo.ritirato) {
    return (
      <div className="grid grid-cols-1 gap-2">
        <h1 ref={headingRef} tabIndex={-1} className={TITLE}>
          Hai finito di rileggere
        </h1>
        <p className={TEXT}>Hai ritirato questo modulo: il quiz non si fa più, conta la correzione.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="grid grid-cols-1 gap-2">
        <h1 ref={headingRef} tabIndex={-1} className={TITLE}>
          {done ? 'Modulo finito' : score.completo ? 'Sei alla fine del modulo' : 'Manca ancora il quiz'}
        </h1>
        {score.completo ? (
          <p className={TEXT}>
            Quiz: {score.giuste} giuste su {score.totale}, {thePercent(score.percentuale)}.
            {done && score.percentuale >= OPEN_QUESTION_PERCENT && ' Vale per la missione «Completa un modulo».'}
          </p>
        ) : (
          <p className={TEXT}>
            Hai risposto a {score.risposte} domande su {score.totale}: si conclude quando ci sono tutte.
          </p>
        )}
        {done && <p className={TEXT}>Le schede di questo modulo entrano nel ripasso dal giorno dopo. Le competenze si acquisiscono con le risposte date in giorni diversi.</p>}
        {flagged > 0 && <p className={TEXT}>{flagged === 1 ? 'Hai segnalato una domanda: il tuo assistente la può leggere.' : `Hai segnalato ${flagged} domande: il tuo assistente le può leggere.`}</p>}
      </div>
      {!done && score.completo && (
        <section aria-labelledby={`${id}-giudizio`} className={cn(TILE, 'grid grid-cols-1 gap-4 p-4 md:p-5')}>
          <h2 id={`${id}-giudizio`} className={BLOCK_HEADING}>
            Com’era questo modulo? (facoltativo)
          </h2>
          <fieldset className="grid min-w-0 grid-cols-1 gap-2">
            <legend className="text-sm text-slate-700 dark:text-slate-300">Da 1, da rifare, a 5, ottimo</legend>
            <div className="flex flex-wrap gap-2">
              {JUDGEMENTS.map((n) => (
                <label key={n} className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 text-base text-slate-900 dark:border-slate-700 dark:text-slate-100">
                  {/* bare-input: a radio of the judgement, the number its label. */}
                  <input type="radio" name={`${id}-voto`} value={n} checked={giudizio === n} onChange={() => onGiudizio(n)} className={cn('h-5 w-5 accent-primary-800 dark:accent-primary-300', FOCUS_RING)} />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          {giudizio !== null && (
            <Textarea
              label="Una nota per il tuo assistente: che cosa correggere"
              helperText="Il giudizio e la nota si salvano con il modulo, e li legge l’app AI collegata."
              value={nota}
              onChange={(event) => onNota(event.target.value)}
              rows={3}
              maxLength={1000}
            />
          )}
        </section>
      )}
    </div>
  );
}

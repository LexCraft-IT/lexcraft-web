import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CopyableCode } from '../../../../features/connections/CopyableCode';
import { cn } from '../../../../lib/utils';
import { todayInRome } from '../../../../utils/dateUtils';
import { buttonClassName } from '../../../ui/buttonStyles';
import { Button } from '../../../ui/Button';
import { FIELD_LABEL } from '../../../ui/controlStyles';
import { Input } from '../../../ui/Input';
import { SegmentedTabs } from '../../../ui/SegmentedTabs';
import { Select } from '../../../ui/Select';
import { Textarea } from '../../../ui/Textarea';
import { SubjectOptions } from '../SubjectOptions';
import { BLOCK_HEADING, FOCUS_RING, MUTED_TEXT, TILE } from '../progress/tokens';
import { CoursesConnection } from './CoursesConnection';
import { CoursesGate } from './CoursesGate';
import { COURSES_PATH } from './corsiLabels';
import {
  EMPTY_BRIEF, GOAL_LABEL, LEVEL_LABEL, MINUTES, coursePrompt, daysLeft, minutesOf, missingAnswers, readCourseBrief, saveCourseBrief, suggestedModules,
  type CourseBrief, type Goal, type Level,
} from './courseBrief';
import { useDeclaration } from './useDeclaration';

/**
 * «Nuovo percorso» (`/learn/percorsi/nuovo`; core spec `2026-12-22-learn-courses-community-design` §3): the questions a
 * course needs answered, and beside them the request for the user's own assistant, written as they answer. The course is
 * still created by the assistant: nothing of this page is sent to LexCraft, the draft stays on the device. What is
 * missing is listed, never refused: the request has the assistant ask for it.
 */
export function NewCoursePage() {
  return (
    <CoursesGate>
      <NewCourse />
    </CoursesGate>
  );
}

const CHECK_ROW = cn('flex min-h-[44px] items-center gap-3 text-sm text-slate-800 dark:text-slate-100');
const CHECKBOX = 'size-4 shrink-0 dark:[color-scheme:dark]';

function NewCourse() {
  const [brief, setBrief] = useState<CourseBrief>(readCourseBrief);
  const today = todayInRome();
  const ids = useId();
  useEffect(() => saveCourseBrief(brief), [brief]);

  const set = <K extends keyof CourseBrief>(key: K, value: CourseBrief[K]) => setBrief((now) => ({ ...now, [key]: value }));
  const fieldId = (key: keyof CourseBrief) => `${ids}-${key}`;
  const missing = missingAnswers(brief, today);
  const modules = suggestedModules(brief, today);
  const started = JSON.stringify(brief) !== JSON.stringify(EMPTY_BRIEF);
  const pastDay = !brief.senzaScadenza && brief.scadenza !== '' && daysLeft(brief, today) === null;
  const badMinutes = brief.minuti !== '' && minutesOf(brief) === null;

  return (
    <div className="grid grid-cols-1 items-start gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="grid grid-cols-1 gap-1 lg:col-span-2">
        <h2 className={BLOCK_HEADING}>Nuovo percorso</h2>
        <p className={cn('text-sm', MUTED_TEXT)}>Rispondi, copia la richiesta e incollala nella chat con il tuo assistente: il percorso lo scrive lui, e lo ritrovi qui.</p>
      </div>
      <form aria-label="Richiesta del percorso" onSubmit={(event) => event.preventDefault()} className="grid grid-cols-1 gap-4">
        <Part number={1} title="Che cosa vuoi studiare">
          <Select id={fieldId('materia')} label="Materia" value={brief.materia} onChange={(e) => set('materia', e.target.value as CourseBrief['materia'])}>
            <option value="" disabled>Scegli la materia</option>
            <SubjectOptions />
          </Select>
          <Input id={fieldId('argomento')} label="Argomento" value={brief.argomento} maxLength={300} onChange={(e) => set('argomento', e.target.value)} helperText="Più è preciso, più il percorso è utile: «La responsabilità del debitore», non «Obbligazioni»." />
        </Part>

        <Part number={2} title="Perché, ed entro quando">
          <Select id={fieldId('obiettivo')} label="Obiettivo" value={brief.obiettivo} onChange={(e) => set('obiettivo', e.target.value as Goal)}>
            <option value="" disabled>Scegli l’obiettivo</option>
            {Object.entries(GOAL_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
          <Input id={fieldId('obiettivoNota')} label="Che cosa vuoi saper fare alla fine (facoltativo)" value={brief.obiettivoNota} maxLength={300} onChange={(e) => set('obiettivoNota', e.target.value)} />
          <Input
            id={fieldId('scadenza')} type="date" label="Scadenza o data dell’esame" value={brief.scadenza} min={today} disabled={brief.senzaScadenza}
            onChange={(e) => set('scadenza', e.target.value)} error={pastDay ? 'Scegli un giorno dopo oggi.' : undefined}
          />
          <label className={CHECK_ROW}>
            <input type="checkbox" checked={brief.senzaScadenza} onChange={(e) => set('senzaScadenza', e.target.checked)} className={CHECKBOX} />
            Non ho una scadenza
          </label>
        </Part>

        <Part number={3} title="Da dove parti e quanto tempo hai">
          <div id={fieldId('livello')} tabIndex={-1} className="grid grid-cols-1 gap-1 focus:outline-none">
            <p aria-hidden className={FIELD_LABEL}>Livello di partenza</p>
            <SegmentedTabs<Level | ''>
              label="Livello di partenza" value={brief.livello} onChange={(level) => set('livello', level)}
              tabs={(Object.keys(LEVEL_LABEL) as Level[]).map((level) => ({ id: level, label: LEVEL_LABEL[level] }))}
              className="w-full" tabClassName="min-h-[44px] flex-1 px-2.5"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id={fieldId('minuti')} type="number" inputMode="numeric" min={MINUTES.min} max={MINUTES.max} step={5} label="Minuti al giorno" value={brief.minuti}
              onChange={(e) => set('minuti', e.target.value)} error={badMinutes ? `Un numero intero da ${MINUTES.min} a ${MINUTES.max}.` : undefined}
            />
            <Select id={fieldId('giorni')} label="Giorni a settimana" value={brief.giorni} onChange={(e) => set('giorni', e.target.value)}>
              <option value="" disabled>Scegli</option>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </div>
          {modules !== null && (
            <p className={cn('text-sm', MUTED_TEXT)}>
              Con questo tempo {modules === 1 ? 'ci sta 1 modulo' : `ci stanno circa ${modules} moduli`}, uno per giorno di studio, più i ripassi e l’esame finale.
            </p>
          )}
        </Part>

        <Part number={4} title="Da quali materiali">
          <Textarea
            id={fieldId('materiali')} rows={4} label="I tuoi materiali, uno per riga" value={brief.materiali} maxLength={4000} onChange={(e) => set('materiali', e.target.value)}
            helperText="Appunti, dispense, sentenze, leggi. Scrivi qui i nomi, poi allega i file alla chat con il tuo assistente: LexCraft non li riceve."
          />
          <label className={cn(CHECK_ROW, 'items-start py-2')}>
            <input id={fieldId('diritto')} type="checkbox" checked={brief.diritto} onChange={(e) => set('diritto', e.target.checked)} className={cn(CHECKBOX, 'mt-0.5')} />
            Ho il diritto di usare questi materiali per studiare, e non contengono dati di clienti.
          </label>
        </Part>

        <Part number={5} title="Come preferisci studiare">
          <Textarea
            id={fieldId('preferenze')} rows={3} label="Preferenze (facoltative)" value={brief.preferenze} maxLength={2000} onChange={(e) => set('preferenze', e.target.value)}
            helperText="Per esempio: molti casi pratici, le sentenze più recenti, confronti tra istituti simili."
          />
        </Part>
      </form>

      <section aria-labelledby={`${ids}-prompt`} className={cn(TILE, 'grid grid-cols-1 gap-4 p-5 lg:sticky lg:top-4')}>
        <h2 id={`${ids}-prompt`} className={BLOCK_HEADING}>
          La richiesta per il tuo assistente
        </h2>
        {missing.length > 0 ? (
          <div className="grid grid-cols-1 gap-1 text-sm text-slate-700 dark:text-slate-300">
            <p>{missing.length === 1 ? 'Manca una risposta.' : `Mancano ${missing.length} risposte.`} Puoi copiare lo stesso: l’assistente te le chiederà.</p>
            <ul aria-label="Che cosa manca" className="flex flex-wrap gap-x-4">
              {missing.map(({ field, words }) => (
                <li key={field}>
                  {/* bare-button: one missing answer, words in a list, which take the focus to its field. */}
                  <button type="button" onClick={() => focusField(fieldId(field))} className={cn('min-h-[44px] font-medium underline underline-offset-2', FOCUS_RING)}>
                    {words}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-slate-700 dark:text-slate-300">C’è tutto. Copia la richiesta e incollala nella chat, con i file.</p>
        )}
        <div className="max-h-[28rem] overflow-y-auto">
          <CopyableCode code={coursePrompt(brief, today)} label="la richiesta per il tuo assistente" prose />
        </div>
        <DeclarationLine />
        <CoursesConnection />
        <div className="flex flex-wrap items-center gap-3">
          <Link to={COURSES_PATH} className={buttonClassName('secondary', 'lg')}>
            Torna ai percorsi
          </Link>
          {started && (
            <Button type="button" variant="quiet" size="lg" onClick={() => setBrief(EMPTY_BRIEF)}>
              Svuota le risposte
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

/** A segmented row's focus is its chosen (or first) segment; any other field takes it itself. */
function focusField(id: string) {
  const field = document.getElementById(id);
  const target = field?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]') ?? field;
  target?.focus();
  target?.scrollIntoView?.({ block: 'center' });
}

function Part({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <fieldset className={cn(TILE, 'min-w-0 p-5')}>
      <legend className="sr-only">{title}</legend>
      <div className="grid grid-cols-1 gap-4">
        <h2 aria-hidden className={BLOCK_HEADING}>
          {number}. {title}
        </h2>
        {children}
      </div>
    </fieldset>
  );
}

/** The declaration on study material: until it is accepted the assistant's creating tool refuses, so it is said here. */
function DeclarationLine() {
  const { state } = useDeclaration();
  if (state.status !== 'ready' || state.text.accettata) return null;
  return (
    <p role="note" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
      Prima accetta la dichiarazione sul materiale di studio in{' '}
      <Link to={COURSES_PATH} className={cn('-my-3 inline-block py-3 font-medium underline underline-offset-2', FOCUS_RING)}>
        Percorsi
      </Link>
      : finché non lo fai, l’assistente non può creare il percorso.
    </p>
  );
}

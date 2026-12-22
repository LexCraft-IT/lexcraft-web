import { useCallback, useEffect, useId, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Timer, X } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import type { Traccia } from '../../../../types/tracce';
import { saveBlob } from '../../../../utils/saveBlob';
import { Button } from '../../../ui/Button';
import { Textarea } from '../../../ui/Textarea';
import { WireConfirm } from '../../../ui/wireConfirm/WireConfirm';
import { LessonBar } from '../GradeBar';
import { BLOCK_HEADING, MUTED_TEXT, SUCCESS_TEXT, TILE } from '../progress/tokens';
import { MATERIA_LABEL } from '../studiaLabels';
import { CorrectionHelp } from '../tracce/CorrectionHelp';
import { provaLine, tracePath } from '../tracce/tracceLabels';
import { clockWords, countWords, durationFrom, formatClock, momentOf, remainingSeconds, thresholdPassed } from './simulationClock';
import { clearDraft, loadDraft, saveDraft, type SimulationDraft } from './simulationDraft';

const COLUMN = 'mx-auto w-full max-w-3xl';
const TITLE = 'break-words font-serif text-2xl font-medium tracking-tight text-slate-900 focus:outline-none md:text-3xl dark:text-slate-50';
const TEXT = 'max-w-measure text-base leading-relaxed text-slate-700 dark:text-slate-300';
const LEGAL_TEXT = 'whitespace-pre-wrap break-words font-serif text-lg leading-relaxed text-slate-900 dark:text-slate-100';

/** The essay is saved this long after the last key. */
const SAVE_AFTER_MS = 800;
/** How long the bar says that copying and pasting are not allowed. */
const NOTICE_MS = 4000;
/** Under this the clock takes the warning's colour. */
const LAST_MINUTES = 15 * 60;

const hourOf = (ms: number) => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const words = (n: number) => (n === 1 ? '1 parola' : `${n.toLocaleString('it-IT')} parole`);

type Confirm = { kind: 'consegna' | 'esci' | 'nuova'; origin: HTMLElement | null };

/**
 * The simulation of the written test on a trace (`SimulationPage` reads it), in three moments: the conditions and
 * «Inizia la simulazione»; the writing, with the trace beside the essay, the clock counting down, the essay saved in
 * this browser as it is typed, no copying and no pasting; the hand-in, by the trainee or by the clock, and what to do
 * next (the correction is the trainee's own AI's, `CorrectionHelp`). Nothing is sent to the server.
 */
export function SimulationSession({ trace }: { trace: Traccia }) {
  const navigate = useNavigate();
  const home = tracePath(trace.id);
  const { search } = useLocation();
  const [draft, setDraft] = useState<SimulationDraft | null>(() => loadDraft(trace.id));
  const [now, setNow] = useState(() => Date.now());
  const [saveFailed, setSaveFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const [said, setSaid] = useState('');
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const latest = useRef(draft);
  /** The essay as the browser last stored it: what differs is still to save. */
  const storedText = useRef(draft?.text ?? '');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ids = useId();

  const phase = draft === null ? 'inizio' : draft.deliveredAt !== null ? 'consegnato' : 'scrittura';
  const writing = phase === 'scrittura';
  const remaining = draft && writing ? remainingSeconds(draft.startedAt, draft.durationSeconds, now) : 0;

  /** Writes the draft to the browser and to the page together. */
  const store = useCallback(
    (next: SimulationDraft) => {
      const saved = { ...next, savedAt: Date.now() };
      const ok = saveDraft(saved);
      setSaveFailed(!ok);
      latest.current = ok ? saved : next;
      if (ok) storedText.current = saved.text;
      setDraft(latest.current);
    },
    [],
  );

  const deliver = useCallback(
    (by: 'candidato' | 'tempo') => {
      const current = latest.current;
      if (!current || current.deliveredAt !== null) return;
      const end = current.startedAt + current.durationSeconds * 1000;
      store({ ...current, deliveredAt: by === 'tempo' ? end : Math.min(Date.now(), end), deliveredBy: by });
      setConfirm(null);
    },
    [store],
  );

  // The clock: one reading a second while writing; at zero the essay is handed in as it is.
  useEffect(() => {
    if (!writing) return;
    const tick = () => {
      const current = latest.current;
      if (!current) return;
      const at = Date.now();
      setNow((before) => {
        const mark = thresholdPassed(remainingSeconds(current.startedAt, current.durationSeconds, before), remainingSeconds(current.startedAt, current.durationSeconds, at));
        if (mark !== null) setSaid(`Restano ${clockWords(mark)}.`);
        return at;
      });
      if (remainingSeconds(current.startedAt, current.durationSeconds, at) === 0) deliver('tempo');
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [writing, deliver]);

  // The essay is saved a moment after the last key, and at once as the page goes or is hidden.
  const text = draft?.text ?? '';
  useEffect(() => {
    if (!writing) return;
    if (storedText.current === text) return;
    const timer = setTimeout(() => latest.current && store(latest.current), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [writing, text, store]);
  useEffect(() => {
    if (!writing) return;
    const flush = () => {
      const current = latest.current;
      if (!current || current.deliveredAt !== null || storedText.current === current.text) return;
      if (saveDraft({ ...current, savedAt: Date.now() })) storedText.current = current.text;
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      // Leaving the page by its own button too.
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [writing]);

  // Each moment starts at its top: the essay's field while writing, the heading otherwise.
  useEffect(() => {
    (phase === 'scrittura' ? editor.current : heading.current)?.focus();
  }, [phase]);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const leave = useCallback(
    (origin: HTMLElement | null) => {
      if (writing) setConfirm({ kind: 'esci', origin });
      else navigate(home);
    },
    [writing, navigate, home],
  );
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && confirm === null) leave(closeButton.current);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [leave, confirm]);

  const start = () => {
    const begun: SimulationDraft = { trace, startedAt: Date.now(), durationSeconds: durationFrom(trace.condizioni.durataOre, search), text: '', savedAt: null, deliveredAt: null, deliveredBy: null };
    setNow(begun.startedAt);
    store(begun);
  };
  const type = (value: string) => {
    if (!draft) return;
    latest.current = { ...draft, text: value };
    setDraft(latest.current);
  };
  /** No copying and no pasting while the test runs: the exam's own condition. */
  const refuse = (event: ClipboardEvent | DragEvent) => {
    if (!writing) return;
    event.preventDefault();
    setNotice('Copiare e incollare non è consentito durante la prova.');
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), NOTICE_MS);
  };
  const copyEssay = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('done');
    } catch {
      setCopied('failed');
    }
  };
  const downloadEssay = () => saveBlob(new Blob([`${trace.titolo}

${text}
`], { type: 'text/plain;charset=utf-8' }), 'elaborato.txt');
  const startOver = () => {
    setConfirm(null);
    const gone = clearDraft(trace.id);
    setSaveFailed(!gone);
    if (!gone) return;
    latest.current = null;
    storedText.current = '';
    setDraft(null);
    setCopied('idle');
  };

  const kind = `${MATERIA_LABEL[trace.materia]} · ${provaLine(trace)}`;
  const traceBlock = (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-1 gap-1">
        <p className={cn('text-sm font-medium', MUTED_TEXT)}>{kind}</p>
        <h2 className={BLOCK_HEADING}>{trace.titolo}</h2>
        <p className={cn('text-sm', MUTED_TEXT)}>
          {trace.origine.etichetta}
          {trace.origine.daAttualizzare ? ' · da attualizzare al diritto vigente' : ''}
          {trace.origine.avviso ? ` · ${trace.origine.avviso.charAt(0).toLowerCase()}${trace.origine.avviso.slice(1)}` : ''}
        </p>
      </div>
      <p data-testid="simulazione-traccia" className={LEGAL_TEXT}>{trace.testoTraccia}</p>
    </div>
  );

  let middle: React.ReactNode;
  let bar: React.ReactNode;
  let status: React.ReactNode = null;

  if (phase === 'inizio') {
    middle = (
      <div className={cn(COLUMN, 'grid grid-cols-1 gap-6 px-4 pb-10 pt-4 md:pt-8')}>
        <div className="grid grid-cols-1 gap-2">
          <p className={cn('text-sm font-medium', MUTED_TEXT)}>{trace.titolo}</p>
          <h1 ref={heading} tabIndex={-1} className={TITLE}>
            Simulazione della prova scritta
          </h1>
          <p className={TEXT}>
            Scrivi l’elaborato come all’esame: una traccia, il tempo che scorre, nessun aiuto oltre ai testi ammessi.
          </p>
        </div>
        <section aria-labelledby={`${ids}-condizioni`} className={cn(TILE, 'grid grid-cols-1 gap-3 p-4 md:p-5')}>
          <h2 id={`${ids}-condizioni`} className={BLOCK_HEADING}>
            Le condizioni
          </h2>
          <ul className={cn(TEXT, 'grid list-disc grid-cols-1 gap-2 pl-5')}>
            <li>
              Hai {trace.condizioni.durataOre} ore da quando inizi; il tempo non si ferma, nemmeno se chiudi la pagina.
            </li>
            <li>Puoi consultare {trace.condizioni.testiAmmessi}: tienili accanto a te, qui non ci sono.</li>
            <li>Nella pagina non si copia e non si incolla.</li>
            <li>
              L’elaborato si salva da solo, solo in questo browser: non viene inviato a LexCraft e su un altro dispositivo non lo
              trovi. Lo cancelli quando vuoi, dalla pagina della traccia.
            </li>
            <li>Allo scadere del tempo l’elaborato è consegnato così com’è. Puoi consegnare prima.</li>
          </ul>
          <p className={cn('text-sm', MUTED_TEXT)}>Durata e testi ammessi: {trace.condizioni.fonte}.</p>
        </section>
      </div>
    );
    bar = (
      <Button type="button" size="lg" cta onClick={start} className="w-full gap-3">
        Inizia la simulazione
      </Button>
    );
  } else if (phase === 'scrittura' && draft) {
    status = notice ? (
      <span role="alert" className="font-medium text-amber-800 dark:text-amber-300">
        {notice}
      </span>
    ) : saveFailed ? (
      <span role="alert" className="text-red-700 dark:text-red-400">
        Non riesco a salvare in questo browser: non chiudere la pagina.
      </span>
    ) : (
      <span className={MUTED_TEXT}>
        {words(countWords(text))}
        {draft.savedAt !== null ? ` · salvato alle ${hourOf(draft.savedAt)}` : ''}
      </span>
    );
    middle = (
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-4 px-4 pb-4 pt-2 lg:h-full lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-6">
        <aside aria-label="La traccia" className="grid min-w-0 grid-cols-1 content-start gap-3 lg:min-h-0 lg:overflow-y-auto lg:pb-4">
          <div className={cn(TILE, 'p-4 md:p-5')}>{traceBlock}</div>
        </aside>
        <div className="min-w-0 lg:pb-4">
          {/* The essay's page: as tall as the screen leaves, the text scrolling inside it. */}
          <Textarea
            ref={editor}
            label="Il tuo elaborato"
            value={text}
            onChange={(event) => type(event.target.value)}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            placeholder="Scrivi qui."
            className="h-[60vh] resize-none p-4 font-serif font-normal md:p-6 md:text-lg lg:h-[calc(100dvh-15rem)]"
          />
        </div>
      </div>
    );
    bar = (
      <Button type="button" size="lg" cta onClick={(event) => setConfirm({ kind: 'consegna', origin: event.currentTarget })} className="w-full gap-3">
        Consegna
      </Button>
    );
  } else if (draft && draft.deliveredAt !== null) {
    const used = Math.round((draft.deliveredAt - draft.startedAt) / 1000);
    middle = (
      <div className={cn(COLUMN, 'grid grid-cols-1 gap-8 px-4 pb-10 pt-4 md:pt-8')}>
        <div className="grid grid-cols-1 gap-2">
          <p className={cn('text-sm font-medium', MUTED_TEXT)}>{kind}</p>
          <h1 ref={heading} tabIndex={-1} className={TITLE}>
            {draft.deliveredBy === 'tempo' ? 'Tempo scaduto: elaborato consegnato' : 'Elaborato consegnato'}
          </h1>
          <p className={TEXT}>
            Consegnato {momentOf(draft.deliveredAt)}, dopo {clockWords(used)}: {words(countWords(text))}.
          </p>
        </div>
        <CorrectionHelp trace={trace} />
        <section aria-labelledby={`${ids}-scritto`} className="grid grid-cols-1 gap-4">
          <h2 id={`${ids}-scritto`} className={BLOCK_HEADING}>
            Quello che hai scritto
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" size="lg" onClick={() => void copyEssay()} disabled={text.trim() === ''}>
              Copia l’elaborato
            </Button>
            <Button type="button" variant="secondary" size="lg" onClick={downloadEssay} disabled={text.trim() === ''}>
              Scarica il testo
            </Button>
            <p role="status" className={cn('text-sm font-medium', copied === 'failed' ? 'text-red-700 dark:text-red-400' : SUCCESS_TEXT)}>
              {copied === 'done' ? 'Copiato.' : copied === 'failed' ? 'Non copiato: seleziona il testo qui sotto.' : ''}
            </p>
          </div>
          <p className={cn('text-sm', MUTED_TEXT)}>È solo in questo browser: scaricalo se vuoi conservarlo altrove.</p>
          <div className={cn(TILE, 'p-4 md:p-6')}>
            {text.trim() === '' ? <p className={cn('text-sm', MUTED_TEXT)}>Non hai scritto nulla.</p> : <p className={LEGAL_TEXT}>{text}</p>}
          </div>
        </section>
        <section aria-labelledby={`${ids}-traccia`} className="grid grid-cols-1 gap-4">
          <h2 id={`${ids}-traccia`} className="sr-only">
            La traccia
          </h2>
          <div className={cn(TILE, 'p-4 md:p-6')}>{traceBlock}</div>
        </section>
        <div>
          <Button type="button" variant="quiet" size="lg" onClick={(event) => setConfirm({ kind: 'nuova', origin: event.currentTarget })}>
            Cancella e ricomincia
          </Button>
          {saveFailed && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              Il browser non ha permesso di salvare o cancellare l’elaborato: copialo o scaricalo prima di chiudere.
            </p>
          )}
        </div>
      </div>
    );
    bar = (
      <Button type="button" size="lg" cta className="w-full gap-3" onClick={() => navigate(home)}>
        Torna alla traccia
      </Button>
    );
  }

  const CONFIRM_WORDS = {
    consegna: {
      title: 'Consegni l’elaborato?',
      message: `Restano ${clockWords(remaining)}. Dopo la consegna non si scrive più.`,
      confirmLabel: 'Consegna',
      cancelLabel: 'Continua a scrivere',
    },
    esci: {
      title: 'Esci dalla simulazione?',
      message: 'Il tempo continua a scorrere. L’elaborato resta salvato in questo browser e lo riprendi dalla pagina della traccia.',
      confirmLabel: 'Esci',
      cancelLabel: 'Continua a scrivere',
    },
    nuova: {
      title: 'Cancelli l’elaborato?',
      message: 'L’elaborato consegnato è cancellato da questo browser e non si recupera. Schede e percorsi non sono toccati.',
      confirmLabel: 'Cancella e ricomincia',
      cancelLabel: 'Annulla',
    },
  } as const;
  const asked = confirm ? CONFIRM_WORDS[confirm.kind] : null;

  return (
    <section
      aria-label="Simulazione della prova scritta"
      className="flex h-full min-h-0 flex-1 flex-col"
      onCopy={refuse}
      onCut={refuse}
      onPaste={refuse}
      onDrop={refuse}
    >
      <header className="shrink-0 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className={cn('mx-auto flex w-full items-center gap-3', writing ? 'max-w-7xl' : 'max-w-3xl')}>
          <Button
            ref={closeButton}
            type="button"
            variant="quiet"
            size="lg"
            onClick={(event) => leave(event.currentTarget)}
            aria-label="Chiudi la simulazione"
            icon={<X size={20} aria-hidden />}
            className="min-w-11 shrink-0 px-2"
          >
            <span aria-hidden className="hidden md:inline">
              Chiudi
            </span>
          </Button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700 dark:text-slate-200">Simulazione · {trace.titolo}</p>
          {writing && (
            <p
              role="timer"
              aria-label={`Tempo che resta: ${clockWords(remaining)}`}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-md border border-slate-200 bg-card px-3 py-1.5 text-base font-semibold tabular-nums dark:border-slate-800 dark:bg-slate-900',
                remaining <= LAST_MINUTES ? 'text-amber-800 dark:text-amber-300' : 'text-slate-900 dark:text-slate-100',
              )}
            >
              <Timer size={16} aria-hidden />
              <span aria-hidden>{formatClock(remaining)}</span>
            </p>
          )}
        </div>
      </header>
      <div key={phase} className={cn('min-h-0 flex-1 overflow-y-auto', writing && 'lg:overflow-hidden')}>
        {middle}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
      <LessonBar status={status}>{bar}</LessonBar>
      <WireConfirm
        open={confirm !== null}
        variant={confirm?.kind === 'nuova' ? 'danger' : 'default'}
        title={asked?.title ?? ''}
        message={asked?.message ?? ''}
        confirmLabel={asked?.confirmLabel}
        cancelLabel={asked?.cancelLabel}
        emphasis={confirm?.kind === 'nuova' ? 'confirm' : 'cancel'}
        origin={confirm?.origin ?? null}
        focusBack={confirm?.kind === 'nuova' ? undefined : () => editor.current}
        onConfirm={() => {
          if (confirm?.kind === 'consegna') deliver('candidato');
          else if (confirm?.kind === 'esci') navigate(home);
          else startOver();
        }}
        onCancel={() => setConfirm(null)}
      />
    </section>
  );
}

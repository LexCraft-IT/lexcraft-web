import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, ExternalLink, Search } from 'lucide-react';
import { ConnectOnlinePanel } from '../../../features/onlineAccess/ConnectOnlinePanel';
import { cn } from '../../../lib/utils';
import { sourceAddress } from '../../../utils/normattivaLink';
import { citeAct } from '../../../utils/sources';
import { citeRecital, recitalUnitLabel, type RecitalAct } from '../../../utils/sources/recital';
import { PageFrame } from '../../layout/PageFrame';
import { BackLink } from '../../ui/BackLink';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { Input } from '../../ui/Input';
import { notify } from '../../ui/notifications/notifications';
import { fetchRecitals, OnlineSignInNeeded, type Recital, type Recitals } from './recitalsCache';
import { actOfAddress, recitalsPath, typedRecital } from './recitalsAddress';

const QUIET = 'text-sm text-slate-600 dark:text-slate-400';

/** Accents stripped, lowercased: «liceita» finds «Liceità». */
const fold = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type View =
  | { kind: 'loading' }
  | { kind: 'sign_in' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; answer: Recitals };

/**
 * The recitals of a regulation or a directive of the Union, read in order (spec 2026-11-17-eu-recitals, the reading alone):
 * opened from the act, searched by number or by a word. Nothing is marked here: a highlight or a note would freeze the
 * recital's text (root rule 23), which is decided apart.
 */
export function RecitalsPage() {
  const [params] = useSearchParams();
  const tipo = params.get('tipo');
  const anno = params.get('anno');
  const numero = params.get('numero');
  // The act alone: another recital of the same act (`n`) must not load it again.
  const act = useMemo(() => actOfAddress(new URLSearchParams({ tipo: tipo ?? '', anno: anno ?? '', numero: numero ?? '' })), [tipo, anno, numero]);
  const navigate = useNavigate();
  // Opened by its address there is nothing behind: the search.
  const back = () => { if (window.history.state?.idx > 0) navigate(-1); else navigate('/'); };
  if (!act) {
    return (
      <PageFrame title="Considerando" width="source">
        <BackLink onBack={back} />
        <p className={QUIET}>Questo indirizzo non indica un regolamento o una direttiva dell’Unione.</p>
      </PageFrame>
    );
  }
  return <ActRecitals key={`${tipo}|${anno}|${numero}`} act={act} wanted={params.get('n')} onBack={back} />;
}

function ActRecitals({ act, wanted, onBack }: { act: RecitalAct; wanted: string | null; onBack: () => void }) {
  const navigate = useNavigate();
  const cited = citeAct(act);
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState('');
  const [missing, setMissing] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let live = true;
    fetchRecitals(act).then(
      (answer) => { if (live) setView({ kind: 'ready', answer }); },
      (error: unknown) => {
        if (!live) return;
        if (error instanceof OnlineSignInNeeded) { setView({ kind: 'sign_in' }); return; }
        console.error('Error loading the recitals', error);
        setView({ kind: 'error', message: error instanceof Error ? error.message : 'I considerando non si sono caricati.' });
      },
    );
    return () => { live = false; };
  }, [act, attempt]);

  const retry = () => {
    setView({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };

  const recitals = useMemo(() => (view.kind === 'ready' ? view.answer.recitals : []), [view]);
  const typed = typedRecital(text);
  // A number is gone to, on Enter; words keep the recitals that hold them, as they are typed.
  const words = typed ? '' : fold(text.trim());
  const shown = useMemo(() => (words ? recitals.filter((r) => fold(r.text).includes(words)) : recitals), [recitals, words]);

  const goTo = useCallback((number: string) => {
    const row = listRef.current?.querySelector<HTMLElement>(`[data-recital="${number}"]`);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'start' });
  }, []);
  // The recital the address names, once its text is there.
  const opened = wanted && recitals.some((r) => r.number === wanted) ? wanted : null;
  useEffect(() => {
    if (opened) goTo(opened);
  }, [opened, goTo]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMissing(null);
    if (!typed) return;
    if (!recitals.some((r) => r.number === typed)) {
      setMissing(`${cited.charAt(0).toUpperCase()}${cited.slice(1)} ha ${recitals.length} considerando: il ${typed} non c’è.`);
    } else if (typed === opened) {
      goTo(typed);
    } else {
      navigate(recitalsPath(act, typed), { replace: true });
    }
  };

  const copy = async (recital: Recital) => {
    try {
      await navigator.clipboard.writeText(citeRecital(act, recital.number));
      notify({ type: 'success', message: 'Citazione copiata', duration: 3000 });
    } catch {
      notify({ type: 'error', message: 'Errore durante la copia', duration: 5000 });
    }
  };

  const source = view.kind === 'ready' ? sourceAddress(view.answer.url ?? undefined) : null;
  return (
    <PageFrame title={`Considerando · ${cited}`} width="source" line="Considerando: non è una disposizione vincolante, orienta l’interpretazione degli articoli.">
      <div className="flex flex-col gap-5">
        <BackLink onBack={onBack} />
        {view.kind === 'loading' && <p role="status" className={QUIET}>Carico i considerando…</p>}
        {view.kind === 'sign_in' && <ConnectOnlinePanel onConnected={retry} />}
        {view.kind === 'error' && (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className={QUIET}>{view.message}</p>
            <Button type="button" variant="secondary" onClick={retry}>Riprova</Button>
          </div>
        )}
        {view.kind === 'ready' && recitals.length === 0 && (
          <p className={QUIET}>Non trovo considerando numerati nella pagina della Gazzetta ufficiale di questo atto.</p>
        )}
        {recitals.length > 0 && (
          <>
            <form role="search" onSubmit={submit} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  type="search"
                  label="Vai a un numero o cerca una parola"
                  icon={<Search size={16} aria-hidden />}
                  value={text}
                  onChange={(e) => { setText(e.target.value); setMissing(null); }}
                  error={missing ?? undefined}
                  autoComplete="off"
                />
              </div>
              <Button type="submit" variant="secondary" disabled={!typed} className={cn(missing && 'mb-6')}>Vai</Button>
            </form>
            <p role="status" className={cn(QUIET, 'tabular-nums')}>
              {words ? `${shown.length} di ${recitals.length} considerando` : `${recitals.length} considerando`}
            </p>
            {shown.length === 0 ? (
              <p className={QUIET}>Nessun considerando contiene queste parole.</p>
            ) : (
              // The page of a source (R6): the list as wide as the page's column (`width="source"`, the wide measure, T213: as
              // the search over it; the text, less the number's inset and the copy's room, about 85 characters a line), the number's inset and the copy's room inside it, a rule between two recitals, the number in the
              // margin on a computer «(47)», the page's own inset (as an article's comma numbers) — on a phone a small line over the text —, the copy at the right on hover.
              <ol ref={listRef} className="flex max-w-reading list-none flex-col md:max-w-none">
                {shown.map((recital) => (
                  <li
                    key={recital.number}
                    data-recital={recital.number}
                    tabIndex={-1}
                    aria-labelledby={`considerando-${recital.number}`}
                    data-opened={recital.number === opened ? '' : undefined}
                    className={cn(
                      'group/recital relative scroll-mt-6 border-b border-slate-200 py-4 outline-none md:pl-14 dark:border-slate-800',
                      // the recital asked for: a thin line at its left, not a filled box
                      recital.number === opened && 'before:absolute before:-left-3 before:top-4 md:before:left-11 before:bottom-4 before:w-0.5 before:bg-slate-800 dark:before:bg-slate-200',
                    )}
                  >
                    {/* the number in the margin, for the eye: the heading says it whole */}
                    <span aria-hidden className="absolute left-0 top-[1.1rem] hidden w-10 select-none text-right font-serif text-[17px] tabular-nums text-slate-400 md:block dark:text-slate-500">
                      ({recital.number})
                    </span>
                    <div className="flex items-center justify-between gap-2 md:absolute md:right-0 md:top-3">
                      <h2 id={`considerando-${recital.number}`} className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                        <span className="md:sr-only">{recitalUnitLabel(recital.number)}</span>
                      </h2>
                      <IconButton
                        size="sm"
                        onClick={() => void copy(recital)}
                        aria-label={`Copia la citazione del considerando ${recital.number}`}
                        title="Copia la citazione"
                        icon={<Copy aria-hidden />}
                        className="md:transition-opacity md:[@media(hover:hover)]:opacity-0 md:group-hover/recital:opacity-100 md:group-focus-within/recital:opacity-100"
                      />
                    </div>
                    {/* The recital's text as it is, a paragraph a line: no character added, dropped or changed. */}
                    <div data-recital-text="" className="space-y-2 font-serif text-[19px] leading-relaxed text-slate-800 md:pr-10 md:text-xl md:leading-normal dark:text-slate-200">
                      {recital.text.split('\n').map((line, i) => <p key={i}>{line}</p>)}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
        {source && (
          <a
            href={source}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] w-fit items-center gap-1 text-sm font-medium text-primary-600 hover:underline md:min-h-0 dark:text-primary-400"
          >
            <ExternalLink size={14} aria-hidden />
            Visualizza fonte ufficiale
          </a>
        )}
      </div>
    </PageFrame>
  );
}

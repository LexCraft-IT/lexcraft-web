/**
 * «Prassi e autorità» (design 2026-12-12 §6.2): one page for the independent authorities' measures, not one per
 * authority. A choice of authority (two today), words, a kind and two days; the source's own list, newest first; a
 * result opens in the reader (`MeasurePage`). The words travel in the body of a POST (`searchMeasures`), never in an
 * address, and nothing is asked until the user presses «Cerca»: the authority's site is read on request.
 */
import { useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageFrame } from '../../layout/PageFrame';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { ConnectOnlinePanel } from '../../../features/onlineAccess/ConnectOnlinePanel';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { searchMeasures } from '../../../services/measureService';
import { ONLINE_SIGN_IN_FONTE } from '../../../services/localOnline';
import type { MeasureAuthority, MeasureKindOption, MeasureSearchResult, SearchMeasuresAnswer } from '../../../types/measures';
import { AUTHORITY_NAMES, measureDay, measureHeading, saysDay, measureUnreachableMessage, resultAddress } from '../../../utils/measureDisplay';
import { SourceFailureActions } from '../decisions/SourceFailureActions';

/** The route stops at the tenth page. */
const MAX_PAGE = 10;
const MAX_WORDS = 200;
const AUTHORITIES: ReadonlyArray<{ id: MeasureAuthority; label: string }> = [
  { id: 'garante_privacy', label: AUTHORITY_NAMES.garante_privacy },
  { id: 'consob', label: AUTHORITY_NAMES.consob },
];
/** What each authority's site bounds with the two days (design §5). */
const DAY_HELP: Record<MeasureAuthority, string> = {
  garante_privacy: 'Le date sono quelle del documento.',
  consob: 'Le date sono quelle di pubblicazione nel Bollettino.',
};

type Page = Extract<SearchMeasuresAnswer, { esito: 'risultati' }>;
type Problem = Exclude<SearchMeasuresAnswer, { esito: 'risultati' }>;
interface Asked { autorita: MeasureAuthority; q: string; tipo: string; dal: string; al: string; pagina: number }
type View =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'page'; page: Page }
  | { kind: 'problem'; problem: Problem };

const QUIET = 'text-sm text-slate-600 dark:text-slate-400';
const LINK = 'font-medium text-primary-600 hover:underline dark:text-primary-400';

/** A line of an authority's list: here and in the topic search (`TopicSourceLists`), so the two read alike. */
export function MeasureResult({ autorita, result }: { autorita: MeasureAuthority; result: MeasureSearchResult }) {
  const address = resultAddress(autorita, result);
  const day = measureDay(result.data);
  const published = measureDay(result.data_pubblicazione);
  // The Garante's titles are most often «Provvedimento del <day>»: the day is not said twice, and the web document
  // number tells two of the same day apart (it is how a lawyer cites one with no register number).
  const meta = [
    result.tipologia,
    day && !saysDay(result.titolo, result.data) ? day : null,
    published ? `pubblicato il ${published}` : null,
    result.docweb ? `doc. web n. ${result.docweb}` : null,
  ].filter(Boolean).join(' · ');
  return (
    <li className="space-y-1 border-b border-slate-200 py-3 dark:border-slate-800">
      {address ? <Link to={address} className={LINK}>{result.titolo}</Link> : <span className="font-medium text-slate-900 dark:text-slate-100">{result.titolo}</span>}
      {meta && <p className={QUIET}>{meta}</p>}
      {result.identita && <p className={QUIET}>{measureHeading(autorita, result.identita, {})}</p>}
      {result.estratto && <p className="text-sm text-slate-700 dark:text-slate-300">{result.estratto}</p>}
    </li>
  );
}

function kindLabel(kind: MeasureKindOption): string {
  return kind.sotto ? `– ${kind.nome}` : kind.nome;
}

export function AuthoritiesPage() {
  const [autorita, setAutorita] = useState<MeasureAuthority>('garante_privacy');
  const [q, setQ] = useState('');
  const [tipo, setTipo] = useState('');
  const [dal, setDal] = useState('');
  const [al, setAl] = useState('');
  const [view, setView] = useState<View>({ kind: 'idle' });
  // What the form refuses before asking, under the field it is about.
  const [problem, setProblem] = useState<{ field: 'q' | 'dates'; text: string } | null>(null);
  // The kinds an authority's list offers come with its answers: asked for once a search has been made.
  const [kinds, setKinds] = useState<Partial<Record<MeasureAuthority, MeasureKindOption[]>>>({});
  // The search the page on screen answers, for the pages and «Riprova».
  const [asked, setAsked] = useState<Asked | null>(null);
  const request = useRef(0);
  const statusId = useId();

  const run = (what: Asked) => {
    const id = ++request.current;
    setAsked(what);
    setView({ kind: 'loading' });
    searchMeasures({
      autorita: what.autorita,
      q: what.q.trim(),
      tipo: what.tipo,
      dal: what.dal,
      al: what.al,
      pagina: what.pagina,
    }).then(
      (answer) => {
        if (id !== request.current) return;
        if (answer.esito === 'risultati') {
          setKinds((known) => ({ ...known, [answer.autorita]: answer.tipi }));
          setView({ kind: 'page', page: answer });
        } else setView({ kind: 'problem', problem: answer });
      },
      (error: unknown) => {
        console.error('search_measures failed', { error });
        if (id === request.current) setView({ kind: 'problem', problem: { esito: 'fonte_non_raggiungibile', fonte: 'rete' } });
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (q.length > MAX_WORDS) return setProblem({ field: 'q', text: `Al massimo ${MAX_WORDS} caratteri.` });
    if (dal && al && dal > al) return setProblem({ field: 'dates', text: 'La data iniziale non può seguire quella finale.' });
    setProblem(null);
    run({ autorita, q, tipo, dal, al, pagina: 1 });
  };

  const choose = (next: MeasureAuthority) => {
    if (next === autorita) return;
    // The kind and the days mean something else on the other site; the words stay.
    request.current++;
    setAutorita(next);
    setTipo('');
    setDal('');
    setAl('');
    setProblem(null);
    setView({ kind: 'idle' });
    setAsked(null);
  };

  const options = kinds[autorita] ?? [];
  const loading = view.kind === 'loading';
  const page = view.kind === 'page' ? view.page : null;
  const lastPage = page ? Math.min(MAX_PAGE, page.totale !== undefined ? Math.ceil(page.totale / page.per_pagina) : page.risultati.length === page.per_pagina ? page.pagina + 1 : page.pagina) : 1;

  return (
    <PageFrame
      title="Prassi e autorità"
      line="I provvedimenti del Garante privacy e della Consob, letti dal sito dell’autorità quando li cerchi."
      width="reading"
    >
      <div className="space-y-6">
        <form role="search" aria-label="Cerca tra i provvedimenti" onSubmit={submit} className="space-y-4">
          <SegmentedTabs
            tabs={AUTHORITIES}
            value={autorita}
            onChange={choose}
            label="Autorità"
            className="sm:max-w-sm"
            tabClassName="flex-1 px-3"
            disabled={loading}
          />
          <Input
            type="search"
            label="Parole"
            icon={<Search size={16} aria-hidden="true" />}
            value={q}
            maxLength={MAX_WORDS + 50}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Parole nel titolo o nel testo: videosorveglianza, cookie…"
            error={problem?.field === 'q' ? problem.text : undefined}
          />
          {options.length > 0 && (
            <Select label="Tipo" value={tipo || options[0].id} onChange={(event) => setTipo(event.target.value)}>
              {options.map((kind) => <option key={kind.id} value={kind.id}>{kindLabel(kind)}</option>)}
            </Select>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input type="date" label="Dal" value={dal} onChange={(event) => setDal(event.target.value)} />
            <Input
              type="date"
              label="Al"
              value={al}
              onChange={(event) => setAl(event.target.value)}
              error={problem?.field === 'dates' ? problem.text : undefined}
            />
          </div>
          <p className={QUIET}>{DAY_HELP[autorita]}{options.length === 0 ? ' Il tipo si sceglie dopo la prima ricerca.' : ''}</p>
          <Button type="submit" icon={<Search size={16} aria-hidden />} disabled={loading} className={TOUCH_TARGET_RESPONSIVE}>Cerca</Button>
        </form>

        <div id={statusId}>
          {view.kind === 'idle' && <p className={QUIET}>Scrivi delle parole, oppure premi «Cerca» per vedere i provvedimenti più recenti.</p>}
          {loading && <p role="status" className={QUIET}>Cerco sul sito dell’autorità…</p>}
          {page && (
            <section aria-label="Risultati" className="space-y-3">
              {page.risultati.length === 0 ? (
                <p role="status" className="text-slate-700 dark:text-slate-300">Nessun risultato con questi criteri.</p>
              ) : (
                <>
                  <p role="status" className={QUIET}>
                    {page.totale !== undefined
                      ? `${page.totale.toLocaleString('it-IT')} ${page.totale === 1 ? 'risultato' : 'risultati'}, pagina ${page.pagina} di ${lastPage}`
                      : `Pagina ${page.pagina}`}
                  </p>
                  <ul>
                    {page.risultati.map((result, i) => <MeasureResult key={result.docweb ?? result.pagina ?? i} autorita={page.autorita} result={result} />)}
                  </ul>
                  <nav aria-label="Pagine dei risultati" className="flex items-center justify-between gap-2 pt-2">
                    <Button variant="secondary" size="sm" className={TOUCH_TARGET_RESPONSIVE} disabled={page.pagina <= 1 || !asked}
                      onClick={() => asked && run({ ...asked, pagina: page.pagina - 1 })}>
                      Pagina precedente
                    </Button>
                    <Button variant="secondary" size="sm" className={TOUCH_TARGET_RESPONSIVE} disabled={page.pagina >= lastPage || !asked}
                      onClick={() => asked && run({ ...asked, pagina: page.pagina + 1 })}>
                      Pagina successiva
                    </Button>
                  </nav>
                </>
              )}
            </section>
          )}
          {view.kind === 'problem' && <Problem problem={view.problem} onRetry={asked ? () => run(asked) : undefined} />}
        </div>
      </div>
    </PageFrame>
  );
}

function Problem({ problem, onRetry }: { problem: Problem; onRetry?: () => void }) {
  if (problem.esito === 'fonte_non_raggiungibile' && problem.fonte === ONLINE_SIGN_IN_FONTE) {
    // The desktop app, not signed in to LexCraft online (G-659): the panel that signs in, then searches again.
    return <ConnectOnlinePanel className="p-3" onConnected={onRetry ?? (() => {})} />;
  }
  let message: string;
  if (problem.esito === 'richiesta_non_valida') {
    const reasons = Object.values(problem.errori ?? {});
    message = `La ricerca non è valida${reasons.length > 0 ? `: ${reasons.join('; ')}` : ''}.`;
  } else if (problem.esito === 'fonte_non_raggiungibile') message = measureUnreachableMessage(problem.fonte, problem.riprova_alle);
  else message = 'Errore imprevisto: non è stato possibile cercare.';
  return (
    <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
      <p>{message}</p>
      {problem.esito !== 'richiesta_non_valida' && onRetry && (
        <SourceFailureActions fonte={problem.esito === 'fonte_non_raggiungibile' ? problem.fonte : undefined} onRetry={onRetry} />
      )}
    </div>
  );
}

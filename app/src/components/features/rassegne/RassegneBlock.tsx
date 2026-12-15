/**
 * «Rassegne del Massimario» on the Scrivania (Luca 26-11: «le rassegne le integrerei proprio all'interno di questa
 * schermata di ricerca»). The page's own search, in a block: the words go in the body of `searchRassegne`, never in an
 * address nor in the navigation's state; the first passages are shown here, and the whole list is the page «Rassegne»,
 * which finds it in its memory (`rememberSearch`), as on the way back from an article.
 */
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { RassegneError, searchRassegne } from '../../../services/rassegneService';
import { ProblemNotice } from '../../../features/problems/ProblemNotice';
import { problemFromError, type SourceProblem } from '../../../utils/sourceProblem';
import { RASSEGNE_NOT_LOADED } from './rassegneProblems';
import { buttonClassName } from '../../ui/buttonStyles';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { rememberSearch } from './searchMemory';
import { searchWords, MAX_QUERY_CHARS, MAX_WORDS } from './rassegnaFilters';
import { RassegnaResult } from './RassegnaResult';
import type { RassegnaRisultato } from './types';
import type { SearchParams } from '../../../types';

const SHOWN = 2;

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; text: string }
  /** The search did not answer, or there is nothing to search: what, why, what to do (T172). */
  | { kind: 'problem'; problem: SourceProblem }
  | { kind: 'ready'; q: string; total: number; items: RassegnaRisultato[] };

export function RassegneBlock() {
  const [text, setText] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const request = useRef(0);
  const navigate = useNavigate();
  const triggerSearch = useAppStore((s) => s.triggerSearch);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const words = searchWords(text);
    if (words.kind === 'too_many') return setState({ kind: 'error', text: `Al massimo ${MAX_WORDS} parole e ${MAX_QUERY_CHARS} caratteri.` });
    if (words.kind !== 'words') return setState({ kind: 'error', text: 'Scrivi parole di almeno due lettere o cifre.' });
    const id = ++request.current;
    setState({ kind: 'loading' });
    searchRassegne({ q: words.q }).then(
      (data) => {
        if (id !== request.current) return;
        if (data.volumi === 0) return setState({ kind: 'problem', problem: RASSEGNE_NOT_LOADED });
        rememberSearch({ text, q: words.q, archivio: null, total: data.total, archivi: data.archivi, items: data.items, next: data.next_cursor });
        setState({ kind: 'ready', q: words.q, total: data.total, items: data.items });
      },
      (err: unknown) => {
        if (id === request.current) setState({ kind: 'problem', problem: err instanceof RassegneError ? err.problem : problemFromError(err) });
      },
    );
  };

  const openArticle = (params: SearchParams) => {
    navigate('/');
    triggerSearch(params);
  };

  return (
    <section className="mt-14 max-md:mt-10" aria-labelledby="scrivania-rassegne">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="scrivania-rassegne" className="font-serif text-2xl font-medium text-slate-900 max-md:text-xl dark:text-slate-50">Rassegne del Massimario</h2>
        <Link to="/rassegne" className={buttonClassName('link')}>Apri</Link>
      </div>
      <form role="search" aria-label="Cerca nelle rassegne" onSubmit={submit} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input
            type="search"
            aria-label="Parole da cercare nelle rassegne"
            icon={<Search size={16} aria-hidden="true" />}
            value={text}
            maxLength={MAX_QUERY_CHARS + 50}
            onChange={(event) => setText(event.target.value)}
            placeholder="Parole nei passi: danno parentale, concorso di colpa…"
          />
        </div>
        <Button type="submit" variant="secondary" icon={<Search aria-hidden size={16} />} disabled={state.kind === 'loading'}>Cerca</Button>
      </form>
      {state.kind === 'loading' && <p role="status" className="mt-3 text-sm text-slate-500 dark:text-slate-400">Cerco nei volumi…</p>}
      {state.kind === 'error' && <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-300">{state.text}</p>}
      {state.kind === 'problem' && <ProblemNotice className="mt-3" problem={state.problem} onRetry={() => submit()} />}
      {state.kind === 'ready' && (
        <div className="mt-3">
          {state.total === 0 ? (
            <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Nessun passo contiene tutte queste parole.</p>
          ) : (
            <>
              <ul className="border-b border-slate-200 dark:border-slate-800">
                {state.items.slice(0, SHOWN).map((passo) => (
                  <RassegnaResult key={passo.id} passo={passo} q={state.q} onOpenArticle={openArticle} />
                ))}
              </ul>
              <Link to="/rassegne" className={`${buttonClassName('link')} mt-2 inline-flex`}>
                {state.total === 1 ? 'Il passo nella pagina Rassegne' : `Tutti i ${state.total.toLocaleString('it-IT')} passi`}
              </Link>
            </>
          )}
        </div>
      )}
    </section>
  );
}

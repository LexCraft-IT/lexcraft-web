import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useSurface } from '../../hooks/useSurface';
import { shownOn } from '../../config/surfaces';
import { LexCraftLogo } from '../../components/ui/LexCraftLogo';
import { buttonClassName } from '../../components/ui/buttonStyles';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ArticleReadOnly } from '../../components/features/studia/ArticleReadOnly';
import { citationSearchParams, useSearchQuery } from '../../hooks/useSearchQuery';
import { CitationChoices } from '../../components/features/search/CitationChoices';
import { isSearchReady, type ParsedCitation } from '../../utils/citationParser';
import { ANONYMOUS_LIMIT_WORDS } from '../../services/api';
import { DownloadAppTile } from '../../components/features/download/DownloadApp';
import type { NormaVisitata, SearchFilters } from '../../types';

const ALL_SOURCES: SearchFilters = { source: 'all', onlyHistorical: false };

/** The norm a ready citation names, in force today: what the read-only article reads. */
function normaOf(params: ReturnType<typeof citationSearchParams>): NormaVisitata {
  return {
    tipo_atto: params.act_type,
    numero_atto: params.act_number,
    data: params.date,
    numero_articolo: params.article,
    versione: 'vigente',
    ...(params.annex ? { allegato: params.annex } : {}),
    ...(params.parte ? { parte: params.parte } : {}),
  };
}

/**
 * The norms read without signing in (G-774): a field for a citation («art. 2043 c.c.») and the article's text, read
 * only — no notes, highlights, discussions, dossiers, decisions or PDF, which need an account. The server counts the
 * readings per address (60 every 10 minutes, 300 a day); past them the article says so and invites to sign in.
 */
export function PublicSearchPage() {
  const [input, setInput] = useState('');
  const [asked, setAsked] = useState<NormaVisitata | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { parsedCitation, citationReady, citationPreview, refusal, resolvingRemotely, choices } = useSearchQuery(input);
  const read = (citation: ParsedCitation) => {
    if (isSearchReady(citation) && !citation.article?.includes(',')) {
      setAsked(normaOf(citationSearchParams(citation, { filters: ALL_SOURCES })));
      setNotice(null);
    } else {
      setNotice('Senza accedere si legge un articolo alla volta, con il numero e l’anno dell’atto: per esempio «art. 7 l. 241/1990».');
    }
  };
  const params = useMemo(() => (citationReady && parsedCitation ? citationSearchParams(parsedCitation, { filters: ALL_SOURCES }) : null), [citationReady, parsedCitation]);
  // One article at a time without an account: a reading is an article opened (G-774), never a range or a list.
  const single = params !== null && params.article.trim() !== '' && !/[,;]|\d\s*[-–]\s*\d/.test(params.article);
  const ready = params !== null && single;
  const norma = useMemo(() => (ready && params ? normaOf(params) : null), [ready, params]);
  const surface = useSurface();
  const { isAuthenticated, user } = useAuth();

  // A signed-in reader has the whole search; the desktop app has no page for readers without an account
  // (`config/surfaces.ts`, `publicSearch`).
  // In the app the page says where it lives instead of sending to `/`, which would send back here without a session.
  if (surface !== undefined && !shownOn('publicSearch', surface)) {
    return (
      <p className="p-6 text-sm text-slate-600 dark:text-slate-400">
        La ricerca delle norme senza accesso si usa sul web di LexCraft. <Link to="/login" className="underline underline-offset-4">Accedi</Link>
      </p>
    );
  }
  // The account read (not merely a session kept while the server is down): the whole search.
  if (isAuthenticated && user) return <Navigate to="/" replace />;

  return (
    <div className="min-h-dvh bg-slate-50 px-4 pb-10 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4">
        <Link to="/norme" aria-label="LexCraft" className="rounded-md">
          <LexCraftLogo className="h-auto w-[140px]" />
        </Link>
        <Link to="/login" className={buttonClassName('primary', 'md')}>Accedi</Link>
      </header>

      <main className="mx-auto mt-10 flex w-full max-w-3xl flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-serif text-3xl font-medium tracking-tight">Cerca una norma</h1>
          <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
            Leggi il testo in vigore di una norma senza accedere. Puoi leggerne fino a 60 ogni 10 minuti e 300 al giorno.
            Con un account hai anche le sentenze, le note, i dossier di studio e la discussione della comunità.
          </p>
        </div>

        <form
          role="search"
          aria-label="Cerca una norma"
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (norma) {
              setAsked(norma);
              setNotice(null);
            } else {
              setNotice(params && !single
                ? 'Senza accedere si legge un articolo alla volta: scrivine uno solo, per esempio «art. 2043 c.c.».'
                : refusal ?? (choices.length > 0 ? 'Scegli qui sotto quale citazione leggere.' : 'Scrivi una norma con il suo articolo, per esempio «art. 2043 c.c.».'));
            }
          }}
        >
          <div className="flex-1">
            <Input
              type="search"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setNotice(null);
              }}
              placeholder="art. 2043 c.c."
              aria-label="Norma"
              aria-describedby="public-search-reading"
            />
          </div>
          <Button type="submit" className="min-h-11">Leggi</Button>
        </form>
        <p id="public-search-reading" role="status" className="min-h-5 text-sm text-slate-600 dark:text-slate-400">
          {notice ?? (ready ? citationPreview : resolvingRemotely ? 'Leggo la citazione…' : '')}
        </p>
        <CitationChoices choices={choices} onChoose={read} />

        {asked && (
          <section aria-label="Testo della norma" className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            {/* The limit reached is the article's error, in the server's words turned to ours (`ANONYMOUS_LIMIT_WORDS`). */}
            <ArticleReadOnly
              key={JSON.stringify(asked)}
              norma={asked}
              showToast={(message) => setNotice(message)}
              failure={(message, retry) => (message === ANONYMOUS_LIMIT_WORDS.reached ? <LimitReached /> : <ReadFailed message={message} retry={retry} />)}
            />
          </section>
        )}

        <p className="text-sm text-slate-600 dark:text-slate-400">
          {ANONYMOUS_LIMIT_WORDS.invite} <Link to="/login" className="underline underline-offset-4">Accedi</Link> o{' '}
          <Link to="/register" className="underline underline-offset-4">registrati</Link>.
        </p>

        {/* T198: read without an account the surface stays unknown (`/local/online` answers 401): the web's. */}
        <DownloadAppTile className="mt-4" unknownIsWeb />
      </main>
    </div>
  );
}

/** The limit of the readings without an account: what it is, and the two ways on (G-774). */
function LimitReached() {
  return (
    <div role="alert" className="flex flex-col gap-4">
      <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">{ANONYMOUS_LIMIT_WORDS.reached}</p>
      <div className="flex flex-wrap gap-2">
        <Link to="/login" className={buttonClassName('primary', 'md')}>Accedi</Link>
        <Link to="/register" className={buttonClassName('secondary', 'md')}>Registrati</Link>
      </div>
    </div>
  );
}

/** Any other reason the text did not come: said, with «Riprova». */
function ReadFailed({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700 dark:text-red-300">
      <span>{message || 'Non riesco a leggere il testo.'}</span>
      <Button type="button" variant="secondary" size="sm" onClick={retry}>Riprova</Button>
    </div>
  );
}

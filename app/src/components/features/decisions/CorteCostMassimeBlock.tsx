import { useEffect, useMemo, useState } from 'react';
import type { CorteCostMassima, CorteCostMassimeAnswer, CorteCostRuolo } from '../../../types/decisions';
import { cn } from '../../../lib/utils';
import { TOUCH_TARGET_RESPONSIVE } from '../../../constants/interactions';
import { formatDateItalianLong } from '../../../utils/dateUtils';
import { searchCorteCostMassime } from '../../../services/corteCostMassimeService';
import { ONLINE_SIGN_IN_FONTE } from '../../../services/localOnline';
import { firstCorteCostMassime } from '../../../utils/corteCostMassimeCache';
import { formatDecisionShort } from '../../../utils/decisionLinks';
import { creditHref, getCredit } from '../../../data/credits';
import type { ReadingBackEntry } from '../../../utils/readingBackStack';
import { Button } from '../../ui/Button';
import { CaseLawRow } from '../search/caseLaw/CaseLawRow';
import { applyCaseLawFilters, isNarrowing } from '../search/caseLaw/caseLawFilter';
import { useCaseLawFilters, useReportCaseLawYears } from '../search/caseLaw/caseLawFiltersContext';
import { rowYear, yearCounts, type YearsOf } from '../search/caseLaw/caseLawYears';
import { sentenzaFromDecision } from '../dossier/dossierUtils';
import { SourceFailureActions } from './SourceFailureActions';
import { sourceDownMessage } from '../../../utils/officialSource';

interface CorteCostMassimeBlockProps {
  /** The article's identity, as `norma_data.urn` gives it. */
  articleUrn: string;
  /** An article of the Costituzione: the massime where it is a parameter, those at issue on request (G-376). */
  constitution?: boolean;
  /** Where a decision opens beside (a practice or one of its windows), and the way back. */
  besideId?: string;
  backEntry?: ReadingBackEntry;
}

type Listed = Extract<CorteCostMassimeAnswer, { esito: 'risultati' }>;
type Problem = Exclude<CorteCostMassimeAnswer, { esito: 'risultati' }>;

const CREDIT_ID = 'corte-costituzionale';
const formatCount = (n: number): string => new Intl.NumberFormat('it-IT').format(n);

const IN_ROLE: Record<CorteCostRuolo, string> = {
  norma: ' in cui l’articolo è norma oggetto',
  parametro: ' in cui l’articolo è parametro',
};
const EMPTY_IN_ROLE: Record<CorteCostRuolo, string> = {
  norma: 'Nessuna massima della Corte costituzionale ha questo articolo come norma oggetto.',
  parametro: 'Nessuna massima della Corte costituzionale ha questo articolo come parametro.',
};

const TIPO_LABEL = { sentenza: 'Sentenza', ordinanza: 'Ordinanza' } as const;
const RUOLO_LABEL = { norma: 'Norma oggetto', parametro: 'Parametro' } as const;

/** Drawn before «Mostra altre massime»: the block comes before the Cassazione's list, which stays within reach. */
const FIRST_SHOWN = 5;
const NONE: CorteCostMassima[] = [];

const dayOf = (m: CorteCostMassima): string | null => m.pronuncia.data_deposito ?? m.pronuncia.data_decisione;
const yearsOfMassima: YearsOf<CorteCostMassima> = (m) => {
  const dated = rowYear({ date: dayOf(m) });
  return dated.length > 0 ? dated : rowYear({ year: m.pronuncia.identita.anno });
};
const textOfMassima = (m: CorteCostMassima): string => [formatDecisionShort(m.pronuncia.identita), m.numero, m.titolo, m.testo].join(' ');
/** «Sentenza depositata il 10 maggio 1999»: the row's kind and day, as the Cassazione's. */
const whenOf = ({ pronuncia }: CorteCostMassima): string | null => (pronuncia.tipo && pronuncia.data_deposito
  ? `${TIPO_LABEL[pronuncia.tipo]} depositata il ${formatDateItalianLong(pronuncia.data_deposito)}`
  : pronuncia.tipo ? TIPO_LABEL[pronuncia.tipo] : null);

const problemMessage = (problem: Problem): string => {
  if (problem.esito === 'fonte_non_raggiungibile' && problem.in_preparazione) {
    return 'Le massime della Corte costituzionale si stanno preparando: riprova tra un minuto.';
  }
  if (problem.esito === 'fonte_non_raggiungibile' && problem.fonte === 'quota') {
    return 'Hai fatto troppe ricerche in poco tempo: riprova tra qualche minuto.';
  }
  if (problem.esito === 'fonte_non_raggiungibile' && problem.fonte === ONLINE_SIGN_IN_FONTE) {
    // the panel that signs in is the Cassazione's list's, under this one: said once in the section
    return 'Le massime della Corte costituzionale si leggono dopo l’accesso a LexCraft online.';
  }
  if (problem.esito === 'richiesta_non_valida') return 'Per questo articolo le massime non si possono cercare.';
  if (problem.esito === 'errore_interno') return 'La ricerca non è riuscita per un errore dell’applicazione.';
  return sourceDownMessage('corte_costituzionale', problem.riprova_alle);
};

/**
 * The Corte costituzionale's massime that name the article, from the Court's open data (G-281): a
 * separate collection, each text as the Court published it, with the source and its licence. The first list of
 * «Giurisprudenza» (G-847), its rows the section's own (`CaseLawRow`): the newest decision first, five drawn, then
 * «Mostra altre massime», 20 at a time from the server. The section's years and word narrow the massime loaded, and
 * the count says so; the reversed order holds once every massima is loaded, as on the Cassazione. On the Costituzione,
 * whose articles are almost only the measure of other provisions (one massima in the archive has one at
 * issue, some 78,000 as a parameter), it shows the massime where the article is a parameter, and «Solo
 * come norma oggetto» narrows to those where it is at issue (G-376, in place of G-289's order). Any
 * other article shows every massima. The line under the massime is the credits' own entry (G-287).
 */
export function CorteCostMassimeBlock({ articleUrn, constitution = false, besideId, backEntry }: CorteCostMassimeBlockProps) {
  const [attempt, setAttempt] = useState(0);
  // the article «solo come norma oggetto» was chosen for: another article starts from its parameters again
  const [onlyAtIssueFor, setOnlyAtIssueFor] = useState<string | null>(null);
  const ruolo: CorteCostRuolo | undefined = constitution
    ? (onlyAtIssueFor === articleUrn ? 'norma' : 'parametro')
    : undefined;
  // the answer is tied to the article and the role it answers, so another one shows "loading" without a state set in the effect
  const asked = `${articleUrn}|${ruolo ?? ''}|${attempt}`;
  const [result, setResult] = useState<{
    asked: string; article: string; ruolo: CorteCostRuolo | undefined; answer: CorteCostMassimeAnswer;
  } | null>(null);
  const [more, setMore] = useState<{ asked: string; massime: CorteCostMassima[]; pagina: number } | null>(null);
  // which article's next page is on its way, and which one's failed: another article starts clean
  const [loadingMore, setLoadingMore] = useState<string | null>(null);
  const [moreFailed, setMoreFailed] = useState<string | null>(null);
  // the list opened past its first five
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const filters = useCaseLawFilters();

  useEffect(() => {
    let current = true;
    firstCorteCostMassime(articleUrn, ruolo)
      .catch((error): CorteCostMassimeAnswer => {
        console.error('search_corte_cost_massime: no answer', error);
        return { esito: 'fonte_non_raggiungibile', fonte: 'rete' };
      })
      .then((answer) => {
        if (current) setResult({ asked, article: articleUrn, ruolo, answer });
      });
    return () => { current = false; };
  }, [articleUrn, ruolo, asked]);

  const fresh = result && result.asked === asked ? result : null;
  // a change of role keeps the article's last list on screen, busy, so the checkbox just pressed stays (and keeps the focus)
  const stale = !fresh && result && result.article === articleUrn && result.answer.esito === 'risultati' ? result : null;
  const switching = stale !== null;
  const answer = (fresh ?? stale)?.answer;
  // the role of the list on screen: the one asked, or while switching the one the old list answered
  const listedRole = (fresh ?? stale)?.ruolo;
  const listedKey = (fresh ?? stale)?.asked;
  const listed: Listed | null = answer?.esito === 'risultati' ? answer : null;
  const extra = more && more.asked === listedKey ? more : null;
  const loaded = useMemo(() => (listed ? [...listed.massime, ...(extra?.massime ?? [])] : NONE), [listed, extra]);
  const counts = useMemo(() => yearCounts(loaded, yearsOfMassima), [loaded]);
  useReportCaseLawYears('corte-cost', counts);
  const complete = listed !== null && loaded.length >= listed.totale;
  const orderHeld = filters.order === 'asc' && !complete;
  const matching = useMemo(
    () => applyCaseLawFilters(loaded, { yearsOf: yearsOfMassima, textOf: textOfMassima }, orderHeld ? { ...filters, order: 'desc' } : filters),
    [loaded, filters, orderHeld],
  );

  if (!answer) {
    return <p role="status" className="text-sm text-slate-500 dark:text-slate-400">Ricerca nelle massime della Corte costituzionale…</p>;
  }
  if (!listed || answer.esito !== 'risultati') {
    return (
      <div role="alert" className="text-sm text-slate-700 dark:text-slate-200">
        <p>{problemMessage(answer as Problem)}</p>
        {answer.esito !== 'richiesta_non_valida' && (
          <SourceFailureActions
            fonte={answer.esito === 'fonte_non_raggiungibile' && answer.fonte === 'corte_costituzionale' && !answer.in_preparazione ? answer.fonte : undefined}
            onRetry={() => setAttempt((n) => n + 1)}
          />
        )}
        {/* the narrower list not arrived: the way back to the parameters stays */}
        {constitution && ruolo === 'norma' && (
          <div className="mt-2">
            <Button variant="link" onClick={() => setOnlyAtIssueFor(null)}>Torna alle massime in cui l’articolo è parametro</Button>
          </div>
        )}
      </div>
    );
  }

  const narrowing = isNarrowing(filters);
  const opened = openedFor === listedKey || narrowing;
  const shown = opened ? matching : matching.slice(0, FIRST_SHOWN);
  const lastPage = extra ? extra.pagina : listed.pagina;

  const loading = loadingMore === asked;
  const loadMore = () => {
    setLoadingMore(asked);
    setMoreFailed(null);
    searchCorteCostMassime(articleUrn, lastPage + 1, ruolo)
      .then((next) => {
        if (next.esito !== 'risultati') {
          setMoreFailed(asked);
          return;
        }
        // the index is rebuilt daily: a page read after new massime came in repeats the last rows
        const seen = new Set(loaded.map((m) => m.numero));
        const added = next.massime.filter((m) => !seen.has(m.numero));
        setMore({ asked, massime: [...(extra?.massime ?? []), ...added], pagina: next.pagina });
      })
      .catch((error) => {
        console.error('search_corte_cost_massime: no answer', error);
        setMoreFailed(asked);
      })
      .finally(() => setLoadingMore((current) => (current === asked ? null : current)));
  };

  // in a new tab, so the reader's practice stays where it is
  const credit = (
    <p className="text-[11px] text-slate-500 dark:text-slate-400">
      <a href={creditHref(CREDIT_ID)} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-700 dark:hover:text-slate-200">
        {getCredit(CREDIT_ID).attribution}
      </a>
      {listed.aggiornato_al && ` · massime aggiornate al ${formatDateItalianLong(listed.aggiornato_al)}`}
    </p>
  );

  const atIssue = listed.per_ruolo.norma;
  // drawn when there is something to narrow to, or to undo
  const roleSwitch = constitution && (ruolo === 'norma' || listedRole === 'norma' || atIssue > 0) && (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200', TOUCH_TARGET_RESPONSIVE)}>
      <input
        type="checkbox"
        className="h-4 w-4 shrink-0 accent-primary-600"
        checked={ruolo === 'norma'}
        onChange={(e) => setOnlyAtIssueFor(e.target.checked ? articleUrn : null)}
      />
      <span>Solo come norma oggetto ({formatCount(atIssue)})</span>
    </label>
  );

  if (listed.totale === 0) {
    return (
      <div className="space-y-2" aria-busy={switching || undefined}>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {listedRole ? EMPTY_IN_ROLE[listedRole] : 'Nessuna massima della Corte costituzionale nomina questo articolo.'}
        </p>
        {roleSwitch}
        {credit}
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', switching && 'opacity-60')} aria-busy={switching || undefined}>
      {credit}
      <p className="text-sm text-slate-700 dark:text-slate-200">
        {listed.totale === 1 ? '1 massima' : `${formatCount(listed.totale)} massime`}
        {listedRole && IN_ROLE[listedRole]}
        {narrowing && ` · con i filtri, ${matching.length} di ${formatCount(loaded.length)} caricate`}
      </p>
      {orderHeld && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Ordinate dalla più recente: l’ordine inverso vale quando l’elenco è completo
        </p>
      )}
      {roleSwitch}
      <ul className="divide-y divide-slate-200 dark:divide-slate-700">
        {shown.map((m) => (
          <CaseLawRow
            key={m.numero}
            decision={m.pronuncia.identita}
            authority="Corte cost."
            date={dayOf(m)}
            whenLabel={whenOf(m)}
            year={m.pronuncia.identita.anno}
            badges={[
              ...m.ruoli.map((r) => RUOLO_LABEL[r]),
              `mass. ${m.numero}`,
            ]}
            source="Corte costituzionale"
            // the decision's page on the Court's site, one click away as every row's source
            externalHref={m.pronuncia.url}
            externalNote="sul sito della Corte costituzionale"
            dossierItem={sentenzaFromDecision(m.pronuncia.identita, {
              tipo: m.pronuncia.tipo ?? undefined, data_deposito: m.pronuncia.data_deposito ?? undefined,
            })}
            context={m.titolo ? <p className="text-xs text-slate-500 dark:text-slate-400">{m.titolo}</p> : undefined}
            besideId={besideId}
            backEntry={backEntry}
          >
            {/* the Court's own paragraph breaks */}
            <span className="whitespace-pre-line">{m.testo}</span>
          </CaseLawRow>
        ))}
      </ul>
      {moreFailed === asked && (
        <p role="alert" className="text-sm text-slate-700 dark:text-slate-200">Le altre massime non sono arrivate: riprova.</p>
      )}
      {!switching && (shown.length < matching.length || !complete) && (
        <Button type="button" variant="secondary" size="sm" onClick={opened ? loadMore : () => setOpenedFor(asked)} disabled={loading}>
          {loading ? 'Caricamento…' : `Mostra altre massime (${formatCount(listed.totale - (narrowing ? loaded.length : shown.length))})`}
        </Button>
      )}
    </div>
  );
}

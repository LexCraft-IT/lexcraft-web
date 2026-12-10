import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { forumModerationService } from '../../../services/forumModerationService';
import type { Appeal, AppealStatus } from '../../../types/moderation';
import { getErrorMessage } from '../../../utils/errors';
import { MATERIA_LABEL } from '../studia/studiaLabels';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { buttonClassName } from '../../ui/buttonStyles';
import { COMMUNITY_PATH } from './CommunityThreadView';
import { DecisionForm } from './DecisionForm';
import { ForumSpace } from './ForumSpace';
import { reasonLabel } from './reportReasons';

const STATUS: Record<AppealStatus, string> = { pending: 'Da decidere', upheld: 'Accolti', rejected: 'Respinti' };
const EMPTY: Record<AppealStatus, string> = { pending: 'Nessun ricorso da decidere.', upheld: 'Nessun ricorso accolto.', rejected: 'Nessun ricorso respinto.' };

const moment = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;

/** The owners' queue of appeals against a hiding («Ricorsi», an administrator's alone), the oldest first. `onCount`: how many wait. */
export function AppealsQueue({ onCount }: { onCount: (waiting: number) => void }) {
  const [status, setStatus] = useState<AppealStatus>('pending');
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [page, setPage] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Only the last read asked for is drawn.
  const asked = useRef(0);

  const load = useCallback(async (of: AppealStatus, next: number) => {
    const turn = ++asked.current;
    setLoading(true);
    setFailed(false);
    try {
      const answer = await forumModerationService.appeals({ status: of, page: next });
      if (turn !== asked.current) return;
      setAppeals((prev) => (next === 1 ? answer.data : [...prev, ...answer.data.filter((one) => !prev.some((held) => held.id === one.id))]));
      setPage(answer.pagination);
      if (of === 'pending') onCount(answer.pagination.total);
    } catch {
      if (turn === asked.current) setFailed(true);
    } finally {
      if (turn === asked.current) setLoading(false);
    }
  }, [onCount]);

  useEffect(() => {
    const reads = asked;
    void load('pending', 1);
    return () => { reads.current += 1; };
  }, [load]);

  const choose = (next: AppealStatus) => {
    setStatus(next);
    setAppeals([]);
    setSaid(null);
    void load(next, 1);
  };
  const onDecided = (what: string) => {
    setSaid(what);
    heading.current?.focus({ preventScroll: true });
    void load(status, 1);
  };

  return (
    <section aria-labelledby="appeals-heading" aria-busy={loading}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="appeals-heading" ref={heading} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none dark:text-slate-50">Ricorsi</h2>
        <div className="w-44">
          <Select aria-label="Stato dei ricorsi" value={status} onChange={(event) => choose(event.target.value as AppealStatus)}>
            {(Object.keys(STATUS) as AppealStatus[]).map((key) => <option key={key} value={key}>{STATUS[key]}</option>)}
          </Select>
        </div>
      </div>
      <p role="status" className="mt-1 text-sm text-slate-700 dark:text-slate-300">{loading && appeals.length === 0 ? 'Caricamento dei ricorsi…' : said}</p>
      {failed && (
        <div role="alert" className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
          Impossibile caricare i ricorsi.{' '}
          <Button type="button" variant="link" onClick={() => void load(status, 1)} className="font-semibold">Riprova</Button>
        </div>
      )}
      {!loading && !failed && appeals.length === 0 && <p className="py-12 text-center font-serif text-[22px] text-slate-900 dark:text-slate-50">{EMPTY[status]}</p>}
      {appeals.length > 0 && (
        <ul aria-labelledby="appeals-heading" className="mt-3 border-t border-slate-200 dark:border-slate-800">
          {appeals.map((appeal) => <AppealRow key={appeal.id} appeal={appeal} onDecided={onDecided} />)}
        </ul>
      )}
      {appeals.length > 0 && !failed && page.page < page.pages && (
        <Button type="button" variant="secondary" onClick={() => void load(status, page.page + 1)} disabled={loading} className="mt-4 w-full">Altri ricorsi</Button>
      )}
    </section>
  );
}

type Action = 'uphold' | 'reject';

function AppealRow({ appeal, onDecided }: { appeal: Appeal; onDecided: (said: string) => void }) {
  const { item } = appeal;
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (next: Action) => { setError(null); setAction(next); };
  const what = appeal.kind === 'thread' ? 'Discussione' : 'Risposta o commento';

  const decide = async (reason: string) => {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      await forumModerationService.decideAppeal(appeal.id, { action, reason });
      setAction(null);
      onDecided(action === 'uphold' ? 'Ricorso accolto.' : 'Ricorso respinto.');
    } catch (failure) {
      // Decided meanwhile by another owner, or gone with its contribution: the list says how it stands.
      const gone = statusOf(failure) === 404 || statusOf(failure) === 409;
      if (gone) {
        setAction(null);
        onDecided(getErrorMessage(failure) || 'Il ricorso è già stato deciso.');
      } else setError(getErrorMessage(failure) || 'Impossibile registrare la decisione. Riprova.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border-b border-slate-200 py-5 dark:border-slate-800">
      <article aria-label={`Ricorso del ${moment(appeal.createdAt)}`}>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-200">{what}</span>
          {appeal.materia && <span>{MATERIA_LABEL[appeal.materia]}</span>}
          <span>ricorso del {moment(appeal.createdAt)}</span>
        </p>
        <h3 className="mt-3 text-[13px] font-semibold text-slate-900 dark:text-slate-50">Che cosa dice chi ha scritto</h3>
        <p className="mt-1 max-w-measure whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">{appeal.text}</p>
        <h3 className="mt-3 text-[13px] font-semibold text-slate-900 dark:text-slate-50">Il contributo</h3>
        {item?.title && <p className="mt-1 font-serif text-[19px] leading-snug text-slate-900 dark:text-slate-50">{item.title}</p>}
        <p className="mt-1 max-w-measure whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
          {!item || item.emptied ? <em>Il testo è stato cancellato.</em> : item.body}
        </p>
        {(item?.category || appeal.hidingReason) && (
          <p className="mt-2 max-w-measure text-sm text-slate-600 dark:text-slate-400">
            Nascosto{item?.category ? ` come «${reasonLabel(item.category)?.toLowerCase()}»` : ''}{appeal.hidingReason ? `. Motivo del moderatore: ${appeal.hidingReason}` : ''}
          </p>
        )}
        {appeal.decisionNote && <p className="mt-2 max-w-measure text-sm text-slate-600 dark:text-slate-400">Motivo della decisione{appeal.decidedAt ? ` (${moment(appeal.decidedAt)})` : ''}: {appeal.decisionNote}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {appeal.status === 'pending' && (
            <>
              <Button type="button" onClick={() => open('uphold')} aria-expanded={action === 'uphold'}>Accogli</Button>
              <Button type="button" variant="secondary" onClick={() => open('reject')} aria-expanded={action === 'reject'}>Respingi</Button>
            </>
          )}
          {item && <Link to={`${COMMUNITY_PATH}/${encodeURIComponent(appeal.threadId)}`} className={buttonClassName('link')}>Apri la discussione</Link>}
        </div>
        <ForumSpace value={action} onClose={() => setAction(null)} title={(value) => (value === 'uphold' ? 'Accogliere il ricorso?' : 'Respingere il ricorso?')} className="mt-4">
          {(value) => (
            <DecisionForm
              consequences={value === 'uphold'
                ? [['Chi l’ha scritto', 'riceve una notifica e rivede il contributo senza la scritta che è nascosto.'], ['Gli altri', 'lo leggono di nuovo, al suo posto.']]
                : [['Chi l’ha scritto', 'riceve una notifica e legge che il ricorso è stato respinto. Non può farne un altro contro questa decisione.'], ['Gli altri', 'continuano a non vedere il contributo.']]}
              confirmLabel={value === 'uphold' ? 'Accogli' : 'Respingi'}
              danger={value === 'reject'}
              reasonHelp="Scrivilo pensando che lo legga chi ha fatto ricorso: lo trova nell’esportazione dei suoi dati."
              busy={busy}
              error={error}
              onConfirm={(reason) => void decide(reason)}
              onCancel={() => setAction(null)}
            />
          )}
        </ForumSpace>
      </article>
    </li>
  );
}

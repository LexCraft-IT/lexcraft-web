import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { forumModerationService } from '../../../services/forumModerationService';
import type { ProfileReportStatus, ReportedProfile } from '../../../types/moderation';
import { getErrorMessage } from '../../../utils/errors';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { buttonClassName } from '../../ui/buttonStyles';
import { Pill } from './CommunityThreadView';
import { DecisionForm } from './DecisionForm';
import { ForumSpace } from './ForumSpace';
import { profilePath, qualificationLabel } from './forumProfileLabels';

const STATUS: Record<ProfileReportStatus, string> = { pending: 'Da decidere', confirmed: 'Accolte', dismissed: 'Archiviate' };
const EMPTY: Record<ProfileReportStatus, string> = { pending: 'Nessun profilo da decidere.', confirmed: 'Nessuna segnalazione accolta.', dismissed: 'Nessuna segnalazione archiviata.' };

const moment = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;

/** The reports «non è chi dice di essere» (G-479), one entry per profile, the oldest first: an administrator's alone. */
export function ProfileReportsQueue() {
  const [status, setStatus] = useState<ProfileReportStatus>('pending');
  const [rows, setRows] = useState<ReportedProfile[]>([]);
  const [page, setPage] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [trouble, setTrouble] = useState<'failed' | 'forbidden' | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Only the last read asked for is drawn.
  const asked = useRef(0);

  const load = useCallback(async (of: ProfileReportStatus, next: number) => {
    const turn = ++asked.current;
    setLoading(true);
    setTrouble(null);
    try {
      const answer = await forumModerationService.profileReports({ status: of, page: next });
      if (turn !== asked.current) return;
      setRows((prev) => (next === 1 ? answer.data : [...prev, ...answer.data.filter((one) => !prev.some((held) => held.profileId === one.profileId))]));
      setPage(answer.pagination);
    } catch (error) {
      if (turn === asked.current) setTrouble(statusOf(error) === 403 ? 'forbidden' : 'failed');
    } finally {
      if (turn === asked.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const reads = asked;
    void load('pending', 1);
    return () => { reads.current += 1; };
  }, [load]);

  const choose = (next: ProfileReportStatus) => {
    setStatus(next);
    setRows([]);
    setSaid(null);
    void load(next, 1);
  };
  const onDecided = (what: string) => {
    setSaid(what);
    heading.current?.focus({ preventScroll: true });
    void load(status, 1);
  };

  if (trouble === 'forbidden') return <p className="text-sm text-slate-700 dark:text-slate-300">Questa pagina è riservata agli amministratori.</p>;
  return (
    <section aria-labelledby="profile-reports-heading" aria-busy={loading}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="profile-reports-heading" ref={heading} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none dark:text-slate-50">Non è chi dice di essere</h2>
        <div className="w-44">
          <Select aria-label="Stato delle segnalazioni" value={status} onChange={(event) => choose(event.target.value as ProfileReportStatus)}>
            {(Object.keys(STATUS) as ProfileReportStatus[]).map((key) => <option key={key} value={key}>{STATUS[key]}</option>)}
          </Select>
        </div>
      </div>
      <p role="status" className="mt-1 text-sm text-slate-700 dark:text-slate-300">{loading && rows.length === 0 ? 'Caricamento delle segnalazioni…' : said}</p>
      {trouble === 'failed' && (
        <div role="alert" className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
          Impossibile caricare le segnalazioni.{' '}
          <Button type="button" variant="link" onClick={() => void load(status, 1)} className="font-semibold">Riprova</Button>
        </div>
      )}
      {!loading && !trouble && rows.length === 0 && <p className="py-12 text-center font-serif text-[22px] text-slate-900 dark:text-slate-50">{EMPTY[status]}</p>}
      {rows.length > 0 && (
        <ul aria-labelledby="profile-reports-heading" className="mt-3 border-t border-slate-200 dark:border-slate-800">
          {rows.map((row) => <ProfileRow key={row.profileId} row={row} status={status} onDecided={onDecided} />)}
        </ul>
      )}
      {rows.length > 0 && !trouble && page.page < page.pages && (
        <Button type="button" variant="secondary" onClick={() => void load(status, page.page + 1)} disabled={loading} className="mt-4 w-full">Altre segnalazioni</Button>
      )}
    </section>
  );
}

type Action = 'confirm' | 'dismiss' | 'restore';
const TITLE: Record<Action, string> = { confirm: 'Ritirare il nome?', dismiss: 'Archiviare le segnalazioni?', restore: 'Restituire il nome?' };
const CONFIRM: Record<Action, string> = { confirm: 'Ritira il nome', dismiss: 'Archivia', restore: 'Restituisci il nome' };
const DONE: Record<Action, string> = { confirm: 'Nome ritirato.', dismiss: 'Segnalazioni archiviate.', restore: 'Nome restituito.' };
const LOG_ONLY = 'Resta nel registro della moderazione: lo leggono solo i moderatori e gli amministratori.';
const REASON_HELP: Record<Action, string> = { confirm: 'Chi ha il profilo legge questo motivo: non nominare chi ha segnalato.', dismiss: LOG_ONLY, restore: LOG_ONLY };
const CONSEQUENCES: Record<Action, ReadonlyArray<readonly [string, string]>> = {
  confirm: [
    ['Chi ha il profilo', 'legge nel suo profilo che il nome è stato ritirato, con il motivo scritto qui. Non può più scrivere nel Forum né cambiare il profilo, finché il nome non gli viene restituito.'],
    ['Gli altri', 'leggono «nome ritirato» al posto del nome e della qualifica, su tutto quello che ha scritto.'],
  ],
  dismiss: [['Chi ha il profilo', 'non riceve niente.'], ['Gli altri', 'continuano a vedere il profilo com’è.']],
  restore: [['Chi ha il profilo', 'può di nuovo scrivere e cambiare il profilo.'], ['Gli altri', 'rivedono il nome e la qualifica, su tutto quello che ha scritto.']],
};

function ProfileRow({ row, status, onDecided }: { row: ReportedProfile; status: ProfileReportStatus; onDecided: (said: string) => void }) {
  const { profile, account, reports } = row;
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (next: Action) => { setError(null); setAction(next); };
  const name = profile?.name ?? 'Profilo che non c’è più';

  const decide = async (reason: string) => {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      if (action === 'restore') await forumModerationService.restoreProfileName(row.profileId, reason);
      else await forumModerationService.resolveProfileReports(row.profileId, { action, reason });
      setAction(null);
      onDecided(DONE[action]);
    } catch (failure) {
      // Decided meanwhile by another administrator, or the profile went: the list says how it stands.
      if (statusOf(failure) === 404 || statusOf(failure) === 409) {
        setAction(null);
        onDecided(getErrorMessage(failure) || 'Questo profilo è già stato deciso.');
      } else setError(getErrorMessage(failure) || 'Impossibile registrare la decisione. Riprova.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border-b border-slate-200 py-5 dark:border-slate-800">
      <article aria-label={name}>
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-serif text-[19px] leading-snug text-slate-900 dark:text-slate-50">{name}</h3>
          {profile?.withdrawn && <Pill strong>Nome ritirato</Pill>}
        </div>
        {profile && <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{[qualificationLabel(profile.qualification), profile.identity === 'real_name' ? 'nome vero dichiarato' : 'pseudonimo'].filter(Boolean).join(' · ')}</p>}
        {account && <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-400">Account: {account.username}, {account.email}</p>}
        {!profile && <p className="mt-1 text-sm italic text-slate-600 dark:text-slate-400">L’account è stato cancellato, o il profilo è passato a uno pseudonimo: si può solo archiviare.</p>}
        <h4 className="mt-4 text-[13px] font-semibold text-slate-900 dark:text-slate-50">{reports.length === 1 ? '1 segnalazione' : `${reports.length} segnalazioni`}</h4>
        <ul className="mt-1 grid gap-1.5 text-sm text-slate-700 dark:text-slate-300">
          {reports.map((report, index) => (
            <li key={`${report.createdAt}-${index}`}>
              <span className="text-slate-600 dark:text-slate-400">{moment(report.createdAt)}</span>
              <p className="max-w-measure whitespace-pre-wrap">{report.details ? `«${report.details}»` : 'Senza altre parole.'}</p>
              {report.resolutionNote && <p className="max-w-measure text-slate-600 dark:text-slate-400">Motivo della decisione{report.resolvedAt ? ` (${moment(report.resolvedAt)})` : ''}: {report.resolutionNote}</p>}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {status === 'pending' && profile && !profile.withdrawn && <Button type="button" variant="danger" onClick={() => open('confirm')} aria-expanded={action === 'confirm'}>Ritira il nome</Button>}
          {status === 'pending' && <Button type="button" variant="secondary" onClick={() => open('dismiss')} aria-expanded={action === 'dismiss'}>Archivia</Button>}
          {profile?.withdrawn && <Button type="button" variant="secondary" onClick={() => open('restore')} aria-expanded={action === 'restore'}>Restituisci il nome</Button>}
          {profile && <Link to={profilePath(row.profileId)} className={buttonClassName('link')}>Vedi la pagina pubblica</Link>}
        </div>
        <ForumSpace value={action} onClose={() => setAction(null)} title={(value) => TITLE[value]} className="mt-4">
          {(value) => (
            <DecisionForm consequences={CONSEQUENCES[value]} confirmLabel={CONFIRM[value]} danger={value === 'confirm'} reasonHelp={REASON_HELP[value]} busy={busy} error={error} onConfirm={(reason) => void decide(reason)} onCancel={() => setAction(null)} />
          )}
        </ForumSpace>
      </article>
    </li>
  );
}

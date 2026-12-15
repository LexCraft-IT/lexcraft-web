import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { PUBLIC_PROFILE_PAGE } from '../../../features/sections/pageNames';
import { useInDesktopApp } from '../../../hooks/useInDesktopApp';
import { useOwnForumProfile } from '../../../hooks/useOwnForumProfile';
import { forumProfileService } from '../../../services/forumProfileService';
import type { PublicForumProfile, ValidatedContribution } from '../../../types/forumProfile';
import { getErrorMessage } from '../../../utils/errors';
import { PageFrame } from '../../layout/PageFrame';
import { MATERIA_LABEL } from '../studia/studiaLabels';
import { Button } from '../../ui/Button';
import { Textarea } from '../../ui/Textarea';
import { buttonClassName } from '../../ui/buttonStyles';
import { COMMUNITY_PATH, Pill } from './CommunityThreadView';
import { ForumSpace } from './ForumSpace';
import { ProfileGate } from './ProfileGate';
import { OWN_PROFILE_PATH, qualificationLabel, roleLabel } from './forumProfileLabels';

const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;
const day = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/** A person's public page in the Forum (`/forum/profili/:profileId`), while the profiles are on. */
export function ForumPublicProfilePage() {
  const { profileId = '' } = useParams<{ profileId: string }>();
  const state = useOwnForumProfile();
  return (
    <PageFrame title={PUBLIC_PROFILE_PAGE} kicker="forum" width="reading">
      <ProfileGate state={state}><PublicProfile key={profileId} id={profileId} own={state.own?.profile?.id === profileId} /></ProfileGate>
    </PageFrame>
  );
}

function PublicProfile({ id, own }: { id: string; own: boolean }) {
  const [profile, setProfile] = useState<PublicForumProfile | null>(null);
  const [trouble, setTrouble] = useState<'missing' | 'failed' | null>(null);
  const readOnly = useInDesktopApp();
  const load = useCallback(() => forumProfileService.read(id).then(setProfile, (error: unknown) => setTrouble(statusOf(error) === 404 ? 'missing' : 'failed')), [id]);
  useEffect(() => { void load(); }, [load]);

  if (trouble === 'missing') {
    return <p className="text-sm text-slate-700 dark:text-slate-300">Questo profilo non c’è più. <Link to={COMMUNITY_PATH} className={buttonClassName('link')}>Vai alla Community</Link></p>;
  }
  if (trouble) {
    return (
      <div role="alert" className="rounded-lg border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
        Impossibile caricare il profilo.{' '}
        <Button type="button" variant="link" onClick={() => { setTrouble(null); void load(); }} className="font-semibold">Riprova</Button>
      </div>
    );
  }
  if (!profile) return <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Caricamento del profilo…</p>;

  const withdrawn = profile.identity === 'withdrawn';
  const qualification = qualificationLabel(profile.qualification);
  return (
    <article aria-labelledby="forum-profile-name" className="grid gap-6">
      <header>
        <h2 id="forum-profile-name" className="font-serif text-[28px] leading-tight text-slate-900 dark:text-slate-50">{withdrawn ? 'Nome ritirato' : profile.name}</h2>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          {withdrawn
            ? 'I responsabili del Forum hanno ritirato il nome di questo profilo.'
            : <>{qualification && `${qualification} · `}{profile.identity === 'real_name' ? 'nome e qualifica dichiarati da chi scrive' : 'pseudonimo, qualifica dichiarata da chi scrive'}</>}
        </p>
        {own && <Link to={OWN_PROFILE_PATH} className={buttonClassName('link')}>Modifica il tuo profilo</Link>}
      </header>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
        <div><dt className="text-slate-600 dark:text-slate-400">Punteggio</dt><dd className="font-serif text-xl tabular-nums text-slate-900 dark:text-slate-50">{profile.score}</dd></div>
        <div><dt className="text-slate-600 dark:text-slate-400">Contributi validati</dt><dd className="font-serif text-xl tabular-nums text-slate-900 dark:text-slate-50">{profile.validatedCount}</dd></div>
      </dl>
      {profile.roles.length > 0 && <ul aria-label="Ruoli nel Forum" className="flex flex-wrap gap-2">{profile.roles.map((role) => <li key={`${role.role}-${role.materia}`}><Pill strong>{roleLabel(role)}</Pill></li>)}</ul>}
      {profile.materie.length > 0 && <ul aria-label="Materie che segue" className="flex flex-wrap gap-2">{profile.materie.map((materia) => <li key={materia}><Pill>{MATERIA_LABEL[materia]}</Pill></li>)}</ul>}
      {profile.validatedCount > 0 && <Validated id={id} />}
      {!own && !withdrawn && !readOnly && <ReportProfile id={id} />}
    </article>
  );
}

/** The person's validated contributions, the newest first. */
function Validated({ id }: { id: string }) {
  const [rows, setRows] = useState<ValidatedContribution[]>([]);
  const [page, setPage] = useState({ page: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async (next: number) => {
    setLoading(true);
    setFailed(false);
    try {
      const answer = await forumProfileService.validated(id, next);
      setRows((prev) => (next === 1 ? answer.data : [...prev, ...answer.data]));
      setPage(answer.pagination);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => { void load(1); }, [load]);
  return (
    <section aria-labelledby="forum-profile-validated">
      <h3 id="forum-profile-validated" className="text-base font-semibold text-slate-900 dark:text-slate-50">Contributi validati</h3>
      <ul className="mt-2 border-b border-slate-200 dark:border-slate-800">
        {rows.map((row) => (
          <li key={`${row.kind}-${row.commentId ?? row.threadId}`} className="border-t border-slate-200 py-3 dark:border-slate-800">
            <Link to={`${COMMUNITY_PATH}/${encodeURIComponent(row.threadId)}`} className={buttonClassName('link')}>{row.title || row.decisionLabel || row.articleLabel || 'Discussione su un passo'}</Link>
            <p className="text-[13px] text-slate-600 dark:text-slate-400">{[row.kind === 'thread' ? 'Glossa' : 'Risposta', row.materia && MATERIA_LABEL[row.materia], `${row.count} ${row.count === 1 ? 'validazione' : 'validazioni'}`, day(row.validatedAt)].filter(Boolean).join(' · ')}</p>
          </li>
        ))}
      </ul>
      {failed && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">Impossibile caricare i contributi validati. <Button type="button" variant="link" onClick={() => void load(page.page + 1)} className="font-semibold">Riprova</Button></p>}
      {!failed && page.page < page.pages && page.page > 0 && <Button type="button" variant="secondary" onClick={() => void load(page.page + 1)} disabled={loading} className="mt-3 w-full">Altri contributi</Button>}
    </section>
  );
}

/** «Non è chi dice di essere» (G-479): read by the owners alone. */
function ReportProfile({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const said = useRef<HTMLParagraphElement>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await forumProfileService.report(id, details.trim() || undefined);
      setOpen(false);
      setSent(true);
      requestAnimationFrame(() => said.current?.focus({ preventScroll: true }));
    } catch (failure) {
      setError(getErrorMessage(failure) || 'Impossibile inviare la segnalazione. Riprova.');
    } finally {
      setBusy(false);
    }
  };
  if (sent) return <p ref={said} tabIndex={-1} role="status" className="text-sm text-slate-700 focus:outline-none dark:text-slate-300">Segnalazione inviata ai responsabili del Forum.</p>;
  return (
    <div>
      <Button type="button" variant="quiet" onClick={() => setOpen((was) => !was)} aria-expanded={open} disabled={busy} icon={<AlertTriangle size={14} aria-hidden />} className="gap-1.5 px-2">Non è chi dice di essere</Button>
      <ForumSpace value={open ? 'report' : null} onClose={() => { if (!busy) setOpen(false); }} title="Segnalare questo profilo?" className="mt-3">
        {() => (
          <form onSubmit={(event) => void submit(event)} noValidate className="grid gap-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">La leggono solo i responsabili del Forum, che possono ritirare il nome. Chi ha il profilo non sa chi ha segnalato.</p>
            <Textarea label="Perché non è chi dice di essere (facoltativo)" value={details} onChange={(event) => setDetails(event.target.value)} rows={3} maxLength={1000} disabled={busy} />
            {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
            <div className="flex justify-end gap-3">
              <Button type="button" variant="quiet" onClick={() => setOpen(false)} disabled={busy}>Annulla</Button>
              <Button type="submit" variant="danger" loading={busy}>Segnala</Button>
            </div>
          </form>
        )}
      </ForumSpace>
    </div>
  );
}

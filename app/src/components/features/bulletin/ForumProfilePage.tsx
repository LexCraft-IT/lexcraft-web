import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { OWN_PROFILE_PAGE } from '../../../features/sections/pageNames';
import { useOwnForumProfile } from '../../../hooks/useOwnForumProfile';
import { forumProfileService } from '../../../services/forumProfileService';
import type { OwnForumProfile, Qualification } from '../../../types/forumProfile';
import type { Materia } from '../../../types/studia';
import { getErrorMessage } from '../../../utils/errors';
import { PageFrame } from '../../layout/PageFrame';
import { SUBJECTS_BY_AREA } from '../../../constants/subjects';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { buttonClassName } from '../../ui/buttonStyles';
import { FIELD_LABEL } from '../../ui/controlStyles';
import { ProfileGate } from './ProfileGate';
import { COMMUNITY_PATH } from './CommunityThreadView';
import { QUALIFICATION_LABEL, profilePath } from './forumProfileLabels';

/** «Il tuo profilo» (`/forum/profilo`): the one public identity of the person in the Forum, while the profiles are on. */
export function ForumProfilePage() {
  const state = useOwnForumProfile();
  return (
    <PageFrame title={OWN_PROFILE_PAGE} kicker="forum" line="Come ti vedono gli altri nel Forum" width="reading">
      <ProfileGate state={state}>{state.own && <OwnProfile own={state.own} onSaved={state.setOwn} />}</ProfileGate>
    </PageFrame>
  );
}

function OwnProfile({ own, onSaved }: { own: OwnForumProfile; onSaved: (own: OwnForumProfile) => void }) {
  const { profile } = own;
  const [identity, setIdentity] = useState<'real_name' | 'pseudonym'>(profile?.identity ?? 'real_name');
  const [realName, setRealName] = useState(profile?.realName ?? '');
  const [pseudonym, setPseudonym] = useState(profile?.pseudonym ?? '');
  const [qualification, setQualification] = useState<Qualification | ''>(profile?.qualification ?? '');
  const [materie, setMaterie] = useState<Materia[]>(profile?.materie ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (own.nameWithdrawn) {
    return (
      <div className="grid gap-3 text-sm text-slate-700 dark:text-slate-300">
        <p className="text-base font-semibold text-slate-900 dark:text-slate-50">Il nome del tuo profilo è stato ritirato dai responsabili del Forum.</p>
        {own.nameWithdrawn.reason && <p className="whitespace-pre-wrap">Motivo: {own.nameWithdrawn.reason}</p>}
        <p>Finché non lo restituiscono non puoi scrivere nel Forum né cambiare il profilo. Quello che hai scritto resta, sotto «nome ritirato».</p>
      </div>
    );
  }

  const standing = own.contributions.glosse + own.contributions.risposte;
  // What is already published changes its name with the profile: said before, never found out after.
  const reveals = identity === 'real_name' && profile?.identity !== 'real_name' && standing > 0;
  const blocked = identity === 'pseudonym' && profile?.identity !== 'pseudonym' && standing > 0;
  const published = standing === 1 ? 'Il contributo che hai già pubblicato' : `I ${standing} contributi che hai già pubblicato`;
  const changed = () => { setSaved(false); setError(null); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || blocked) return;
    const name = (identity === 'real_name' ? realName : pseudonym).trim();
    if (name.length < 3) {
      setError(identity === 'real_name' ? 'Scrivi nome e cognome.' : 'Lo pseudonimo deve avere almeno 3 caratteri.');
      return;
    }
    if (!qualification) {
      setError('Scegli la qualifica.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(await forumProfileService.save({ qualification, materie, ...(identity === 'real_name' ? { identity, realName: name } : { identity, pseudonym: name }) }));
      setSaved(true);
    } catch (failure) {
      setError(getErrorMessage(failure) || 'Impossibile salvare il profilo. Riprova.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form aria-label="Il tuo profilo nel Forum" onSubmit={(event) => void submit(event)} noValidate className="grid gap-6">
      <div className="grid gap-3">
        <SegmentedTabs
          label="Con quale nome scrivi"
          value={identity}
          onChange={(next) => { setIdentity(next); changed(); }}
          size="sm"
          className="w-full sm:w-fit"
          tabClassName="flex-1 whitespace-nowrap sm:flex-none sm:px-4"
          disabled={busy}
          tabs={[{ id: 'real_name', label: 'Nome vero' }, { id: 'pseudonym', label: 'Pseudonimo' }]}
        />
        <p className="text-sm text-slate-700 dark:text-slate-300">
          {identity === 'real_name'
            ? 'Con il nome vero puoi scrivere glosse, rispondere e commentare.'
            : 'Con uno pseudonimo puoi rispondere e commentare. Le glosse si firmano con il nome vero.'}
        </p>
        {identity === 'real_name'
          ? <Input label="Nome e cognome" value={realName} onChange={(event) => { setRealName(event.target.value); changed(); }} autoComplete="name" maxLength={80} disabled={busy} helperText="Lo dichiari tu: gli altri possono segnalare un nome che non è il tuo." />
          : <Input label="Pseudonimo" value={pseudonym} onChange={(event) => { setPseudonym(event.target.value); changed(); }} autoComplete="off" maxLength={30} disabled={busy} helperText="Lettere, cifre, punti e trattini. Non può essere il tuo nome utente." />}
        {reveals && <p className="text-sm font-medium text-amber-800 dark:text-amber-300">{published} nel Forum {standing === 1 ? 'mostrerà' : 'mostreranno'} il nome vero. Finché {standing === 1 ? 'resta pubblicato' : 'restano pubblicati'} non puoi tornare a uno pseudonimo.</p>}
        {blocked && <p className="text-sm font-medium text-amber-800 dark:text-amber-300">{published} nel Forum {standing === 1 ? 'porta' : 'portano'} un altro nome: per usare uno pseudonimo {standing === 1 ? 'cancellalo' : 'cancellali'} prima.</p>}
      </div>

      <Select label="Qualifica" value={qualification} onChange={(event) => { setQualification(event.target.value as Qualification); changed(); }} disabled={busy} helperText="Si vede accanto al nome, come dichiarata da te: nessuno la verifica.">
        <option value="" disabled>Scegli la qualifica</option>
        {(Object.keys(QUALIFICATION_LABEL) as Qualification[]).map((key) => <option key={key} value={key}>{QUALIFICATION_LABEL[key]}</option>)}
      </Select>

      <fieldset disabled={busy}>
        <legend className={FIELD_LABEL}>Materie che segui (facoltative)</legend>
        {SUBJECTS_BY_AREA.map(({ area, label, subjects }) => (
          <div key={area} role="group" aria-label={label} className="pt-2">
            <p aria-hidden className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
            <div className="grid sm:grid-cols-2">
              {subjects.map((subject) => (
                <label key={subject.id} className="flex min-h-11 items-center gap-3 text-sm text-slate-800 md:min-h-9 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={materie.includes(subject.id)}
                    onChange={(event) => { setMaterie((prev) => (event.target.checked ? [...prev, subject.id] : prev.filter((one) => one !== subject.id))); changed(); }}
                    className="size-4 shrink-0 dark:[color-scheme:dark]"
                  />
                  {subject.label}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>

      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={busy} disabled={blocked}>{reveals ? 'Salva e mostra il nome vero' : 'Salva'}</Button>
        {profile && <Link to={profilePath(profile.id)} className={buttonClassName('link')}>Vedi la pagina pubblica</Link>}
        <Link to={COMMUNITY_PATH} className={buttonClassName('link')}>Vai alla Community</Link>
        <p role="status" className="text-sm text-slate-700 dark:text-slate-300">{saved ? 'Profilo salvato.' : ''}</p>
      </div>
    </form>
  );
}

import { useState } from 'react';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { Select } from '../../../ui/Select';
import { workService } from '../../../../services/workService';
import type { MemberInput, WorkMember } from '../../../../types/work';
import { Live } from '../WorkSettingsKit';
import { centsToEuros, eurosToCents, ROLE_LABEL, ROLES, STATE_LABEL, STATES } from './studioText';
import { useStudioWrite } from './useStudioWrite';

/**
 * A new member (`member` null) or the edit of one. It keeps the version it was opened on: a write refused as stale keeps
 * it open with the refusal shown, so what was typed is not lost and the fresh row is read. The person who holds the account has no role or
 * state to change (409 `self_member`).
 */
export function StudioMemberForm({ member, onClose }: { member: WorkMember | null; onClose: () => void }) {
  const [name, setName] = useState(member?.name ?? '');
  const [shortName, setShortName] = useState(member?.shortName ?? '');
  const [email, setEmail] = useState(member?.email ?? '');
  const [role, setRole] = useState(member?.role ?? 'collaborator');
  const [state, setState] = useState(member?.state ?? 'active');
  const [rate, setRate] = useState(centsToEuros(member?.hourlyRateCents ?? null));
  const [shown, setShown] = useState(false);
  const write = useStudioWrite();
  const locked = Boolean(member?.isSelf);

  const cents = eurosToCents(rate);
  const errors = {
    name: name.trim() === '' ? 'Scrivi il nome.' : undefined,
    email: email.trim() !== '' && !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'L’indirizzo non sembra completo.' : undefined,
    rate: cents === undefined ? 'Scrivi una cifra in euro, per esempio 120 o 120,50.' : undefined,
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setShown(true);
    if (errors.name || errors.email || errors.rate) return;
    const fields: MemberInput = {
      name: name.trim(), shortName: shortName.trim() || null, email: email.trim() || null, role, state, hourlyRateCents: cents ?? null,
    };
    const result = await write.run(
      () => (member ? workService.updateMember(member.id, { ...fields, version: member.version }) : workService.createMember(fields)),
      'La persona non è stata salvata.',
    );
    // A stale write keeps the form open: what was typed stays, the refusal is read below and the row is read again.
    if (result.ok) onClose();
  }

  const id = member?.id ?? 'new';
  return (
    <form onSubmit={submit} aria-label={member ? `Modifica ${member.name}` : 'Nuova persona'} className="grid gap-3 rounded-lg border border-slate-300 p-3 dark:border-slate-700">
      <h4 className="text-sm font-semibold text-ink-900 dark:text-ink-50">{member ? 'Modifica la persona' : 'Nuova persona'}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nome e cognome" value={name} maxLength={300} autoFocus error={shown ? errors.name : undefined} onChange={(e) => setName(e.target.value)} />
        <Input label="Nome breve (facoltativo)" helperText="Come compare negli elenchi, per esempio «A. Rossi»." value={shortName} maxLength={100} onChange={(e) => setShortName(e.target.value)} />
        <Input label="Email (facoltativa)" type="email" value={email} error={shown ? errors.email : undefined} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Tariffa oraria in euro (facoltativa)" inputMode="decimal" helperText="Vale dove la voce o la pratica non ne indicano una." value={rate} error={shown ? errors.rate : undefined} onChange={(e) => setRate(e.target.value)} />
        <Select size="lg" label="Ruolo" id={`studio-role-${id}`} value={role} disabled={locked} helperText={locked ? 'Hai un accesso tuo: il ruolo non si cambia.' : undefined} onChange={(e) => setRole(e.target.value as typeof role)}>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
        <Select size="lg" label="Stato" id={`studio-state-${id}`} value={state} disabled={locked} onChange={(e) => setState(e.target.value as typeof state)}>
          {STATES.map((s) => <option key={s} value={s}>{STATE_LABEL[s]}</option>)}
        </Select>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" loading={write.busy}>{member ? 'Salva' : 'Aggiungi'}</Button>
        <Button type="button" variant="secondary" size="lg" onClick={onClose}>Annulla</Button>
      </div>
      <Live error={write.error} />
    </form>
  );
}

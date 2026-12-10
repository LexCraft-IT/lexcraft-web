import { useRef, useState } from 'react';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { Select } from '../../../ui/Select';
import { workService } from '../../../../services/workService';
import type { MemberInput, WorkMember } from '../../../../types/work';
import { Live } from '../WorkSettingsKit';
import { centsToEuros, eurosToCents, ROLE_LABEL, ROLES, STATE_LABEL, STATES } from './studioText';
import { useStudioWrite } from './useStudioWrite';

/** What a lawyer signs with, read by the document templates: each a box, empty for none. */
const SIGNING = [
  { key: 'title', label: 'Titolo', clash: 'il titolo', max: 40, help: 'Scritto prima del nome nei documenti, per esempio «Avv.».' },
  { key: 'bar', label: 'Foro', clash: 'il foro', max: 100 },
  { key: 'taxCode', label: 'Codice fiscale', clash: 'il codice fiscale', max: 20 },
  { key: 'vatNumber', label: 'Partita IVA', clash: 'la partita IVA', max: 20 },
  { key: 'pec', label: 'PEC', clash: 'la PEC', max: 320 },
  { key: 'phone', label: 'Telefono', clash: 'il telefono', max: 100 },
  { key: 'address', label: 'Indirizzo dello studio', clash: 'l’indirizzo', max: 300 },
] as const;
type SigningKey = (typeof SIGNING)[number]['key'];
const signingOf = (m: WorkMember | null) => Object.fromEntries(SIGNING.map(({ key }) => [key, m?.[key] ?? null])) as Record<SigningKey, string | null>;

const memberFields = (m: WorkMember): MemberInput => ({
  name: m.name, shortName: m.shortName, email: m.email, role: m.role, state: m.state, hourlyRateCents: m.hourlyRateCents,
  ...signingOf(m),
});
const FIELD_LABEL: Record<keyof MemberInput, string> = {
  name: 'il nome', shortName: 'il nome breve', email: 'l’email', role: 'il ruolo', state: 'lo stato', hourlyRateCents: 'la tariffa oraria',
  ...(Object.fromEntries(SIGNING.map(({ key, clash }) => [key, clash])) as Record<SigningKey, string>),
};
const shownValue = (value: unknown): string => (value === null || value === undefined || value === '' ? 'vuoto' : typeof value === 'number' ? centsToEuros(value) : (ROLE_LABEL as Record<string, string>)[String(value)] ?? (STATE_LABEL as Record<string, string>)[String(value)] ?? String(value));

/**
 * A new member (`member` null) or the edit of one. It keeps the version it was opened on: a write refused as stale keeps
 * it open with the refusal shown, so what was typed is not lost. An edit sends only the fields the person changed, so
 * what someone else changed meanwhile is not overwritten; if it is the same field, the new value is shown first. The person who holds the account has no role or
 * state to change (409 `self_member`).
 */
export function StudioMemberForm({ member, onClose }: { member: WorkMember | null; onClose: () => void }) {
  const [name, setName] = useState(member?.name ?? '');
  const [shortName, setShortName] = useState(member?.shortName ?? '');
  const [email, setEmail] = useState(member?.email ?? '');
  const [role, setRole] = useState(member?.role ?? 'collaborator');
  const [state, setState] = useState(member?.state ?? 'active');
  const [rate, setRate] = useState(centsToEuros(member?.hourlyRateCents ?? null));
  const [signing, setSigning] = useState(() => signingOf(member));
  const [shown, setShown] = useState(false);
  const [clash, setClash] = useState<string | null>(null);
  // What the form opened with: an edit sends only what was changed from this, never the fields it did not touch.
  const opened = useRef<MemberInput | null>(member ? memberFields(member) : null);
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
      ...(Object.fromEntries(SIGNING.map(({ key }) => [key, signing[key]?.trim() || null])) as Record<SigningKey, string | null>),
    };
    let patch: Partial<MemberInput> = {};
    if (member && opened.current) {
      const base = opened.current;
      const now = memberFields(member);
      const mine = (Object.keys(fields) as (keyof MemberInput)[]).filter((k) => fields[k] !== base[k]);
      // Someone else changed a field I also changed: say what is there now before overwriting it, once.
      const clashing = mine.filter((k) => now[k] !== base[k] && now[k] !== fields[k]);
      if (clashing.length > 0) {
        setClash(`Nel frattempo ${clashing.map((k) => `${FIELD_LABEL[k]} è diventato «${shownValue(now[k])}»`).join('; ')}. Se salvi di nuovo, vale quello che hai scritto tu.`);
        opened.current = { ...base, ...Object.fromEntries(clashing.map((k) => [k, now[k]])) };
        return;
      }
      patch = Object.fromEntries(mine.map((k) => [k, fields[k]]));
    }
    setClash(null);
    const result = await write.run(
      () => (member ? workService.updateMember(member.id, { ...patch, version: member.version }) : workService.createMember(Object.fromEntries(Object.entries(fields).filter(([key, value]) => value !== null || !SIGNING.some((field) => field.key === key))) as unknown as MemberInput)),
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
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="pb-2 text-sm text-slate-600 dark:text-slate-400">Dati per firmare: i modelli di documento li scrivono negli atti. Restano su questo computer.</legend>
        {SIGNING.map((field) => (
          <Input key={field.key} label={field.label} maxLength={field.max} helperText={'help' in field ? field.help : undefined} value={signing[field.key] ?? ''} onChange={(e) => setSigning((now) => ({ ...now, [field.key]: e.target.value }))} />
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" loading={write.busy}>{member ? 'Salva' : 'Aggiungi'}</Button>
        <Button type="button" variant="secondary" size="lg" onClick={onClose}>Annulla</Button>
      </div>
      <Live error={clash ?? write.error} />
    </form>
  );
}

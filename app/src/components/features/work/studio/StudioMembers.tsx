import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { ConfirmDialog } from '../../../ui/ConfirmDialog';
import { workService } from '../../../../services/workService';
import { memberName, type WorkMember, type WorkOrganisation } from '../../../../types/work';
import { Live, SubHeading } from '../WorkSettingsKit';
import { StudioMemberForm } from './StudioMemberForm';
import { rateLabel, ROLE_LABEL, STATE_LABEL } from './studioText';
import { useStudioWrite } from './useStudioWrite';

const MUTED = 'text-sm text-slate-600 dark:text-slate-400';

/** The members: list, new, edit, trash (409 `self_member`, `member_in_use` explained), and «Quale di questi sei tu?». */
export function StudioMembers({ org, members }: { org: WorkOrganisation; members: WorkMember[] }) {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [asking, setAsking] = useState<{ member: WorkMember; origin: HTMLElement | null } | null>(null);
  const [claiming, setClaiming] = useState<{ member: WorkMember; origin: HTMLElement | null } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [inUse, setInUse] = useState<string | null>(null);
  const write = useStudioWrite();
  const present = members.filter((m) => m.state !== 'left');
  const left = members.filter((m) => m.state === 'left');
  const self = members.find((m) => m.isSelf) ?? null;
  const others = present.filter((m) => !m.isSelf);

  async function trash() {
    if (!asking) return;
    const { member } = asking;
    setAsking(null);
    const result = await write.run(() => workService.trashMember(member.id, member.version), 'La persona non è stata tolta.');
    setNote(result.ok ? `${member.name} è stata tolta dall’elenco.` : null);
    setInUse(!result.ok && result.code === 'member_in_use' ? member.id : null);
  }
  async function leave(member: WorkMember) {
    const result = await write.run(() => workService.updateMember(member.id, { state: 'left', version: member.version }), 'Non sono riuscito a segnarla come uscita.');
    setNote(result.ok ? `${member.name} risulta uscita dallo studio.` : null);
    setInUse(null);
  }
  async function claim() {
    if (!claiming) return;
    const { member } = claiming;
    setClaiming(null);
    const result = await write.run(() => workService.claimMember(member.id, member.version), 'Non sono riuscito a registrare la scelta.');
    setNote(result.ok ? `Ora sei ${member.name}.` : null);
  }

  const row = (m: WorkMember) => {
    const name = memberName(m) ?? m.name;
    return (
      <li key={m.id} className="grid gap-2 border-b border-slate-200 py-3 sm:grid-cols-[1fr_auto] sm:items-center dark:border-slate-800">
        {editing === m.id ? (
          <div className="sm:col-span-2"><StudioMemberForm member={m} onClose={() => setEditing(null)} /></div>
        ) : (
          <>
            <div className="grid gap-0.5">
              <p className="font-medium text-ink-900 dark:text-ink-50">
                {m.name}
                {m.isSelf && <span className="ml-2 rounded border border-slate-400 px-1.5 py-0.5 text-xs font-normal text-slate-700 dark:border-slate-500 dark:text-slate-300">Sei tu</span>}
              </p>
              <p className={MUTED}>
                {ROLE_LABEL[m.role]} · {STATE_LABEL[m.state]}
                {m.shortName && m.shortName !== m.name ? ` · negli elenchi: ${name}` : ''}
                {m.email ? ` · ${m.email}` : ''}
                {m.hourlyRateCents !== null ? ` · ${rateLabel(m.hourlyRateCents)}` : ''}
              </p>
            </div>
            {inUse === m.id && write.error && m.state !== 'left' && <p role="alert" className="text-sm text-red-700 sm:col-span-2 dark:text-red-300">{write.error}</p>}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button variant="secondary" size="lg" icon={<Pencil size={16} aria-hidden />} aria-label={`Modifica ${m.name}`} onClick={() => { setEditing(m.id); setNote(null); write.clear(); }}>Modifica</Button>
              {!m.isSelf && (
                <Button variant="quiet" size="lg" icon={<Trash2 size={16} aria-hidden />} aria-label={`Togli ${m.name}`} onClick={(e) => { setAsking({ member: m, origin: e.currentTarget }); setNote(null); write.clear(); }}>Togli</Button>
              )}
              {!m.isSelf && inUse === m.id && write.error && m.state !== 'left' && (
                <Button variant="secondary" size="lg" aria-label={`Segna ${m.name} come uscita`} onClick={() => void leave(m)}>Segna come uscita</Button>
              )}
            </div>
          </>
        )}
      </li>
    );
  };

  return (
    <section className="grid gap-3" aria-labelledby="studio-members-h">
      <SubHeading id="studio-members-h" hint="Chi lavora nello studio. Chi ha lasciato lo studio non si elimina: si segna come uscito, così resta nello storico.">Persone dello studio</SubHeading>

      {org.selfUnclaimed && self && (
        <div role="group" aria-labelledby="studio-claim-h" className="grid gap-2 rounded-lg border border-amber-500 bg-amber-50 p-3 dark:border-amber-400 dark:bg-amber-950/40">
          <h4 id="studio-claim-h" className="text-sm font-semibold text-ink-900 dark:text-ink-50">Quale di queste persone sei tu?</h4>
          <p className={MUTED}>
            Per ora il tuo accesso è registrato come «{self.name}». Se sei una delle persone qui sotto, indicalo: il tuo lavoro passa a quel nome.
            Se «{self.name}» è già il tuo nome, correggilo con «Modifica».
          </p>
          {others.length === 0 ? <p className={MUTED}>Non ci sono altre persone nell’elenco: aggiungile prima.</p> : (
            <ul className="flex flex-wrap gap-2">
              {others.map((m) => (
                <li key={m.id}><Button variant="secondary" size="lg" aria-label={`Sono ${m.name}`} onClick={(e) => setClaiming({ member: m, origin: e.currentTarget })}>Sono {m.name}</Button></li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div>
        <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={() => { setEditing('new'); setNote(null); write.clear(); }} disabled={editing === 'new'}>Nuova persona</Button>
      </div>
      {editing === 'new' && <StudioMemberForm member={null} onClose={() => setEditing(null)} />}

      {present.length === 0 && <p className={MUTED}>Nessuna persona nello studio.</p>}
      <ul>{present.map(row)}</ul>

      {left.length > 0 && (
        <div className="grid gap-1">
          <h4 className="text-sm font-semibold text-ink-900 dark:text-ink-50">Non più nello studio</h4>
          <ul>{left.map(row)}</ul>
        </div>
      )}

      <Live error={inUse && members.some((m) => m.id === inUse && m.state !== 'left') ? null : write.error} note={note ? { kind: 'ok', text: note } : null} />

      <ConfirmDialog
        open={asking !== null}
        variant="danger"
        focusCancel
        title="Togliere questa persona?"
        message={asking ? `${asking.member.name} esce dall’elenco. Se compare in pratiche o impegni, non si toglie: allora la segni come uscita.` : ''}
        confirmLabel="Togli"
        origin={asking?.origin ?? null}
        onConfirm={() => void trash()}
        onCancel={() => setAsking(null)}
      />
      <ConfirmDialog
        open={claiming !== null}
        title="Sei questa persona?"
        focusCancel
        message={claiming ? `Il tuo accesso passa a «${claiming.member.name}». Il nome provvisorio «${self?.name ?? ''}» esce dall’elenco e le sue voci diventano di ${claiming.member.name}.` : ''}
        confirmLabel="Sì, sono io"
        origin={claiming?.origin ?? null}
        onConfirm={() => void claim()}
        onCancel={() => setClaiming(null)}
      />
    </section>
  );
}

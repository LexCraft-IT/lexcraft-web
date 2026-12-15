import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../../ui/Button';
import { Select } from '../../../ui/Select';
import { workService } from '../../../../services/workService';
import type { PartyRole, PartySide, SubjectRow, WorkParty, WorkProceeding } from '../../../../types/work';
import { FormButtons, MUTED, PANEL, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkRead, useWorkWrite } from '../WorkRegisterRead';
import { changedFields } from '../changedFields';
import { DEFAULT_SIDE, kindOfName } from '../workParties';
import { KIND_LABEL, PARTY_ROLE_LABEL, ROLE_ORDER, SIDE_LABEL } from '../rubrica/rubricaLabels';

const SIDES: PartySide[] = ['ours', 'theirs', 'neutral'];

/** What a proceeding is called where there is no code to say it: its type, court and docket number. */
function proceedingName(proceeding: WorkProceeding, index: number): string {
  const parts = [proceeding.type, proceeding.court, proceeding.docketNumber].filter((part): part is string => Boolean(part?.trim()));
  return parts.length > 0 ? parts.join(' · ') : `Procedimento ${index + 1}`;
}

/** «Procedimento (facoltativo)»: the practice's proceedings; none chosen is the whole practice. Drawn only when the practice has some. */
function ProceedingSelect({ practice, value, onChange }: { practice: string; value: string; onChange: (code: string) => void }) {
  const { data } = useWorkRead(() => workService.listProceedings({ practice }), `proceedings:${practice}`);
  if (!data || data.length === 0) return null;
  return (
    <Select label="Procedimento (facoltativo)" value={value} onChange={(e) => onChange(e.target.value)} className="md:min-h-11">
      <option value="">Tutta la pratica</option>
      {data.map((p, i) => <option key={p.code} value={p.code}>{proceedingName(p, i)}</option>)}
    </Select>
  );
}

/** Role, side and label: the fields a party can have, shared by «Aggiungi» and «Modifica». The side «come da ruolo» leaves the choice to the core. */
function RoleFields({ role, side, label, onRole, onSide, onLabel }: { role: PartyRole; side: PartySide | ''; label: string; onRole: (r: PartyRole) => void; onSide: (s: PartySide | '') => void; onLabel: (l: string) => void }) {
  return (
    <>
      <Select label="Ruolo" value={role} onChange={(e) => onRole(e.target.value as PartyRole)} className="md:min-h-11">
        {ROLE_ORDER.map((r) => <option key={r} value={r}>{PARTY_ROLE_LABEL[r]}</option>)}
      </Select>
      <Select label="Lato" value={side} onChange={(e) => onSide(e.target.value as PartySide | '')} className="md:min-h-11">
        <option value="">Come da ruolo</option>
        {SIDES.map((s) => <option key={s} value={s}>{SIDE_LABEL[s]}</option>)}
      </Select>
      <WorkInput label="Dicitura (facoltativa)" helperText="Per esempio «custode» o «delegato alla vendita»." value={label} onChange={(e) => onLabel(e.target.value)} maxLength={200} autoComplete="off" />
    </>
  );
}

/** «Aggiungi una parte»: finds the subject in the address book by name, or makes one, then gives it a role. */
export function PartyAdd({ practice, onClose }: { practice: string; onClose: () => void }) {
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<SubjectRow[] | null>(null);
  const [chosen, setChosen] = useState<{ id: string; name: string } | null>(null);
  const [role, setRole] = useState<PartyRole>('client');
  const [side, setSide] = useState<PartySide | ''>('');
  const [label, setLabel] = useState('');
  const [proceeding, setProceeding] = useState('');
  const [needSubject, setNeedSubject] = useState(false);
  const { busy, error, run } = useWorkWrite();
  const name = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const wanted = typed.trim();
    if (!wanted || chosen) return;
    let live = true;
    const timer = setTimeout(() => {
      workService.subjects({ q: wanted }).then((page) => live && setFound(page.items), () => live && setFound([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [typed, chosen]);

  // What was found for a name no longer typed, or once a subject is chosen, is not shown.
  const shown = typed.trim() && !chosen ? found : null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const written = typed.trim();
    if (!chosen && !written) {
      setNeedSubject(true);
      name.current?.focus();
      return;
    }
    setNeedSubject(false);
    const party = await run(async () => {
      const subjectId = chosen?.id ?? (await workService.createSubject({ kind: kindOfName(written), name: written })).id;
      return workService.createParty(practice, { subjectId, role, ...(proceeding ? { proceeding } : {}), ...(side ? { side } : {}), ...(label.trim() ? { label: label.trim() } : {}) });
    }, 'Non riesco ad aggiungere la parte. Riprova.');
    if (party) onClose();
  };

  return (
    <form onSubmit={submit} className={`${PANEL} grid gap-3`} noValidate aria-label="Aggiungi una parte">
      <h4 className="text-sm font-semibold">Aggiungi una parte</h4>
      {chosen ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Soggetto: <span className="font-medium">{chosen.name}</span></span>
          <Button size="lg" type="button" variant="quiet" onClick={() => setChosen(null)}>Cambia</Button>
        </div>
      ) : (
        <div className="grid gap-2">
          <WorkInput ref={name} label="Nome del soggetto" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" error={needSubject ? 'Scrivi il nome di chi aggiungi.' : undefined} />
          {shown && shown.length > 0 && (
            <ul aria-label="Soggetti già in rubrica" className="grid gap-1">
              {shown.slice(0, 6).map((row) => (
                <li key={row.id}>
                  <Button size="lg" type="button" variant="secondary" className="w-full justify-start text-left" onClick={() => setChosen({ id: row.id, name: row.name })}>
                    {row.name} <span className={`ml-2 text-xs font-normal ${MUTED}`}>{KIND_LABEL[row.kind]}{row.taxCode ? ` · ${row.taxCode}` : ''}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {shown && <p className={`text-xs ${MUTED}`}>{shown.length === 0 ? 'Nessuno con questo nome: verrà aggiunto alla rubrica come nuovo soggetto.' : 'Se non è nessuno di questi, salvando lo aggiungi alla rubrica come nuovo soggetto.'}</p>}
        </div>
      )}
      <RoleFields role={role} side={side} label={label} onRole={setRole} onSide={setSide} onLabel={setLabel} />
      <ProceedingSelect practice={practice} value={proceeding} onChange={setProceeding} />
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onClose} saveLabel="Aggiungi" />
    </form>
  );
}

/**
 * «Modifica» of a party: role, side and label. Its subject does not change: another subject is another party. The side
 * follows the role when it was the old role's own («Come da ruolo»): a judge made the counterparty is on the other side,
 * or the warning of conflict would never see it. It is written out, since the core keeps the side a change leaves out.
 */
export function PartyEdit({ party, onClose }: { party: WorkParty; onClose: () => void }) {
  // As the form opened on it: what is sent is what differs from this, with the version read last (`party`).
  const [opened] = useState(party);
  const [role, setRole] = useState<PartyRole>(party.role);
  const [side, setSide] = useState<PartySide | ''>(party.side === DEFAULT_SIDE[party.role] ? '' : party.side);
  const [label, setLabel] = useState(party.label ?? '');
  const [proceeding, setProceeding] = useState(party.proceeding ?? '');
  const { busy, error, run } = useWorkWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const done = await run(
      () => workService.updateParty(party.id, {
        ...changedFields(
          { role: opened.role, side: opened.side, label: opened.label, proceeding: opened.proceeding },
          { role, side: side || DEFAULT_SIDE[role], label: label.trim() || null, proceeding: proceeding || null },
        ),
        version: party.version,
      }),
      'Non riesco a salvare la parte. Riprova.',
    );
    if (done) onClose();
  };
  return (
    <form onSubmit={submit} className="grid gap-3 py-2" aria-label={`Modifica la parte ${party.subject.name}`}>
      <RoleFields role={role} side={side} label={label} onRole={setRole} onSide={setSide} onLabel={setLabel} />
      <ProceedingSelect practice={party.practice} value={proceeding} onChange={setProceeding} />
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onClose} />
    </form>
  );
}

import { useState, type FormEvent } from 'react';
import { workService } from '../../../services/workService';
import type { CreateProceedingInput } from '../../../types/work';
import { FormButtons, PANEL, WriteError, WorkInput } from './WorkRegisterParts';
import { useWorkWrite } from './WorkRegisterRead';
import { ListSuggestions } from './ListSuggestions';

/** «Nuovo procedimento»: the four things written first (type, court, R.G., the client's role); the rest is edited on the card. */
export function WorkProceedingNew({ practice, onClose }: { practice: string; onClose: () => void }) {
  const [type, setType] = useState('');
  const [court, setCourt] = useState('');
  const [docketNumber, setDocketNumber] = useState('');
  const [clientRole, setClientRole] = useState('');
  const { busy, error, run } = useWorkWrite();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const input: CreateProceedingInput = {
      practice,
      ...(type.trim() ? { type: type.trim() } : {}),
      ...(court.trim() ? { court: court.trim() } : {}),
      ...(docketNumber.trim() ? { docketNumber: docketNumber.trim() } : {}),
      ...(clientRole.trim() ? { clientRole: clientRole.trim() } : {}),
    };
    if (await run(() => workService.createProceeding(input), 'Non riesco a creare il procedimento. Riprova.')) onClose();
  };
  return (
    <form onSubmit={submit} className={`grid gap-3 ${PANEL}`} aria-label="Nuovo procedimento">
      <div className="grid gap-3 sm:grid-cols-2">
        <WorkInput label="Tipo" list={`${practice}-new-proceeding-types`} autoComplete="off" value={type} onChange={(e) => setType(e.target.value)} />
        <WorkInput label="Ufficio giudiziario" value={court} onChange={(e) => setCourt(e.target.value)} />
        <WorkInput label="R.G." value={docketNumber} onChange={(e) => setDocketNumber(e.target.value)} />
        <WorkInput label="Ruolo del cliente" list={`${practice}-new-proceeding-roles`} autoComplete="off" value={clientRole} onChange={(e) => setClientRole(e.target.value)} />
      </div>
      {/* The firm's lists, or the common types and roles while they are empty (memo of 12 December, point 10). */}
      <ListSuggestions id={`${practice}-new-proceeding-types`} list="proceeding_types" />
      <ListSuggestions id={`${practice}-new-proceeding-roles`} list="client_roles" />
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onClose} />
    </form>
  );
}

import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../../ui/Modal';
import { workService } from '../../../services/workService';
import type { CreatePracticeInput } from '../../../types/work';
import { plannerStore } from '../planner/plannerStore';
import { FormButtons, WriteError, WorkInput } from './WorkRegisterParts';
import { useWorkWrite } from './WorkRegisterRead';
import { WORK_PATH } from './workLabels';

/**
 * «Nuova pratica»: the three things a lawyer knows first. The code is the server's (the next one, P-004…): it is said
 * once the practice exists, and the card opens. A code may be written to take a given one; a dossier is made for the
 * practice, named as written or after its code.
 */
export function WorkRegisterNew({ onClose }: { onClose: () => void }) {
  const [client, setClient] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const { busy, error, run } = useWorkWrite();
  const navigate = useNavigate();
  const first = useRef<HTMLInputElement>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const input: CreatePracticeInput = {
      ...(client.trim() ? { client: client.trim() } : {}),
      ...(counterparty.trim() ? { counterparty: counterparty.trim() } : {}),
      ...(name.trim() ? { name: name.trim() } : {}),
      ...(code.trim() ? { code: code.trim() } : {}),
    };
    const practice = await run(() => workService.createPractice(input), 'Non riesco a creare la pratica. Riprova.');
    if (!practice) return;
    plannerStore.getState().notify(`Pratica ${practice.code} creata`);
    onClose();
    navigate(WORK_PATH.practiceInDossier(practice.dossierId));
  };
  return (
    <Modal isOpen onClose={onClose} title="Nuova pratica" size="md" initialFocusRef={first}>
      <form onSubmit={submit} className="grid gap-3">
        <WorkInput ref={first} label="Cliente" value={client} onChange={(e) => setClient(e.target.value)} />
        <WorkInput label="Controparte" value={counterparty} onChange={(e) => setCounterparty(e.target.value)} />
        <WorkInput label="Nome del fascicolo" helperText="Se vuoto, il fascicolo prende il codice della pratica." value={name} onChange={(e) => setName(e.target.value)} />
        <WorkInput label="Codice" helperText="Se vuoto, LexCraft assegna il prossimo (P-001, P-002…)." placeholder="Assegnato da LexCraft" value={code} onChange={(e) => setCode(e.target.value)} />
        <WriteError message={error} />
        <FormButtons busy={busy} saveLabel="Crea la pratica" onCancel={onClose} />
      </form>
    </Modal>
  );
}

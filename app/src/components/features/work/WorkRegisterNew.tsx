import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../../ui/Modal';
import { workService } from '../../../services/workService';
import type { CreatePracticeInput } from '../../../types/work';
import { plannerStore } from '../planner/plannerStore';
import { appStore } from '../../../store/useAppStore';
import { FormButtons, WriteError, WorkInput } from './WorkRegisterParts';
import { useWorkWrite } from './WorkRegisterRead';
import { WORK_PATH } from './workLabels';
import { addPartyByName } from './workParties';

/**
 * «Nuova pratica»: the three things a lawyer knows first. The code is the server's (the next one, P-004…): it is said
 * once the practice exists, and the card opens. A code may be written to take a given one; a dossier is made for the
 * practice, named as written or after its code. The client and the counterparty are subjects of the address book: each
 * is found by its name there, or made, and put in the practice as a party (its «Soggetti»).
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
      ...(name.trim() ? { name: name.trim() } : {}),
      ...(code.trim() ? { code: code.trim() } : {}),
    };
    // One write for the practice and its parties: the form stays busy until both are done, so a second click sends nothing.
    let partiesFailed = false;
    const practice = await run(async () => {
      const made = await workService.createPractice(input);
      // The practice exists: a party that fails to land is said, never undone.
      for (const [written, role] of [[client, 'client'], [counterparty, 'counterparty']] as const) {
        if (!written.trim()) continue;
        try {
          await addPartyByName(made.code, written, role);
        } catch (failure) {
          partiesFailed = true;
          console.warn('[work] a party could not be added', (failure as { status?: number } | null)?.status ?? 'no answer');
        }
      }
      return made;
    }, 'Non riesco a creare la pratica. Riprova.');
    if (!practice) return;
    // The practice made its dossier on the server: the page that opens reads the dossiers from the store, which does not
    // have it yet («Questa pratica non c'è» until a reload). A failed refresh still opens the page, as before.
    await appStore.getState().refreshDossiers().catch(() => undefined);
    plannerStore.getState().notify(
      partiesFailed ? `Pratica ${practice.code} creata, ma senza cliente o controparte: non sono riuscito a salvarli.` : `Pratica ${practice.code} creata`,
    );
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

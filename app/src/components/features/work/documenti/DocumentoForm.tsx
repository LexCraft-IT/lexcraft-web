import { useId, useState, type FormEvent } from 'react';
import { Select } from '../../../ui/Select';
import { cn } from '../../../../lib/utils';
import { workDocumentsService } from '../../../../services/workDocumentsService';
import type { WorkProceeding } from '../../../../types/work';
import type { WorkDocument } from '../../../../types/workDocuments';
import { changedFields } from '../changedFields';
import { FormButtons, PANEL, WorkInput, WriteError } from '../WorkRegisterParts';
import { useWorkWrite } from '../WorkRegisterRead';

/**
 * «Sposta o rinomina»: the document's name, folder, day and proceeding. It sends what differs from the document it opened
 * on, with the version read last (`document`), as the other forms of Work.
 */
export function DocumentoForm({ document, folders, proceedings, onClose }: { document: WorkDocument; folders: string[]; proceedings: WorkProceeding[]; onClose: () => void }) {
  const list = useId();
  const { busy, error, run } = useWorkWrite();
  const [opened] = useState({ name: document.name, folder: document.folder, date: document.date, proceeding: document.proceeding?.code ?? null });
  const [name, setName] = useState(opened.name);
  const [folder, setFolder] = useState(opened.folder);
  const [date, setDate] = useState(opened.date);
  const [proceeding, setProceeding] = useState(opened.proceeding ?? '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const changes = changedFields(opened, { name: name.trim(), folder: folder.trim(), date, proceeding: proceeding || null });
    if (Object.keys(changes).length === 0) return onClose();
    // A document linked to a hearing has that hearing's proceeding: another proceeding leaves the hearing (the helper text says so).
    const unlink = 'proceeding' in changes && document.event ? { event: null } : {};
    const saved = await run(() => workDocumentsService.update(document.id, { ...changes, ...unlink, version: document.version }), 'Non riesco a salvare il documento. Riprova.');
    if (saved) onClose();
  };

  return (
    <form onSubmit={submit} aria-label={`Sposta o rinomina ${document.name}`} className={cn('grid gap-3', PANEL)}>
      <WorkInput label="Nome" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <WorkInput label="Cartella" list={list} maxLength={200} value={folder} onChange={(e) => setFolder(e.target.value)} helperText="Per una sottocartella scrivi Atti/Memorie. Vuota: «Da smistare»." />
          <datalist id={list}>{folders.filter(Boolean).map((path) => <option key={path} value={path} />)}</datalist>
        </div>
        <WorkInput type="date" label="Data del documento" required value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {(proceedings.length > 0 || opened.proceeding) && (
        <Select
          size="lg"
          label="Procedimento"
          value={proceeding}
          onChange={(e) => setProceeding(e.target.value)}
          helperText={document.event ? `Il documento è legato all’evento ${document.event.code}: se cambi il procedimento, il legame si toglie.` : undefined}
        >
          <option value="">Nessuno</option>
          {opened.proceeding && !proceedings.some((p) => p.code === opened.proceeding) && <option value={opened.proceeding}>{opened.proceeding}</option>}
          {proceedings.map((p) => <option key={p.code} value={p.code}>{p.code}</option>)}
        </Select>
      )}
      <WriteError message={error} />
      <FormButtons busy={busy} onCancel={onClose} />
    </form>
  );
}

import { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { Modal } from '../../../ui/Modal';
import { Select } from '../../../ui/Select';
import { SegmentedTabs } from '../../../ui/SegmentedTabs';
import type { PartyRole, SubjectKind, SubjectQuery } from '../../../../types/work';
import { WorkInput } from '../WorkRegisterParts';
import { WorkHeading } from '../WorkHeading';
import { RubricaDuplicates } from './RubricaDuplicates';
import { RubricaList } from './RubricaList';
import { KIND_LABEL, PARTY_ROLE_LABEL, ROLE_ORDER } from './rubricaLabels';
import { SubjectDialog } from './SubjectDialog';
import { SubjectForm } from './SubjectForm';

type Tab = 'elenco' | 'doppioni' | 'cestino';
const TABS = [
  { id: 'elenco', label: 'Elenco' },
  { id: 'doppioni', label: 'Doppioni' },
  { id: 'cestino', label: 'Cestino' },
] as const;

/**
 * `/work/rubrica`: the address book of the subjects. The list (search, kind and role filters, pages), the card with its
 * roles and conflicts, the duplicates to merge, the trash. Every subject is client data: nothing here logs or toasts a name.
 */
export function WorkRubricaView() {
  const [tab, setTab] = useState<Tab>('elenco');
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<SubjectKind | ''>('');
  const [role, setRole] = useState<PartyRole | ''>('');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed.trim()), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const query: SubjectQuery = { ...(q ? { q } : {}), ...(kind ? { kind } : {}), ...(role ? { role } : {}), ...(tab === 'cestino' ? { trashed: true } : {}) };
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <WorkHeading title="Rubrica" same />
        <Button size="lg" icon={<Plus size={16} aria-hidden />} onClick={() => setAdding(true)}>Nuovo soggetto</Button>
      </div>
      <SegmentedTabs size="sm" tabs={TABS} value={tab} onChange={setTab} label="Parti della rubrica" className="w-full overflow-x-auto md:w-fit" tabClassName="whitespace-nowrap md:px-4" />
      {tab !== 'doppioni' && (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <WorkInput type="search" label="Cerca per nome" icon={<Search size={16} aria-hidden />} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          <Select label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as SubjectKind | '')} className="md:min-h-11">
            <option value="">Tutti</option>
            {(Object.keys(KIND_LABEL) as SubjectKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </Select>
          <Select label="Ruolo" value={role} onChange={(e) => setRole(e.target.value as PartyRole | '')} className="md:min-h-11">
            <option value="">Tutti</option>
            {ROLE_ORDER.map((r) => <option key={r} value={r}>{PARTY_ROLE_LABEL[r]}</option>)}
          </Select>
        </div>
      )}
      {tab === 'elenco' && <RubricaList query={query} onOpen={setOpen} empty={q || kind || role ? 'Nessun soggetto trovato.' : 'La rubrica è vuota: aggiungi il primo soggetto, o mettine uno in una pratica.'} />}
      {tab === 'cestino' && <RubricaList query={query} onOpen={setOpen} empty="Il cestino è vuoto." />}
      {tab === 'doppioni' && <RubricaDuplicates />}
      {open && <SubjectDialog id={open} onClose={() => setOpen(null)} />}
      {adding && (
        <Modal isOpen onClose={() => setAdding(false)} title="Nuovo soggetto" size="md">
          <SubjectForm onCancel={() => setAdding(false)} onDone={(card) => { setAdding(false); setOpen(card.id); }} />
        </Modal>
      )}
    </div>
  );
}

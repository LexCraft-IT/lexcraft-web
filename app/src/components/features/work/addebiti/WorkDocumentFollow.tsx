import { useMemo } from 'react';
import { workService } from '../../../../services/workService';
import type { MemberRef } from '../../../../types/work';
import { Select } from '../../../ui/Select';
import { WorkInput } from '../WorkRegisterParts';
import { useWorkRead } from '../WorkRegisterRead';
import { choosableMembers, memberLabel, useWorkMembers } from '../useWorkMembers';

/**
 * The three things a fee document and a quote both say about who follows them (T199, the firm's workbook): the proceeding
 * of the practice it is for, the day it is due by («Entro il») and the member who follows it. Each is a choice, never
 * a name typed: the proceeding among the practice's, the member among the firm's. `proceeding` is a code.
 */
export function WorkDocumentFollow({ practice, proceeding, onProceeding, dueOn, onDueOn, responsibleId, responsible, onResponsible }: {
  practice: string;
  proceeding: string;
  onProceeding: (code: string) => void;
  dueOn: string;
  onDueOn: (day: string) => void;
  responsibleId: string;
  /** The member the row names now, kept among the options even when he left the firm. */
  responsible: MemberRef | null;
  onResponsible: (memberId: string) => void;
}) {
  const proceedings = useWorkRead(() => workService.listProceedings({ practice }), `proceedings-of-${practice}`);
  const people = useWorkMembers();
  const offered = useMemo(() => {
    const live = choosableMembers(people.members, responsible?.id);
    return responsible && !live.some((member) => member.id === responsible.id) ? [responsible, ...live] : live;
  }, [people.members, responsible]);
  const rows = proceedings.data ?? [];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Select
        size="lg"
        label="Procedimento"
        value={proceeding}
        disabled={proceedings.failed && !proceedings.data}
        helperText={proceedings.failed && !proceedings.data ? 'Non riesco a leggere i procedimenti della pratica.' : undefined}
        onChange={(e) => onProceeding(e.target.value)}
      >
        <option value="">Nessuno</option>
        {/* The one the row names stays an option before the list is read. */}
        {proceeding !== '' && !rows.some((row) => row.code === proceeding) && <option value={proceeding}>{proceeding}</option>}
        {rows.map((row) => <option key={row.code} value={row.code}>{row.type ? `${row.code} · ${row.type}` : row.code}</option>)}
      </Select>
      <WorkInput type="date" label="Entro il" value={dueOn} onChange={(e) => onDueOn(e.target.value)} />
      <Select
        size="lg"
        label="Responsabile"
        value={responsibleId}
        disabled={people.failed}
        helperText={people.failed ? 'Non riesco a leggere le persone dello studio.' : undefined}
        onChange={(e) => onResponsible(e.target.value)}
      >
        <option value="">Nessuno</option>
        {offered.map((member) => <option key={member.id} value={member.id}>{memberLabel(member)}</option>)}
      </Select>
    </div>
  );
}

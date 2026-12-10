import { useId } from 'react';
import { Select } from '../../../ui/Select';
import { choosableMembers, memberLabel, useWorkMembers } from '../useWorkMembers';

/**
 * «Responsabile»: who answers for an impegno, chosen among the firm's members (`responsibleMemberId`, never a name as
 * text). «Nessuno in particolare» is null. Whoever left the firm is offered only while an impegno already names them.
 */
export function ImpegnoResponsible({ value, onChange, disabled }: { value: string | null; onChange: (memberId: string | null) => void; disabled?: boolean }) {
  const id = useId();
  const { members, failed } = useWorkMembers();
  const options = choosableMembers(members, value);
  return (
    <Select
      id={id}
      size="lg"
      label="Responsabile"
      value={value ?? ''}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value || null)}
      helperText={failed ? 'Non riesco a leggere le persone dello studio.' : undefined}
    >
      <option value="">Nessuno in particolare</option>
      {options.map((member) => <option key={member.id} value={member.id}>{memberLabel(member)}</option>)}
    </Select>
  );
}

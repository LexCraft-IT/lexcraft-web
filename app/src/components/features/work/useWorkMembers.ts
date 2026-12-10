import { useMemo } from 'react';
import { workService } from '../../../services/workService';
import { memberName, type MemberRef, type WorkMember } from '../../../types/work';
import { useWorkRead } from './WorkRegisterRead';

/**
 * The firm's members (`GET /members`), for every place that names who answers for something: a practice, an event, an
 * impegno, a filter. Read per view, again after every write, like the rest of Work. `choosable` leaves out who left the
 * firm (the server refuses to give them anything new), but keeps the one a row already names, so a form shows it.
 */
export function useWorkMembers() {
  const read = useWorkRead(() => workService.members(), 'work-members');
  const members = useMemo(() => read.data ?? [], [read.data]);
  const self = useMemo(() => members.find((member) => member.isSelf) ?? null, [members]);
  return { members, self, failed: read.failed, loading: read.loading, retry: read.retry };
}

/** The members a form offers: those in the firm, and the one already chosen even if he left. */
export function choosableMembers(members: WorkMember[], current: string | null | undefined): WorkMember[] {
  return members.filter((member) => member.state !== 'left' || member.id === current);
}

/** A member's name for a row; «(non più nello studio)» for one who left. */
export function memberLabel(member: Pick<MemberRef, 'name' | 'shortName' | 'state'> | null | undefined): string | null {
  const name = memberName(member);
  if (!name) return null;
  return member?.state === 'left' ? `${name} (non più nello studio)` : name;
}

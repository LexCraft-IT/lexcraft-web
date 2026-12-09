import type { WorkGroup } from '../../../../types/work';
import type { FakeWorkRoutes } from './fakeWorkApi';
import { members, memberAnna, memberCarlo, memberLuca, organisation } from './index';

/** The firm: its name, its members (Anna Rossi holds the session's account) and one group. Invented content. */
export const studioGroup: WorkGroup = {
  id: '8d1e2f3a-0000-4000-8000-000000000001', name: 'Contenzioso', members: [memberAnna.id, memberCarlo.id], version: 1,
};
export const studioGroups: WorkGroup[] = [studioGroup];

export const studioRoutes: FakeWorkRoutes = {
  'GET /work/org': { data: organisation },
  'PATCH /work/org': { data: { ...organisation, version: organisation.version + 1 } },
  'GET /work/members': { data: { members } },
  'POST /work/members': { status: 201, data: memberCarlo },
  'GET /work/groups': { data: { groups: studioGroups } },
};

const id = (member: { id: string }) => encodeURIComponent(member.id);

/** A firm whose self member was made up by the members step: «Quale di questi sei tu?». */
export const organisationUnclaimed = { ...organisation, selfUnclaimed: true };

/** The refusals of the members and the groups, as the core sends them (`detail` in Italian, `error` the stable name). */
export const studioRefusals = {
  selfMember: { status: 409, data: { detail: 'Questo membro usa già LexCraft con un proprio accesso.', error: 'self_member' } },
  memberInUse: { status: 409, data: { detail: 'Pratiche, eventi o la cronologia nominano questo membro: non si elimina. Se ha lasciato lo studio, indicarlo come uscito.', error: 'member_in_use' } },
  groupInUse: { status: 409, data: { detail: 'Alcune pratiche sono visibili a questo gruppo: cambiarne la visibilità prima di eliminarlo.', error: 'group_in_use' } },
  stale: { status: 409, data: { detail: 'La scheda è stata modificata altrove.', error: 'version_conflict' } },
  membersPending: { status: 409, data: { detail: 'I membri dello studio non sono ancora stati indicati.', error: 'members_pending' } },
};

/** Routes for the screens' writes (a success each); a test overrides one with a refusal from `studioRefusals`. */
export const studioWriteRoutes: FakeWorkRoutes = {
  ...studioRoutes,
  'POST /work/members': { status: 201, data: { ...memberCarlo, id: '0b6c4f1e-0000-4000-8000-0000000000aa', name: 'Nuova Persona' } },
  [`PATCH /work/members/${id(memberLuca)}`]: { data: { ...memberLuca, version: 2 } },
  [`DELETE /work/members/${id(memberLuca)}`]: { status: 204, data: {} },
  [`POST /work/members/${id(memberCarlo)}/claim`]: { data: { ...memberCarlo, isSelf: true, version: 2 } },
  'PUT /work/groups': { data: { groups: studioGroups } },
};

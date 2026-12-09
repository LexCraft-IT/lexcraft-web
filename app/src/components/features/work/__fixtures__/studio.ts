import type { WorkGroup } from '../../../../types/work';
import type { FakeWorkRoutes } from './fakeWorkApi';
import { members, memberAnna, memberCarlo, organisation } from './index';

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

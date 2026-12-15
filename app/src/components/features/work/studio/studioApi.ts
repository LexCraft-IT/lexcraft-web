import { apiClient } from '../../../../services/api';
import { WorkConflictError } from '../../../../services/workService';
import type { WorkErrorName, WorkGroup } from '../../../../types/work';

export interface GroupWrite { id?: string; name: string; members: string[]; version?: number }

/**
 * `PUT /work/groups`: the whole set (a group without an id is new, one left out goes to the trash). The shared client
 * has no method for it yet; this is the same call, with the same 409 reading as `workService`. To move there.
 */
export async function putGroups(groups: GroupWrite[]): Promise<WorkGroup[]> {
  try {
    return (await apiClient.put<{ groups: WorkGroup[] }>('/work/groups', { groups })).data.groups;
  } catch (error) {
    const failure = error as { status?: number; message?: unknown; data?: { error?: unknown } } | null;
    if (failure?.status === 409) {
      const code = typeof failure.data?.error === 'string' ? (failure.data.error as WorkErrorName) : null;
      throw new WorkConflictError(typeof failure.message === 'string' ? failure.message : 'La scheda è stata modificata altrove.', code === 'version_conflict', code);
    }
    throw error;
  }
}

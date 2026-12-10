import { apiClient } from './api';
import type { ForumProfileInput, OwnForumProfile, PublicForumProfile, ValidatedContribution } from '../types/forumProfile';

const profile = (id: string) => `/forum/profiles/${encodeURIComponent(id)}`;

/** The Forum's profile (`/api/forum/profile`, `/api/forum/profiles/:id`). */
export const forumProfileService = {
  async own(): Promise<OwnForumProfile> {
    return (await apiClient.get('/forum/profile')).data;
  },
  async save(input: ForumProfileInput): Promise<OwnForumProfile> {
    return (await apiClient.put('/forum/profile', input)).data;
  },
  async read(id: string): Promise<PublicForumProfile> {
    return (await apiClient.get(profile(id))).data;
  },
  async validated(id: string, page = 1): Promise<{ data: ValidatedContribution[]; pagination: { page: number; pages: number; total: number } }> {
    return (await apiClient.get(`${profile(id)}/validated`, { params: { page } })).data;
  },
  /** «Non è chi dice di essere»: to the owners alone. */
  async report(id: string, details?: string): Promise<void> {
    await apiClient.post(`${profile(id)}/report`, { details });
  },
};

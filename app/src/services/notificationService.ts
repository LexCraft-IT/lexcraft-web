import { apiClient } from './api';

export interface ForumUnreadCount {
  pendingSuggestions: number;
  newLikes: number;
  normaChanges: number;
  /** The user's unread notifications of the Community (a reply, an acceptance, a hiding…). */
  community?: number;
  /** The reported contributions waiting for a decision: sent to the Community's moderators alone, never in `total`. */
  pendingReports?: number;
  total: number;
}

export interface NormaChangeNotification {
  id: string;
  normaKey: string;
  message: string;
  snapshot: Record<string, unknown>;
  readAt?: string | null;
  createdAt: string;
}

/** What happened to the user's own contribution in the Community; never who did it. */
export interface CommunityNotification {
  id: string;
  kind: 'reply' | 'comment' | 'accepted' | 'hidden' | 'validated' | 'appeal';
  createdAt: string;
  readAt: string | null;
  threadId: string;
  commentId: string | null;
  thread: { title: string; normaKey: string; articleId: string; articleLabel: string | null; decisionLabel: string | null };
  /** A hiding's category. */
  category: string | null;
  /** How an appeal was decided and why; from a server that says it. */
  appeal?: { status: 'upheld' | 'rejected'; reason: string | null } | null;
}

export interface CommunityNotificationsResponse {
  data: CommunityNotification[];
  unread: number;
  pagination: { page: number; limit: number; total: number; pages: number };
}

export const notificationService = {
  async getCommunityNotifications(params: { unread?: boolean; page?: number } = {}): Promise<CommunityNotificationsResponse> {
    const response = await apiClient.get('/forum/notifications', { params });
    return response.data;
  },
  async markCommunityRead(which: { ids: string[] } | { all: true }): Promise<void> {
    await apiClient.post('/forum/notifications/read', which);
  },

  async getForumUnread(): Promise<ForumUnreadCount> {
    const response = await apiClient.get('/notifications/forum-unread-count');
    return response.data;
  },

  async markRead(): Promise<void> {
    await apiClient.post('/notifications/mark-read');
  },

  async checkNorma(normaKey: string, normaData: unknown): Promise<{ watched: boolean; changed: boolean }> {
    const response = await apiClient.post('/notifications/normas/check', { normaKey, normaData });
    return response.data;
  },

  async getNormaChanges(): Promise<NormaChangeNotification[]> {
    const response = await apiClient.get('/notifications/normas');
    return response.data;
  },
  async getUnreadNormaChangeCount(): Promise<number> {
    const response = await apiClient.get('/notifications/normas/unread-count');
    return response.data.count;
  },

  async markNormaChangesRead(): Promise<void> {
    await apiClient.post('/notifications/normas/mark-read');
  },
};

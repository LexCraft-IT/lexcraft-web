import { apiClient } from './api';
import type { AppealQueueResponse, AppealStatus, CardReportsResponse, ContributionKind, ProfileReportsResponse, ProfileReportStatus, ReportQueueResponse, ReportQueueStatus, ReportReason } from '../types/moderation';

const item = (kind: ContributionKind, itemId: string) => `${kind}/${encodeURIComponent(itemId)}`;

/** The Community's moderation (`/api/moderation/*`): the server answers its moderators alone, everyone else a 403. */
export const forumModerationService = {
  async reports(params: { status: ReportQueueStatus; page?: number }): Promise<ReportQueueResponse> {
    const response = await apiClient.get('/moderation/reports', { params });
    return response.data;
  },
  /** One decision closes every open report on the contribution: hidden under a category, or left as it is. */
  async resolve(
    kind: ContributionKind,
    itemId: string,
    decision: { action: 'hide'; category: ReportReason; reason: string } | { action: 'dismiss'; reason: string },
  ): Promise<void> {
    await apiClient.post(`/moderation/reports/${item(kind, itemId)}/resolve`, decision);
  },
  /** Shows a hidden contribution again. */
  async show(kind: ContributionKind, itemId: string, reason: string): Promise<void> {
    const path = kind === 'thread' ? 'threads' : 'comments';
    await apiClient.patch(`/moderation/${path}/${encodeURIComponent(itemId)}`, { hidden: false, reason });
  },
  /** An administrator erases the text of a contribution whose author's account is gone, on that person's request. */
  async empty(kind: ContributionKind, itemId: string, reason: string): Promise<void> {
    await apiClient.post(`/moderation/${item(kind, itemId)}/empty`, { reason });
  },
  /** The author appeals to the owners against the hiding of their own contribution. */
  async appeal(kind: ContributionKind, itemId: string, text: string): Promise<void> {
    await apiClient.post('/forum/appeals', { kind, itemId, text });
  },
  /** The owners' queue of appeals: an administrator's alone, a moderator gets a 403. */
  async appeals(params: { status: AppealStatus; page?: number }): Promise<AppealQueueResponse> {
    const response = await apiClient.get('/moderation/appeals', { params });
    return response.data;
  },
  async decideAppeal(id: string, decision: { action: 'uphold' | 'reject'; reason: string }): Promise<void> {
    await apiClient.post(`/moderation/appeals/${encodeURIComponent(id)}/decide`, decision);
  },
  /** The owners' queue of reports «non è chi dice di essere»: an administrator's alone. */
  async profileReports(params: { status: ProfileReportStatus; page?: number }): Promise<ProfileReportsResponse> {
    const response = await apiClient.get('/moderation/profile-reports', { params });
    return response.data;
  },
  /** `confirm` withdraws the name, with the reason the person reads; `dismiss` leaves it. */
  async resolveProfileReports(profileId: string, decision: { action: 'confirm' | 'dismiss'; reason: string }): Promise<void> {
    await apiClient.post(`/moderation/profile-reports/${encodeURIComponent(profileId)}/resolve`, decision);
  },
  async restoreProfileName(profileId: string, reason: string): Promise<void> {
    await apiClient.post(`/moderation/profile-reports/${encodeURIComponent(profileId)}/restore`, { reason });
  },
  /** The Learn cards reported, one group per card: a subject's moderators read their subjects' alone. */
  async cardReports(params: { status: ReportQueueStatus; page?: number }): Promise<CardReportsResponse> {
    const response = await apiClient.get('/moderation/card-reports', { params });
    return response.data;
  },
  /** One decision closes every open report on the card: hidden under a category, or left as it is. */
  async resolveCardReports(
    cardId: string,
    decision: { action: 'hide'; category: ReportReason; reason: string } | { action: 'dismiss'; reason: string },
  ): Promise<void> {
    await apiClient.post(`/moderation/card-reports/${encodeURIComponent(cardId)}/resolve`, decision);
  },
  /** Shows a hidden card again. */
  async showCard(cardId: string, reason: string): Promise<void> {
    await apiClient.patch(`/moderation/cards/${encodeURIComponent(cardId)}`, { hidden: false, reason });
  },
};

import { publishFailure } from '../services/communityPublish';

// `licence_declined`: the person did not accept the Community's licence (T209, `services/communityLicence.ts`).
const PROFILE_REFUSALS = new Set(['real_name_required', 'profile_required', 'name_withdrawn', 'licence_declined']);

/**
 * A write the Forum refuses for want of a profile, or not sent because its licence was declined: the words that say
 * what to do; else `fallback`.
 */
export function forumWriteFailure(error: unknown, fallback: string): string {
  // In the desktop app (G-850): not sent, and why (no network, no permission).
  const notSent = publishFailure(error);
  if (notSent) return notSent;
  const refusal = error as { message?: string; data?: { error?: string } } | null;
  return refusal?.message && PROFILE_REFUSALS.has(refusal.data?.error ?? '') ? refusal.message : fallback;
}

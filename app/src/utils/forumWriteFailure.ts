const PROFILE_REFUSALS = new Set(['real_name_required', 'profile_required', 'name_withdrawn']);

/** A write the Forum refuses for want of a profile: the server's own words, which say what to do; else `fallback`. */
export function forumWriteFailure(error: unknown, fallback: string): string {
  const refusal = error as { message?: string; data?: { error?: string } } | null;
  return refusal?.message && PROFILE_REFUSALS.has(refusal.data?.error ?? '') ? refusal.message : fallback;
}

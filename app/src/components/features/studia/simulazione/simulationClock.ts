/** Seven hours from the dictation of the theme (D.M. 3 settembre 2026, art. 2, comma 4). */
export const EXAM_SECONDS = 7 * 60 * 60;

/** The draft's own aid: `?secondi=` shortens the time, so the hand-in at the end of the time can be seen. */
export function durationFrom(search: string): number {
  const asked = Number(new URLSearchParams(search).get('secondi'));
  return Number.isInteger(asked) && asked >= 10 && asked <= EXAM_SECONDS ? asked : EXAM_SECONDS;
}

/** The whole seconds left, never under zero. */
export function remainingSeconds(startedAt: number, durationSeconds: number, now: number): number {
  return Math.max(0, Math.ceil((startedAt + durationSeconds * 1000 - now) / 1000));
}

const two = (n: number) => String(n).padStart(2, '0');

/** «6:59:07»: what the clock shows. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}

/** «2 ore e 5 minuti»: the same time in words, for a screen reader and for the summary. */
export function clockWords(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return s === 1 ? '1 secondo' : `${s} secondi`;
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const h = hours === 0 ? '' : hours === 1 ? '1 ora' : `${hours} ore`;
  const m = minutes === 0 ? '' : minutes === 1 ? '1 minuto' : `${minutes} minuti`;
  return h && m ? `${h} e ${m}` : h || m;
}

/** The moments the clock is said aloud at, in seconds left: an hour, a quarter, five minutes, one. */
export const SAID_AT = [3600, 900, 300, 60] as const;

/** The threshold just passed between two readings of the clock, if any. */
export function thresholdPassed(before: number, after: number): number | null {
  return SAID_AT.find((mark) => before > mark && after <= mark) ?? null;
}

/** The words of an essay: runs of characters between spaces. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

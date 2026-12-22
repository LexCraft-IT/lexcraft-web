/**
 * Publishing in the community from the desktop app's reader (G-850, core spec 2026-12-22-app-community-writes-design).
 * On the web nothing here acts: whoever is signed in may write. In the app a write needs an account connected and the
 * permission given once on the web's page; before the first one the page asks the local server whether it may, and
 * `CommunityPublishHost` (mounted in the layout) says what is missing and leads there. The answer names no text: nothing
 * tells LexCraft what is being read.
 */
import { apiClient } from './api';

/** Why the account may not write one of the two, in the server's words. */
export interface WriterRefusal { detail: string; error: string }
/** Who the app would publish as: the online account, not the computer's profile. */
export interface PublishWriter { name: string | null; glossa: WriterRefusal | null; reply: WriterRefusal | null }

export type PublishMissing = 'online_sign_in' | 'community_write_required' | 'glosse_off' | 'network_needed';
/** `permission`: whether it is there, whatever else is missing (the glosse turned off): it can then be taken away. */
export type PublishState = (({ state: 'ready' } & PublishWriter) | { state: PublishMissing }) & { permission: boolean };

/** The approved words for what is missing (spec §3.2, G-851). */
export const MISSING_WORDS: Record<PublishMissing, string> = {
  online_sign_in: 'Per pubblicare nella comunità collega il tuo account LexCraft. Le tue pratiche restano su questo computer.',
  community_write_required: 'Per pubblicare da questo computer serve il tuo permesso. Si dà una volta sola, nella pagina che si apre nel browser.',
  glosse_off: 'Hai scelto di non leggere le glosse della comunità: per pubblicare devi prima riattivarle in Fonti e dati.',
  network_needed: 'LexCraft online non risponde: controlla la rete e riprova.',
};

const isMissing = (code: unknown): code is PublishMissing => typeof code === 'string' && Object.prototype.hasOwnProperty.call(MISSING_WORDS, code);

export async function getPublishState(): Promise<PublishState> {
  try {
    const { data } = await apiClient.get<Partial<PublishWriter> & { state?: unknown; permission?: unknown }>('/local/community');
    if (data?.state === 'ready') return { state: 'ready', permission: true, name: data.name ?? null, glossa: data.glossa ?? null, reply: data.reply ?? null };
    return { state: isMissing(data?.state) ? data.state : 'network_needed', permission: data?.permission === true };
  } catch {
    return { state: 'network_needed', permission: false };
  }
}

/** Asks the app to open the page where the permission is given. It gives none by itself. */
export async function openPublishConsent(): Promise<void> {
  await apiClient.post('/local/community/allow');
}

/** «Togli il permesso»: it holds at once on this computer; `confirmed` when LexCraft online knows too. */
export async function withdrawPublish(): Promise<{ confirmed: boolean }> {
  // Forgotten first: whatever the answer, the page no longer counts on it.
  writer = null;
  const { data } = await apiClient.post<{ confirmed?: boolean }>('/local/community/withdraw');
  return { confirmed: data?.confirmed === true };
}

const codeOf = (error: unknown): unknown => (error as { data?: { code?: unknown } | null } | null)?.data?.code;

/** The write left this computer and what became of it is not known: the page reads the list again, and never resends. */
export const isOutcomeUnknown = (error: unknown): boolean => codeOf(error) === 'outcome_unknown';

/** A write the app did not send, for want of something: its words, else null. What was known of the permission goes. */
export function publishFailure(error: unknown): string | null {
  const code = codeOf(error);
  if (!isMissing(code)) return null;
  if (code !== 'network_needed') writer = null;
  return (error as { message?: string }).message ?? MISSING_WORDS[code];
}

type Asker = (missing: PublishMissing, start: boolean) => Promise<PublishWriter | null>;
let asker: Asker | null = null;
/** What this page load learned: a vote or a reply after the first does not ask again. */
let writer: PublishWriter | null = null;

/** The host registers how it asks; null when it unmounts. */
export function registerPublishAsker(next: Asker | null) {
  asker = next;
}

/**
 * Who the app publishes as, once it may; null when it may not and the lawyer left it there. `fresh`: ask the account
 * again (a composer opening, whose name is on screen). `start`: go to the consent page at once («Attiva»).
 */
export async function ensurePublishing({ fresh = false, start = false }: { fresh?: boolean; start?: boolean } = {}): Promise<PublishWriter | null> {
  if (writer && !fresh) return writer;
  const state = await getPublishState();
  const got = state.state === 'ready' ? state : asker ? await asker(state.state, start) : null;
  writer = got ? { name: got.name, glossa: got.glossa, reply: got.reply } : null;
  return writer;
}

/** Tests only. */
export function _resetPublishingForTests() {
  writer = null;
}

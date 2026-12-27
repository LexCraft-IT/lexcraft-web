import { apiClient } from './api';

/** A piece of a text, with the words found in it as `[start, end)` of `text`. */
export interface NoteSnippet {
  text: string;
  ranges: Array<[number, number]>;
  cutStart: boolean;
  cutEnd: boolean;
}

/** One of the reader's own notes or highlights, as `POST /annotations/search` gives it. */
export interface OwnNote {
  kind: 'note' | 'highlight';
  id: string;
  /** The stored key: `<act's or decision's key>::art::<article>`. */
  normaKey: string;
  createdAt: string;
  color: string | null;
  text: NoteSnippet;
  /** The words a note is written on; null for a note on the whole text, and for a highlight. */
  passage: NoteSnippet | null;
}

export interface OwnNotesPage { items: OwnNote[]; next: string | null }

/** The longest words the server takes. */
export const NOTE_WORDS_MAX = 200;
/** The server stops after a bounded reading: a page with nothing yet is gone past this many times, then it is the reader's to go on. */
const EMPTY_PAGES = 4;

/**
 * The reader's own notes and highlights, newest first; with `words`, those that hold them all. In a request's body,
 * never in an address: the words may name a client. LexCraft's server alone is asked (in the app, the one on this
 * computer), never a public source.
 */
export async function searchOwnNotes({ words = '', limit, cursor, signal }: { words?: string; limit?: number; cursor?: string; signal?: AbortSignal }): Promise<OwnNotesPage> {
  let next = cursor ?? null;
  for (let asked = 0; ; asked += 1) {
    const { data } = await apiClient.post<OwnNotesPage>('/annotations/search', { words, ...(limit ? { limit } : {}), ...(next ? { cursor: next } : {}) }, { signal });
    if (data.items.length > 0 || !data.next || asked === EMPTY_PAGES) return data;
    next = data.next;
  }
}

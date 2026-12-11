import { closeNotification, notify } from '../components/ui/notifications/notifications';
import { appStore } from '../store/useAppStore';
import { listedParts, partOf } from './articleParts';

/**
 * Said while Normattiva makes the page of an article it splits into parts (16-19 s for art. 1 l. 296/2006, 11 December
 * 2026): after three seconds, until the text is there. Only for an article known to be in parts; one asked for the first
 * time without a comma is not, and waits as any other.
 */
export const LONG_ARTICLE_WORDS = 'Normattiva sta preparando un articolo molto lungo: può servire qualche secondo';
export const LONG_ARTICLE_AFTER_MS = 3000;

/** The reads that have waited that long: one notice for all of them. */
let waiting = 0;
let notice: number | null = null;

/** A read starts; the function returned is called when it ends, however it ends. Nothing for an article not in parts. */
export function startLongArticleWait(inParts: boolean): () => void {
  if (!inParts) return () => {};
  let said = false;
  const timer = setTimeout(() => {
    said = true;
    waiting += 1;
    if (waiting === 1) notice = notify({ type: 'info', message: LONG_ARTICLE_WORDS, duration: 0 });
  }, LONG_ARTICLE_AFTER_MS);
  return () => {
    clearTimeout(timer);
    if (!said) return;
    said = false;
    waiting -= 1;
    if (waiting > 0 || notice === null) return;
    closeNotification(notice, 'external');
    notice = null;
  };
}

interface AskedArticle {
  tipo_atto: string;
  numero_atto?: string;
  numero_articolo: string;
  parte?: string;
  comma?: string;
}

/**
 * Whether the article asked for is in parts: a part by its name, a comma past the hundredth (Normattiva splits by a hundred),
 * or an article one part of which is on a table already.
 */
export function isArticleInParts(asked: AskedArticle): boolean {
  if (partOf(asked.parte) || parseInt(asked.comma ?? '', 10) > 100) return true;
  return appStore.getState().practices.some((p) => p.acts.some((act) => act.articles.some(({ norma_data: n, parti }) =>
    n.numero_articolo === asked.numero_articolo
    && n.tipo_atto.toLowerCase() === asked.tipo_atto.toLowerCase()
    && (n.numero_atto ?? '') === (asked.numero_atto ?? '')
    && (partOf(n.parte) !== undefined || listedParts(parti).length > 1))));
}

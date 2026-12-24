import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AnnexSwitchDialog } from '../../ui/AnnexSwitchDialog';
import { PDFViewer } from '../../ui/PDFViewer';
import type { SearchParams, ArticleData, Norma } from '../../../types';
import { X, Info } from 'lucide-react';
import { addToHistory } from '../../../services/historyService';
import { isAuthenticated } from '../../../services/authService';
import { useSearchParams } from 'react-router-dom';
import { appStore, useAppStore } from '../../../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { cn } from '../../../lib/utils';
import { useAutoSwitch } from '../../../hooks/useAutoSwitch';
import { Z_INDEX } from '../../../constants/zIndex';
import { problemFromAnswer, problemFromError, problemFromResponse, SourceProblemError, type SourceProblem } from '../../../utils/sourceProblem';
import { ProblemNotice } from '../../../features/problems/ProblemNotice';
import { isArticleInParts, startLongArticleWait } from '../../../utils/longArticleWait';
import { buildNormaKey, uniqueArticleIdFromNorma } from '../../../utils/normaKeys';
import { ReadingBackControl } from './ReadingBackControl';
import { matchesSearchFilters } from '../../../utils/searchFilters';
import { searchRequestBody } from '../../../utils/searchRequest';
import { isTypedSearch } from '../../../hooks/useSearchActions';
import { Scrivania } from './Scrivania';
import { IconButton } from '../../ui/IconButton';
import { Button } from '../../ui/Button';
import { focusSearchFieldOrPalette } from '../../../utils/searchFieldControl';
import { labelFromParams } from '../../../utils/sources';
import { deriveVersionInfo } from '../../../utils/versionDisplay';
import { articleDeepLinkValue, parseSearchDeepLink, SEARCH_PARAM } from '../../../utils/deepLinks';
import { forgetReadingAddress, readingAddressShown } from '../../../hooks/useReadingAddress';
import { legalFetch } from '../../../services/legalFetch';
import { setSearchLoading } from '../../../utils/searchLoading';
import { isOnlineSignInResponse } from '../../../services/localOnline';
import { ConnectOnlinePanel } from '../../../features/onlineAccess/ConnectOnlinePanel';
import { WORKSPACE_AREA_ID } from '../../../utils/workspaceOrigin';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { besideRefFor, corpusPractices, practiceArticleKey } from '../../../utils/practice';
import { actKeyOf } from '../dossier/dossierLayout';
import { PracticeNotice, type PracticeStreaming } from '../practice/PracticeParts';
import { ReadingRow } from '../practice/ReadingRow';
import { PracticePhoneView } from '../practice/PracticePhoneView';
import { ReadingHostContext, type ReadingHost } from '../practice/readingHost';
import { askerPracticeOf, crossReferenceParams, fetchActPdfUrl, openFromAsker, revealHeldCitation } from '../practice/hostGestures';
import { dur, ease } from '../../../lib/motion';
import { closeNotification, notify } from '../../ui/notifications/notifications';

/** A row a search added to a practice (it was not there before): the annex auto-switch removes
 *  the stray rows of the first search, and only those (spec §5.2). */
interface CreatedRow { practiceId: string; actId: string; articleKey: string }
/** Where the bar of practices floated, `bottom-6`: 24 px (LC60: the bar is gone; the way back keeps its place). */
const BAR_OFFSET = 24;
/** Where the way back floats on a phone: above the feedback button (`bottom-6`, 48 px), which sits
 *  under it. (It also cleared the services pill, now in the user menu, S1.) */
const PHONE_BACK_OFFSET = 80;

/** The rows one search created, named by the search's own params (the object `handleSearch` got). */
interface CreatedRows { search: SearchParams | null; rows: CreatedRow[] }

// Estimate the number of articles a search will return based on the `article`
// field. Used both for the streaming progress bar and the loading skeleton.
const calculateExpectedArticles = (article: string): number => {
  if (!article) return 0;

  // Handle ranges (e.g., "1-10")
  const rangeMatch = article.match(/^(\d+)-(\d+)$/);
  if (rangeMatch) {
    const start = parseInt(rangeMatch[1]);
    const end = parseInt(rangeMatch[2]);
    return Math.abs(end - start) + 1;
  }

  // Handle comma-separated (e.g., "1,2,3")
  if (article.includes(',')) {
    return article.split(',').filter(a => a.trim()).length;
  }

  // Single article
  return 1;
};

/**
 * The article a reading address names, shown again when the active practice holds it (F5: «indietro» to an article read
 * before): its row revealed, its act's tab chosen. False when the practice does not hold it.
 */
function revealHeldArticle(value: string): boolean {
  const { practices, activePracticeId, revealPracticeRow } = appStore.getState();
  const practice = practices.find((p) => p.id === activePracticeId);
  for (const act of practice?.acts ?? []) {
    const article = act.articles.find((a) => articleDeepLinkValue(a.norma_data) === value);
    if (article) return revealPracticeRow(practice!.id, act.id, practiceArticleKey(article));
  }
  return false;
}

/** The words a search asked, as a citation («art. 20433 c.c.»), or '' when they do not make one. */
function labelOrEmpty(params: SearchParams): string {
  try {
    return labelFromParams(params);
  } catch {
    return '';
  }
}

export function SearchPanel() {
  const [isLoading, setIsLoading] = useState(false);
  // What went wrong with the last search, in `sourceProblem`'s words, and the search to run again from its «Riprova».
  const [problem, setProblem] = useState<{ problem: SourceProblem; params?: SearchParams } | null>(null);
  const [partialErrors, setPartialErrors] = useState<string[]>([]);
  // The desktop app is not signed in to LexCraft online (G-659): the search that failed for it, to run again once it is.
  // `attempt` is the panel's key: a search refused again gets a fresh panel, even if both renders were batched.
  const [signInNeeded, setSignInNeeded] = useState<{ params: SearchParams; attempt: number } | null>(null);
  const signInAttempts = useRef(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const [loadingProgress, setLoadingProgress] = useState<{ loaded: number; total?: number } | null>(null);
  const {
    searchTrigger, triggerSearch, clearSearchTrigger,
    searchQueue, drainNextSearch,
    pendingDecision, drainPendingDecision,
  } = useAppStore(useShallow(s => ({
    searchTrigger: s.searchTrigger,
    triggerSearch: s.triggerSearch,
    clearSearchTrigger: s.clearSearchTrigger,
    searchQueue: s.searchQueue,
    drainNextSearch: s.drainNextSearch,
    pendingDecision: s.pendingDecision,
    drainPendingDecision: s.drainPendingDecision,
  })));
  const [resultsBuffer, setResultsBuffer] = useState<Record<string, { norma: Norma, articles: ArticleData[], versionDate?: string }>>({});
  const [customTabLabel, setCustomTabLabel] = useState<string | null>(null);
  // Remember the expected article count for the current search so the loading
  // skeleton can render a meaningful number of placeholder cards (M-4).
  const [expectedSkeletonCount, setExpectedSkeletonCount] = useState<number>(1);

  // One layout per breakpoint (T4, gotcha 26); the practice the current search lands in (its first
  // result decides, the rest follow it); the rows it created.
  const isDesktop = useIsDesktop();
  const practiceCount = useAppStore((s) => corpusPractices(s.practices).length);
  const closePhoneReader = useAppStore((s) => s.closePhoneReader);
  const streamingPracticeRef = useRef<string | null>(null);
  const [streamingPracticeId, setStreamingPracticeId] = useState<string | null>(null);
  const createdRowsRef = useRef<CreatedRows>({ search: null, rows: [] });
  // A search started from a light window (a norm cited in its text): the window that asked and its
  // practice. The search lands there, and its first article opens beside the window, once.
  const askerRef = useRef<{ practiceId: string; windowId: string; opened: boolean } | null>(null);
  // The annex auto-switch (§5.2): the first search's stray rows, taken off once the annex search has
  // landed an article (`pendingStrayRef` until that search starts, then `strayRowsRef`); a failed
  // annex search leaves the act as it was.
  const pendingStrayRef = useRef<CreatedRow[]>([]);
  const strayRowsRef = useRef<CreatedRow[]>([]);
  // The phone's full-screen reader is closed when the screen widens: the desktop reads in windows (§8).
  useEffect(() => {
    if (isDesktop) closePhoneReader();
  }, [isDesktop, closePhoneReader]);
  // The bar of practices floats over the table (§3.4): its height, measured, keeps the column clear.

  // R2 (streaming-ux): how many articles the current search is expected to
  // produce. When it's exactly 1, processResult opens the single result's
  // row (even in an act already on the table). Above 1 we stay out of the
  // way per R1.
  const expectedTotalRef = useRef<number>(0);
  const deepLinkFocusRef = useRef<string | null>(null);
  // Leaving the search page, what was shown is not on screen any more: coming back to its address («indietro»
  // included) reads it again instead of taking it for the article on screen.
  useEffect(() => () => forgetReadingAddress(), []);
  // Whether the search page reads anything (F5): with no act and no decision on the active practice, the address of an
  // article read before is dropped, so a reload does not bring back a reading that was closed.
  const reading = useAppStore((s) => {
    const practice = s.practices.find((p) => p.id === s.activePracticeId);
    return !!practice && (practice.acts.length > 0 || practice.decisions.length > 0);
  });
  useEffect(() => {
    if (reading || readingAddressShown() === null) return;
    forgetReadingAddress();
    if (searchParams.get(SEARCH_PARAM)) {
      const next = new URLSearchParams(searchParams);
      next.delete(SEARCH_PARAM);
      setSearchParams(next, { replace: true });
    }
  }, [reading, searchParams, setSearchParams]);
  // Search filters drop streamed articles client-side. Count what they drop
  // and what got through, so a search the filters emptied says so instead of
  // looking like a search that returned nothing.
  const filteredOutRef = useRef(0);
  const acceptedRef = useRef(0);

  // Abort in-flight streaming fetch when a new search starts or component unmounts
  const streamAbortRef = useRef<AbortController | null>(null);
  // The stream the user stopped with «Annulla» (a new search or an unmount aborts too, and says nothing).
  const cancelledRef = useRef<AbortController | null>(null);

  // A decision asked for from outside the search space (the `/sentenze/…` address) is opened here, on
  // every change of the request: the address may queue it after this panel has mounted.
  useEffect(() => {
    if (pendingDecision) drainPendingDecision();
  }, [pendingDecision, drainPendingDecision]);

  // PDF State
  const [pdfState, setPdfState] = useState<{ isOpen: boolean; url: string | null; isLoading: boolean }>({
    isOpen: false,
    url: null,
    isLoading: false
  });

  // `tabLabel` is the per-search custom label (e.g. from a dossier). It must
  // be threaded through as a parameter rather than read from `customTabLabel`
  // state, otherwise a queued multi-search (see triggerMultiSearch) closes
  // over a stale label captured when the memoized callback was created. See
  // the drain effect below for the flow.
  const processResult = useCallback((result: ArticleData, versionDate?: string, isStreaming = false, tabLabel?: string, targetPracticeId?: string, filters?: SearchParams['filters'], version?: SearchParams['version']) => {
    if (result.error) {
      console.error("Backend Error for item:", result.error);
      const article = result.norma_data?.numero_articolo || 'richiesto';
      setPartialErrors(prev => [...prev, `Art. ${article}: ${result.error}`]);
      return;
    }

    const normaData = result.norma_data;

    if (!normaData) {
      console.error("Received result without norma_data", result);
      return;
    }

    // What was ASKED for: a date, or the original text. What came back is
    // `result.validity`, the window the source states; never an echo of the date.
    result.versionInfo = deriveVersionInfo({ version, version_date: versionDate });

    if (!matchesSearchFilters(result, filters)) {
      filteredOutRef.current += 1;
      return;
    }
    acceptedRef.current += 1;

    const norma: Norma = {
      tipo_atto: normaData.tipo_atto,
      data: normaData.data,
      numero_atto: normaData.numero_atto,
      tipo_atto_reale: normaData.tipo_atto_reale,
      urn: normaData.url
    };

    const key = buildNormaKey(norma);
    if (!key) return;

    // If streaming, add directly to the practice instead of buffering
    if (isStreaming) {
      // Update loading progress
      setLoadingProgress(prev => prev ? { ...prev, loaded: prev.loaded + 1 } : { loaded: 1 });

      const articleUniqueId = uniqueArticleIdFromNorma(result.norma_data);

      // The practice (spec §5.1, T11): the dossier's practice (`targetPracticeId`, gotcha 15), else the
      // one this search already landed in, else the active one, created when there is none. Which
      // rows open (§3.2): the one article a one-article search asked for (R2), the first article of
      // an act new to the practice in a range (R1), the article a deep link names; never on the
      // dossier's queue, which would jump to every article as it lands.
      const store = appStore.getState();
      // Once the first article has landed, the rest follow it: a closed target is warned once per search.
      const asker = askerRef.current;
      const wanted = streamingPracticeRef.current ?? targetPracticeId ?? asker?.practiceId ?? null;
      const landingId = wanted && store.practices.some((p) => p.id === wanted) ? wanted : store.activePracticeId;
      const heldAct = store.practices.find((p) => p.id === landingId)?.acts.find((a) => a.key === actKeyOf(norma));
      const articleKey = practiceArticleKey(result);
      const isNewRow = !heldAct?.articles.some((a) => practiceArticleKey(a) === articleKey);
      const isDeepLinkTarget = deepLinkFocusRef.current === articleUniqueId;
      // A norm cited in a window opens beside it, not in the table.
      const reveal = isDeepLinkTarget || (!targetPracticeId && !asker && (expectedTotalRef.current === 1 || !heldAct));
      const landed = store.addArticlesToPractice(wanted, norma, [result], {
        ...(reveal ? { reveal: 'first' as const } : {}),
        ...(tabLabel ? { label: tabLabel } : {}),
      });
      if (streamingPracticeRef.current !== landed.practiceId) {
        streamingPracticeRef.current = landed.practiceId;
        setStreamingPracticeId(landed.practiceId);
      }
      if (isNewRow) createdRowsRef.current.rows.push({ practiceId: landed.practiceId, actId: landed.actId, articleKey });
      if (asker && !asker.opened) {
        asker.opened = true;
        openFromAsker(landed.practiceId, besideRefFor({ kind: 'article', actId: landed.actId, articleKey }), asker.windowId);
      }
      if (strayRowsRef.current.length > 0) {
        // The annex's article is on the table: the main text's stray rows go (never the one just landed).
        const strays = strayRowsRef.current.filter((row) => row.articleKey !== articleKey || row.actId !== landed.actId);
        strayRowsRef.current = [];
        for (const row of strays) store.removePracticeArticle(row.practiceId, row.actId, row.articleKey);
      }
      if (isDeepLinkTarget) deepLinkFocusRef.current = null;
    } else {
      // Buffer results for batch processing
      setResultsBuffer(prev => {
        const existing = prev[key];
        const newArticles = existing ? [...existing.articles] : [];

        const isNewArticle = !newArticles.find(a => a.norma_data.numero_articolo === result.norma_data.numero_articolo);

        if (isNewArticle) {
          newArticles.push(result);
          newArticles.sort((a, b) => {
            const numA = parseInt(a.norma_data.numero_articolo) || 0;
            const numB = parseInt(b.norma_data.numero_articolo) || 0;
            return numA - numB;
          });
        } else {
          const idx = newArticles.findIndex(a => a.norma_data.numero_articolo === result.norma_data.numero_articolo);
          newArticles[idx] = result;
        }

        return {
          ...prev,
          [key]: { norma, articles: newArticles, versionDate }
        };
      });
    }
  }, []);

  const handleSearch = useCallback(async (params: SearchParams) => {

    // Cancel any in-flight streaming fetch so its reader does not keep writing
    // into the workspace after this new search took over.
    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;

    setIsLoading(true);
    setProblem(null);
    setSignInNeeded(null);
    setPartialErrors([]);
    filteredOutRef.current = 0;
    acceptedRef.current = 0;
    setResultsBuffer({}); // Clear buffer before new search
    streamingPracticeRef.current = null;
    setStreamingPracticeId(null);
    const askerPractice = askerPracticeOf(params.besideId);
    askerRef.current = askerPractice && params.besideId
      ? { practiceId: askerPractice.id, windowId: params.besideId, opened: false }
      : null;
    createdRowsRef.current = { search: params, rows: [] };
    // Only the annex search the auto-switch asked for takes the stray rows over.
    strayRowsRef.current = params.annex ? pendingStrayRef.current : [];
    pendingStrayRef.current = [];

    const expectedTotal = calculateExpectedArticles(params.article || '');
    expectedTotalRef.current = expectedTotal;
    setLoadingProgress({ loaded: 0, total: expectedTotal });
    // Skeleton count: at least 1, at most 10, mirrors the expected article
    // count (M-4). Avoids a fixed 2-card skeleton for ranges like "1-50".
    setExpectedSkeletonCount(Math.min(Math.max(expectedTotal || 1, 1), 10));

    // Count of NDJSON lines that failed to parse so we can surface a summary
    // error once the stream ends (M-2). Local to this search run so a later
    // search starts clean.
    let parseFailures = 0;
    // The articles that came through, and the server's closing line when it ran out of time
    // (`kind: 'time_budget'`, with the missing articles).
    let articles = 0;
    let missing: string[] | null = null;
    // Articles the source refused to give us (`source_refused`): one notice for them all, not a line each.
    const refused: ArticleData[] = [];
    const ended = startLongArticleWait(isArticleInParts({
      tipo_atto: params.act_type, numero_atto: params.act_number, numero_articolo: params.article, parte: params.parte, comma: params.comma,
    }));
    const handleLine = (line: string) => {
      const result = JSON.parse(line);
      if (result.kind === 'time_budget') {
        missing = Array.isArray(result.missing) ? result.missing.map(String) : [];
        return;
      }
      if (!result.error) articles += 1;
      ended();
      if (result.error && result.code === 'source_refused') {
        refused.push(result);
        return;
      }
      processResult(result, params.version_date, true, params.tabLabel, params.targetPracticeId, params.filters, params.version);
    };

    try {
      // Always the streaming endpoint
      const response = await legalFetch('/stream_article_text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // The norm only: the label (a dossier's or a dropped file's name), the practice and the window stay here.
        body: JSON.stringify(searchRequestBody(params)),
        signal: controller.signal,
      });

      // The desktop app, not yet signed in to LexCraft online: not an error, a panel that signs in and searches again.
      if (!response.ok && await isOnlineSignInResponse(response)) {
        signInAttempts.current += 1;
        setSignInNeeded({ params, attempt: signInAttempts.current });
        return;
      }
      // The API says why in Italian (a range whose index cannot be read, an article not in the act).
      if (!response.ok) throw new SourceProblemError(await problemFromResponse(response, params));

      // Stream results - articles appear as they're fetched
      if (!response.body) return;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim()) {
            try {
              handleLine(line);
            } catch (e) {
              parseFailures += 1;
              console.error("Error parsing line", line, e);
            }
          }
        }
      }

      // Process any remaining data in buffer
      if (buffer.trim()) {
        try {
          handleLine(buffer);
        } catch (e) {
          parseFailures += 1;
          console.error("Error parsing final buffer", e);
        }
      }

      // When to try again, where to read meanwhile, and «Riprova» for those articles alone.
      if (refused.length > 0) {
        const numbers = refused.map((r) => r.norma_data?.numero_articolo).filter((n): n is string => Boolean(n));
        setProblem({
          problem: problemFromAnswer(503, refused[0], params),
          params: articles === 0 || numbers.length < refused.length ? params : {
            ...params,
            article: numbers.join(','),
            targetPracticeId: params.targetPracticeId ?? streamingPracticeRef.current ?? undefined,
          },
        });
      }

      // The stream stopped early (D-323): the server says which articles are missing, and they can be
      // asked for again.
      // Set inside `handleLine`, which the compiler's narrowing does not follow.
      const missingArticles = missing as string[] | null;
      if (missingArticles && missingArticles.length > 0) {
        const k = missingArticles.length;
        const retry: SearchParams = {
          ...params,
          article: missingArticles.join(','),
          targetPracticeId: params.targetPracticeId ?? streamingPracticeRef.current ?? undefined,
        };
        const noticeId = notify({
          type: 'warning',
          duration: 0,
          // N is what reached the page (`acceptedRef`), not what the stream sent before the filters dropped some.
          message: `Caricamento interrotto: caricati ${acceptedRef.current} di ${articles + k} articoli. ${k === 1 ? 'Manca 1 articolo.' : `Mancano ${k} articoli.`}`,
          // Closed first, so it cannot ask twice; then queued, never started over a running search:
          // «Apri tutto»'s queue runs one search at a time.
          action: { label: 'Carica i mancanti', onClick: () => {
            closeNotification(noticeId, 'dismiss');
            const { searchQueue, triggerMultiSearch } = appStore.getState();
            triggerMultiSearch([...searchQueue, retry]);
          } },
        });
      }

      // If any NDJSON lines were malformed, let the user know something was
      // dropped instead of silently showing a partial result (M-2).
      if (parseFailures > 0 && refused.length === 0) {
        setProblem({ params, problem: {
          kind: 'source_down',
          title: 'Risultato incompleto',
          reason: `${parseFailures} ${parseFailures === 1 ? 'articolo non è arrivato leggibile' : 'articoli non sono arrivati leggibili'}. Riprova la ricerca.`,
          retry: true,
        } });
      }

      if (filteredOutRef.current > 0 && acceptedRef.current === 0 && refused.length === 0) {
        const dropped = filteredOutRef.current;
        setProblem({ problem: {
          kind: 'not_found',
          title: 'Nessun articolo corrisponde ai filtri',
          reason: `${dropped} ${dropped === 1 ? 'articolo escluso' : 'articoli esclusi'}. Allenta i filtri nella ricerca (⌘K) e riprova.`,
          retry: false,
        } });
      }

      // Save to search history (fire and forget - don't block on this).
      // Skip when unauthenticated: history is per-user and would only
      // produce 401 noise in the console otherwise.
      if (isAuthenticated()) {
        addToHistory({
          act_type: params.act_type,
          act_number: params.act_number,
          article: params.article,
          date: params.date,
          version: params.version,
        }).catch(err => {
          // Silently fail - history is not critical
          console.debug('Failed to save search history:', err);
        });
      }

      // Results buffer will be processed by useEffect below

    } catch (err) {
      // A new search (or unmount) aborted this stream — not a user-facing error.
      if ((err instanceof Error && err.name === 'AbortError') || controller.signal.aborted) {
        // «Annulla»: what already arrived stays on the table, and the notice says how much.
        if (cancelledRef.current === controller) {
          cancelledRef.current = null;
          const total = expectedTotalRef.current;
          const queued = appStore.getState().searchQueue.length > 0;
          // The searches queued behind it (the dossier's «Apri tutto») are stopped too: «Annulla» ends the loading.
          if (queued) appStore.getState().triggerMultiSearch([]);
          // What reached the page, not what the stream sent before the filters dropped some.
          const loaded = acceptedRef.current;
          const how = loaded === 0
            ? 'nessun articolo caricato.'
            : total > loaded ? `caricati ${loaded} di ${total} articoli.` : `caricati ${loaded} ${loaded === 1 ? 'articolo' : 'articoli'}.`;
          notify({ type: 'info', duration: 6000, message: `Caricamento interrotto: ${how}${queued ? ' Le ricerche in coda sono annullate.' : ''}` });
        }
        return;
      }
      setProblem({ problem: problemFromError(err), params });
    } finally {
      ended();
      // Only clear transient UI state if this controller is still the active one.
      // A newer search replaces streamAbortRef before reaching finally.
      if (streamAbortRef.current === controller) {
        setIsLoading(false);
        setLoadingProgress(null);
        setStreamingPracticeId(null);
        // An annex search that landed nothing leaves the first search's rows where they are.
        strayRowsRef.current = [];
        streamAbortRef.current = null;
      }
    }
  }, [processResult]);

  // On unmount: abort any in-flight stream (C-2) and drop the buffered
  // results (M-1) so nothing leaks into a future SearchPanel mount if the
  // user navigates away mid-batch.
  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
      streamAbortRef.current = null;
      setResultsBuffer({});
    };
  }, []);

  // «Annulla» in the search field: the stream stops here, what came stays (see the catch of `handleSearch`).
  const cancelLoading = useCallback(() => {
    const controller = streamAbortRef.current;
    if (!controller) return;
    cancelledRef.current = controller;
    controller.abort();
  }, []);

  // The progress is shown in the search field, apart from this panel in the tree (`SearchLoadingChip`).
  useEffect(() => {
    setSearchLoading(loadingProgress ? { ...loadingProgress, cancel: cancelLoading } : null);
  }, [loadingProgress, cancelLoading]);
  useEffect(() => () => setSearchLoading(null), []);

  // Process the results buffer into the practice
  useEffect(() => {
    if (Object.keys(resultsBuffer).length > 0 && !isLoading) {
      // Every group joins the active practice (created when there is none, named after the dossier's
      // label when one was given); the first group's first row opens (R1/R2).
      Object.values(resultsBuffer).forEach((group, index) => {
        appStore.getState().addArticlesToPractice(null, group.norma, group.articles, {
          ...(index === 0 ? { reveal: 'first' as const } : {}),
          ...(customTabLabel ? { label: customTabLabel } : {}),
        });
      });
      setResultsBuffer({});
      setCustomTabLabel(null);
    }
  }, [resultsBuffer, isLoading, customTabLabel]);

  // The reading's address (F5): the article on screen wrote it (nothing to do), or a reload, a shared link or «indietro»
  // asks for an article — shown again when the active practice holds it, else searched. The address stays: it is the
  // reading's, and the article, once on screen, keeps it. Run when the value changes, never because `handleSearch` did
  // (it would search again); StrictMode's second mount runs it again, after its unmount stopped the first search.
  const addressValue = searchParams.get(SEARCH_PARAM);
  const handleSearchRef = useRef(handleSearch);
  // Before the effect below, which reads it: effects run in their order.
  useEffect(() => { handleSearchRef.current = handleSearch; }, [handleSearch]);
  useEffect(() => {
    if (!addressValue || addressValue === readingAddressShown()) return;
    const deepLink = parseSearchDeepLink(addressValue);
    if (!deepLink) {
      console.error('Invalid norma deep link');
      const next = new URLSearchParams(window.location.search);
      next.delete(SEARCH_PARAM);
      setSearchParams(next, { replace: true });
      return;
    }
    if (revealHeldArticle(addressValue)) return;
    deepLinkFocusRef.current = deepLink.articleId || null;
    handleSearchRef.current(deepLink.params);
  }, [addressValue, setSearchParams]);

  useEffect(() => {
    const shareValue = searchParams.get('share');
    if (shareValue) {
      try {
        const decoded = JSON.parse(atob(shareValue));
        if (decoded) {
          handleSearch(decoded);
        }
      } catch (e) {
        console.error('Invalid share link', e);
      }
      const next = new URLSearchParams(searchParams);
      next.delete('share');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, handleSearch]);

  // Listen for programmatic search triggers
  useEffect(() => {
    if (searchTrigger) {
      // Capture the label that names the practice (a dossier's) before search
      if (searchTrigger.tabLabel) {
        setCustomTabLabel(searchTrigger.tabLabel);
      }
      handleSearch(searchTrigger);
      clearSearchTrigger();
    }
  }, [searchTrigger, handleSearch, clearSearchTrigger]);

  // Drain the multi-search queue one item at a time. We only fire the next
  // item when: nothing is loading, no trigger is pending, and the results
  // buffer has been drained by the effect above. That way each queued search
  // runs end-to-end before the next starts — critical because they share the
  // dossier's practice (`targetPracticeId`), which must hold the earlier searches'
  // articles when the 2nd through Nth resolve.
  useEffect(() => {
    if (searchQueue.length === 0) return;
    if (isLoading) return;
    if (searchTrigger) return;
    if (Object.keys(resultsBuffer).length > 0) return;
    // Atomic inside the store: if another drain invocation (StrictMode) already
    // parked a searchTrigger, this one no-ops and we don't dequeue twice.
    drainNextSearch();
  }, [isLoading, searchTrigger, resultsBuffer, searchQueue, drainNextSearch]);

  // Auto-switch hook for annex detection
  const {
    registerSearch,
    dialogState: autoSwitchDialog,
    confirmSwitch,
    cancelSwitch,
    toast: annexToast,
    dismissToast: dismissAnnexToast
  } = useAutoSwitch({
    onSearch: handleSearch,
    isLoading,
    onReplaceFirstSearch: (params) => {
      // The practices close nothing: the annex's articles are rows of their own (`allegato` is in
      // the row's key). Only the rows the first search created are taken off (spec §5.2), named by
      // their ids — the request's number and date are not the result's (the palette sends a year,
      // and no number for a code) — and only once the annex search has landed an article.
      const created = createdRowsRef.current;
      pendingStrayRef.current = created.search === params ? created.rows : [];
      createdRowsRef.current = { search: null, rows: [] };
    }
  });

  // Register search for auto-switch detection when search trigger is used. A search the user typed
  // (the palette, the field) runs as the palette always ran it, unchecked.
  useEffect(() => {
    if (searchTrigger && !searchTrigger.annex && !isTypedSearch(searchTrigger)) {
      registerSearch(searchTrigger);
    }
  }, [searchTrigger, registerSearch]);

  const handleCrossReferenceNavigate = useCallback((articleNumber: string, normaData: ArticleData['norma_data'], askerId?: string) => {
    const params = crossReferenceParams(articleNumber, normaData);
    // An article of the same act already on the table is revealed, or opened beside the window that cited it
    // (`revealHeldCitation`); otherwise searched, a search a window needs starting from the window.
    const askerPractice = askerPracticeOf(askerId);
    const { practices, activePracticeId } = appStore.getState();
    const practice = askerPractice ?? practices.find((p) => p.id === activePracticeId);
    if (practice && revealHeldCitation(practice, articleNumber, normaData, askerPractice ? askerId : undefined)) return;
    handleSearch(askerId ? { ...params, besideId: askerId } : params);
  }, [handleSearch]);


  const handleViewPdf = async (urn: string) => {
    setPdfState({ isOpen: true, url: null, isLoading: true });
    try {
      setPdfState({ isOpen: true, url: await fetchActPdfUrl(urn), isLoading: false });
    } catch (e) {
      console.error(e);
      setPdfState({ isOpen: false, url: null, isLoading: false });
      setProblem({ problem: { kind: 'source_down', title: 'Il PDF non si apre', reason: 'Normattiva non ha restituito il PDF dell’atto. Riprova tra poco.', retry: false } });
    }
  };

  const readingHost = useMemo<ReadingHost>(() => ({ search: triggerSearch }), [triggerSearch]);

  const hasTabs = practiceCount > 0;
  const practiceStreaming: PracticeStreaming | null = loadingProgress && streamingPracticeId
    ? { practiceId: streamingPracticeId, ...loadingProgress }
    : null;

  return (
    <>
      {/* One global control: the back-stack is global, so a per-practice copy would
          sit inside the very place an entry points at. */}
      <ReadingBackControl
        // It floats at the column's foot, clear of the act's heading and the windows' headers. Going back
        // already made the practice active and, on a phone, opened the reader on a subject read beside
        // or closed it for a row of the table (`walkBackTo`, in one update).
        bottomOffset={isDesktop ? BAR_OFFSET + 12 : PHONE_BACK_OFFSET}
      />

      {/* The table and the bar on the desktop, the phone's table below md; one layout mounted (T4,
          gotcha 26). */}
      {/* Mounted over both layouts: a notice not yet closed survives a change of breakpoint. */}
      <PracticeNotice />
      {/* The reading's host (LC52 c2): its search gestures are the Corpus's search, drained above, as before. */}
      <ReadingHostContext.Provider value={readingHost}>
      {/* The act's PDF opens in the page, above the reading (LC124, L-73). */}
      <PDFViewer
        isOpen={pdfState.isOpen}
        onClose={() => setPdfState(s => ({ ...s, isOpen: false }))}
        pdfUrl={pdfState.url}
        isLoading={pdfState.isLoading}
        className="mb-3"
      />
      {isDesktop ? (
        // LC60: no bar of practices: the Ricerca is one reading bench of the session.
        <div id={WORKSPACE_AREA_ID} className="w-full">
          <ReadingRow onViewPdf={handleViewPdf} onCrossReference={handleCrossReferenceNavigate} streaming={practiceStreaming} />
        </div>
      ) : (
        <PracticePhoneView onViewPdf={handleViewPdf} onCrossReference={handleCrossReferenceNavigate} streaming={practiceStreaming} />
      )}
      </ReadingHostContext.Provider>

      {/* «Scrivania»: the page with no practice open (spec 2026-10-18-redesign-inchiostro §5.3.2). */}
      {!hasTabs && !isLoading && <Scrivania />}

      {/* Loading Skeleton - Shows while search is in progress */}
      {isLoading && !hasTabs && (
        <div className="w-full p-12 space-y-8 animate-pulse">
          <div className="space-y-4">
            <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-sm w-1/3" />
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded-sm w-1/2" />
          </div>

          <div className="grid grid-cols-1 gap-6">
            {Array.from({ length: expectedSkeletonCount }, (_, i) => i + 1).map(i => (
              <div key={i} className="bg-card dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                <div className="p-8 space-y-6">
                  <div className="flex gap-4 items-center">
                    <div className="w-12 h-12 bg-slate-200 dark:bg-slate-800 rounded-md" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded-md w-1/4" />
                      <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded-md w-1/6" />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="h-3 bg-slate-100 dark:bg-slate-800/50 rounded-md w-full" />
                    <div className="h-3 bg-slate-100 dark:bg-slate-800/50 rounded-md w-full" />
                    <div className="h-3 bg-slate-100 dark:bg-slate-800/50 rounded-md w-2/3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Loading progress: seen in the search field (`SearchLoadingChip`, with «Annulla»), never over the text; this is
          what a screen reader hears. */}
      {loadingProgress && (
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          <span>Caricamento articoli…</span>{' '}
          <span>
            {loadingProgress.total
              ? `${loadingProgress.loaded} di ${loadingProgress.total} articoli caricati`
              : `${loadingProgress.loaded} articoli caricati`}
          </span>
        </div>
      )}

      {/* Error display */}
      <AnimatePresence>
        {partialErrors.length > 0 && !problem && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: dur.pop, ease: ease.out }}
            className={cn('fixed bottom-24 right-4 w-full max-w-md px-4 md:bottom-40', Z_INDEX.toast)}
            role="alert"
            aria-live="polite"
          >
            <div className="bg-card dark:bg-slate-900 border border-amber-200 dark:border-amber-900/40 p-4 rounded-lg shadow-sm flex items-start gap-3">
              <Info size={20} className="shrink-0 text-amber-500 mt-0.5" />
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50 mb-1">Risultato parziale</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {partialErrors.length} {partialErrors.length === 1 ? 'articolo non è stato elaborato' : 'articoli non sono stati elaborati'}.
                </p>
                <ul className="mt-2 max-h-20 overflow-y-auto text-xs text-amber-700 dark:text-amber-300 space-y-1">
                  {partialErrors.map((message, index) => <li key={`${message}-${index}`}>{message}</li>)}
                </ul>
              </div>
              <IconButton size="sm" onClick={() => setPartialErrors([])} aria-label="Chiudi avviso risultato parziale" icon={<X aria-hidden />} className="shrink-0" />
            </div>
          </motion.div>
        )}
        {signInNeeded && (
          <motion.div
            key="sign-in-needed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: dur.pop, ease: ease.out }}
            className={cn('fixed bottom-24 right-4 w-full max-w-md px-4 md:bottom-40', Z_INDEX.toast)}
          >
            <ConnectOnlinePanel key={signInNeeded.attempt} onConnected={() => void handleSearch(signInNeeded.params)} />
          </motion.div>
        )}
        {problem && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: dur.panel, ease: ease.out }}
            // Rifinitura 2 (4.4): at the window's bottom right, 24 px in; on a phone across, 16 px in.
            className={cn('fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[min(26rem,calc(100vw-2rem))]', Z_INDEX.toast)}
          >
            <ProblemNotice
              layout="toast"
              problem={problem.problem}
              onDismiss={() => setProblem(null)}
              onRetry={problem.params ? () => { const again = problem.params!; setProblem(null); void handleSearch(again); } : undefined}
              action={problem.problem.kind === 'article_not_in_act' && problem.params ? (
                <>
                  {problem.problem.nearestArticle && (
                    <Button type="button" size="sm" variant="link" onClick={() => {
                      const near = { ...problem.params!, article: problem.problem.nearestArticle! };
                      setProblem(null);
                      void handleSearch(near);
                    }}>
                      Apri l’art. {problem.problem.nearestArticle}
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="link" onClick={() => {
                    const words = labelOrEmpty(problem.params!);
                    setProblem(null);
                    focusSearchFieldOrPalette(words || undefined);
                  }}>
                    Correggi la ricerca
                  </Button>
                </>
              ) : undefined}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Annex Auto-Switch Toast Notification */}
      <AnimatePresence>
        {annexToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            transition={{ duration: dur.pop, ease: ease.out }}
            // Centred on the page, not on the window: the sidebar's width (`--sidebar-width`, Layout) is left out of the middle.
            className={cn('fixed top-24 left-[calc(var(--sidebar-width,0px)+(100vw-var(--sidebar-width,0px))/2)] w-full max-w-md px-4', Z_INDEX.searchPanel)}
          >
            <div className="bg-card dark:bg-slate-900 border border-primary-200 dark:border-primary-900/30 p-4 rounded-lg shadow-sm flex items-start gap-4">
              <div className="flex-shrink-0 w-10 h-10 rounded-md bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center text-primary-500">
                <Info size={20} />
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50 mb-1">Navigazione allegato</h4>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed">{annexToast.message}</p>
              </div>
              <IconButton size="sm" onClick={dismissAnnexToast} aria-label="Chiudi l’avviso" icon={<X aria-hidden />} className="shrink-0" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Annex Switch Confirmation Dialog */}
      <AnnexSwitchDialog
        isOpen={autoSwitchDialog.showDialog}
        onConfirm={confirmSwitch}
        onCancel={cancelSwitch}
        articleNumber={autoSwitchDialog.articleNumber}
        annexLabel={autoSwitchDialog.annexLabel}
        annexNumber={autoSwitchDialog.annexNumber}
      />

    </>
  );
}

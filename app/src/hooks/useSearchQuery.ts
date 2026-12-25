import { useEffect, useMemo, useState } from 'react';
import { ANONYMOUS_LIMIT_WORDS, isAnonymousLimit } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { isSearchReady, formatParsedCitation, toSearchParams, type ParsedCitation } from '../utils/citationParser';
import {
  choicesFromServer, citationFromServer, CITATIONS_NOT_CHECKED, preferredReading, readNormQuery, refusalSentence, SEVERAL_CITATIONS,
} from '../utils/normQuery';
import { parseItalianDate } from '../utils/dateUtils';
import type { SearchFilters, SearchParams } from '../types';
import { namesCourtOnly, namesEduCaseWithoutApplication, parseDecisionCitation } from '../utils/decisionCitationParser';
import type { DecisionReference } from '../types/decisions';
import type { MeasureReference } from '../types/measures';
import { parseMeasureCitation } from '../utils/measureCitationParser';
import { foldAlias } from './useAliasCatalog';
import { legalFetch } from '../services/legalFetch';
import { articlePartsOn, useArticlePartsSwitch } from '../store/articlePartsSwitch';

/** What the words typed in a search box name: one reading, shared by the palette and the search page's field. */
export interface SearchQueryReading {
  /** A court decision («Cass. civ. 10787/2024»): read first, only for words that start with a court. */
  decisionRef: DecisionReference | null;
  /** A measure of an authority («Garante privacy, provv. n. 112/2023», «delibera Consob n. 23623»): read after a decision, before a norm. */
  measureRef: MeasureReference | null;
  /** A norm, from the client's parser or, as a fallback, the server's resolver. */
  parsedCitation: ParsedCitation | null;
  /** The norm carries everything a search needs. */
  citationReady: boolean;
  /** The norm as the preview line writes it. */
  citationPreview: string;
  /** The server is still resolving the words as an act. */
  resolvingRemotely: boolean;
  /** Words that are neither a decision nor a norm: a topic for the Cassazione's decisions. */
  topic: string | null;
  /** The words name a court and an unfinished citation («corte costituzionale»): the number and year are asked for. */
  courtOnly: boolean;
  /** A case of the European Court of Human Rights named by its parties and not by its application: «CEDU Contrada c. Italia». */
  eduNeedsApplication: boolean;
  /** Why the words are read as no norm, in the API's sentence: a regional law (G-577). */
  refusal: string | null;
  /** The server's one line on the reading shown («tuir» and the date it names the new testo unico from). */
  notice: string | null;
  /** The acts an ambiguous name could mean («art. 1 tua»), or the citations of words that hold several: each opens as it is. */
  choices: Array<{ citation: ParsedCitation; display: string | null }>;
}

const NO_CHOICES: SearchQueryReading['choices'] = [];

/**
 * Reads what a search box holds. The client's parser wins when its reading is already searchable;
 * otherwise the server's resolver (`/parse_query`, 387 act names against the client's ~40) fills in,
 * asked 250 ms after the typing stops.
 */
export function useSearchQuery(inputValue: string): SearchQueryReading {
  const customAliases = useAppStore((s) => s.customAliases);

  // A court decision ("Cass. civ. 10787/2024") is read first, but only an input that starts with a
  // court: the norm parser keeps everything else, and an alias trigger of the user's wins over it.
  const decisionRef = useMemo(
    () => (inputValue.length >= 4
      ? parseDecisionCitation(inputValue, { aliasTriggers: customAliases.map(a => a.trigger) })
      : null),
    [inputValue, customAliases],
  );

  // A measure of the Garante privacy or of CONSOB (design 2026-12-12 §6.1): the authority is named by a name that is its
  // alone, so no norm and no decision is read as one. An alias of the user's as the first word wins here too.
  const measureRef = useMemo(() => {
    if (decisionRef || inputValue.length < 4) return null;
    const first = foldAlias(inputValue.trim().split(/\s+/)[0] ?? '');
    if (customAliases.some((a) => foldAlias(a.trigger) === first)) return null;
    return parseMeasureCitation(inputValue);
  }, [inputValue, customAliases, decisionRef]);
  // What the words name before they could be a norm: a decision or a measure.
  const namesAnAct = decisionRef !== null || measureRef !== null;

  // The client half of the reading (`readNormQuery`, shared with «Analizza documento»), with the custom
  // aliases: "art 5 gdpr" resolves "gdpr" into Regolamento UE 679/2016.
  const localReading = useMemo(
    () => (namesAnAct ? null : readNormQuery(inputValue, customAliases)),
    [inputValue, customAliases, namesAnAct],
  );
  const localCitation = localReading?.citation ?? null;

  // Server-side fallback for act names the client does not carry.
  //
  // The parser above knows the ~40 acts in constants/actTypes.ts plus the
  // ABBREVIATION_MAP hand-copied from the backend's NORMATTIVA_SEARCH. The
  // backend resolver knows 387 names — "statuto dei lavoratori", "legge
  // fornero", "TUSL", "GDPR" — so a lawyer typing any of them got "Nessun
  // risultato trovato" and an Enter that could only autocomplete, because
  // isSearchReady needs an act_type the client had no way to produce.
  //
  // Rather than grow a second copy of those tables here (they would drift the
  // first time the backend gained a name), ask the endpoint that already
  // resolves them. Only as a FALLBACK: whatever the client recognises today
  // still wins, so nothing that works now changes.
  // The answer carries the query it answered, so "is this still current?" is
  // derived at render instead of reset by a synchronous setState in the effect
  // (CLAUDE.md gotcha 11 — derive, do not silence the rule).
  type ServerResult = { query: string; citation: ParsedCitation | null; answered?: true; refusal?: string | null; notice?: string | null; choices?: SearchQueryReading['choices'] };
  const [serverResult, setServerResult] = useState<ServerResult | null>(null);

  // Gated on "not search-ready", not merely "act unnamed". Both shapes reach
  // here: "statuto dei lavoratori" the client cannot name at all, and "gdpr"
  // it names as regolamento UE but without the number and year that
  // isSearchReady requires — so both left the palette on ENTER COMPLETA.
  const remoteQuery = localReading?.askServer ?? null;
  // Words that hold, or may hold, more than one citation: without the server's answer nothing opens (25 December 2026).
  const asked = localReading?.asked;

  useEffect(() => {
    if (!remoteQuery) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      legalFetch('/parse_query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: remoteQuery }),
        signal: controller.signal,
      })
        .then(async res => {
          if (!res.ok) {
            // The norms read without signing in have a limit (G-774): the reading's place says it, not «not a norm».
            const body: unknown = await res.json().catch(() => null);
            if (isAnonymousLimit(res.status, body)) return { anonymousLimit: true };
            throw new Error(`HTTP ${res.status}`);
          }
          return res.json();
        })
        .then(payload => {
          if (payload?.anonymousLimit === true) {
            setServerResult({ query: remoteQuery, citation: null, refusal: ANONYMOUS_LIMIT_WORDS.reached });
            return;
          }
          setServerResult({
            query: remoteQuery,
            citation: citationFromServer(payload),
            answered: true,
            refusal: refusalSentence(payload),
            notice: typeof payload?.notice === 'string' ? payload.notice : null,
            choices: choicesFromServer(payload),
          });
        })
        .catch(err => {
          if ((err as Error).name === 'AbortError') return;
          // Never swallowed (CLAUDE.md gotcha 18): the box degrades to
          // local-only matching, but a backend that stopped answering is
          // visible rather than silent.
          console.error('Error resolving query server-side:', remoteQuery, err);
          setServerResult({ query: remoteQuery, citation: null });
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [remoteQuery]);

  const current = remoteQuery && serverResult?.query === remoteQuery ? serverResult : null;
  const serverCitation = current?.citation ?? null;
  const resolvingRemotely = Boolean(remoteQuery) && serverResult?.query !== remoteQuery;

  // The client wins when its own parse is already searchable; otherwise the
  // server fills in. Nothing that resolves locally today changes.
  // A refusal or a choice of the server's replaces the client's partial reading («art. 1» of «art. 1 tua»).
  const serverChoices = current?.choices ?? NO_CHOICES;
  const undecided = !asked || !current || current.refusal || serverChoices.length > 0 || serverCitation ? null
    : current.answered ? asked === 'several' ? SEVERAL_CITATIONS : null : CITATIONS_NOT_CHECKED;
  const serverSaysNo = Boolean(current?.refusal) || serverChoices.length > 0;
  const parsedCitation = useMemo<ParsedCitation | null>(
    () => (namesAnAct || serverSaysNo ? null : preferredReading(localCitation, serverCitation)),
    [localCitation, serverCitation, namesAnAct, serverSaysNo]
  );

  const showParts = useArticlePartsSwitch();
  const citationReady = useMemo(() => isSearchReady(parsedCitation), [parsedCitation]);
  const refusal = namesAnAct ? null : localReading?.refusal ?? current?.refusal ?? undecided;
  // The notice is the server's reading's: shown only when that reading is the one shown.
  const notice = parsedCitation && parsedCitation === serverCitation ? current?.notice ?? null : null;
  const choices = namesAnAct ? NO_CHOICES : serverChoices;
  const citationPreview = useMemo(() => (parsedCitation
    ? `${formatParsedCitation(parsedCitation)}${showParts && parsedCitation.comma ? ` · comma ${parsedCitation.comma}` : ''}`
    : ''), [parsedCitation, showParts]);

  // Words that are neither a decision nor a norm: a topic to look for in the Cassazione's decisions.
  // A custom alias as the first word is the user's own shortcut, not a topic.
  const topic = useMemo(() => {
    const words = inputValue.trim();
    // A refused or an ambiguous norm is still a norm: never a topic for the decisions.
    if (words.length < 3 || !/[\p{L}\p{N}]/u.test(words) || namesAnAct || parsedCitation || resolvingRemotely || refusal || choices.length > 0) return null;
    // A court's name with no citation to open is not a topic: the palette asks for the number and the year (12/12).
    if (namesCourtOnly(words)) return null;
    // A case of the Strasbourg Court named by its parties: the palette asks for the application's number.
    if (namesEduCaseWithoutApplication(words)) return null;
    const first = foldAlias(words.split(/\s+/)[0]);
    return customAliases.some((a) => foldAlias(a.trigger) === first) ? null : words;
  }, [inputValue, namesAnAct, parsedCitation, resolvingRemotely, refusal, choices, customAliases]);

  const courtOnly = useMemo(
    () => !namesAnAct && !parsedCitation && inputValue.trim().length >= 3 && namesCourtOnly(inputValue),
    [inputValue, namesAnAct, parsedCitation],
  );

  const eduNeedsApplication = useMemo(
    () => !namesAnAct && !parsedCitation && inputValue.trim().length >= 3 && namesEduCaseWithoutApplication(inputValue),
    [inputValue, namesAnAct, parsedCitation],
  );

  return { decisionRef, measureRef, parsedCitation, citationReady, citationPreview, resolvingRemotely, topic, courtOnly, eduNeedsApplication, refusal, notice, choices };
}

/** The search a ready norm runs: the text in force, the date as the API reads it. */
export function citationSearchParams(citation: ParsedCitation, options: { filters: SearchFilters }): SearchParams {
  const params = toSearchParams(citation);
  return {
    ...params,
    date: params.date ? parseItalianDate(params.date) : '',
    version: 'vigente',
    version_date: '',
    filters: options.filters,
    // The comma opens the part of a split article that holds it (G-387), with the parts' switch on; off, the article as before.
    ...(citation.comma && articlePartsOn() ? { comma: citation.comma } : {}),
  };
}

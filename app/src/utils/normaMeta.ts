import type { Norma } from '../types';
import { actSubtitle, citeAct, isNamedAct } from './sources';
import { formatDateForCitation } from './dateUtils';

/**
 * The line under an act's heading (`actHeading`, utils/sources: «l. 7 agosto 1990, n. 241»,
 * «Codice civile») in the source convention: it says what the heading does not — the decree a code
 * is («r.d. 16 marzo 1942, n. 262»), an aliased code's name — and nothing for any other act.
 */

/**
 * The line under the title; empty when the title already says everything. An act known by
 * its type alone (no date, no number, not a code) says so, rather than leaving a bare «legge».
 * `articleCount`, when given (an act's block), ends it: " · 3 articoli", "1 articolo".
 */
export function formatNormaMeta(norma: Norma, articleCount?: number): string {
  const bare = !isNamedAct(norma) && !norma.data?.trim() && !norma.numero_atto?.trim();
  const parts = [actSubtitle(norma) || (bare ? 'Estremi non disponibili' : '')];
  if (articleCount !== undefined) parts.push(`${articleCount} ${articleCount === 1 ? 'articolo' : 'articoli'}`);
  return parts.filter(Boolean).join(' · ');
}

/**
 * The act's estremi for a sheet's head, never empty (Luca 28-11: the Civil code's head was full, the GDPR's bare): the
 * line under the title when there is one («r.d. 16 marzo 1942, n. 262»), else the act's full citation («l. 7 agosto
 * 1990, n. 241», «reg. (UE) 2016/679»), with its date for an act of the Union when the date is known.
 */
export function actIdentity(norma: Norma): string {
  const meta = formatNormaMeta(norma);
  if (meta) return meta;
  const cite = citeAct(norma);
  const iso = norma.data?.trim() ?? '';
  return /\((UE|CE|CEE|Euratom)\)/.test(cite) && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${cite} del ${formatDateForCitation(iso)}` : cite;
}

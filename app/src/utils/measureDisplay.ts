/**
 * What the app says about a measure in the words of the reader: the name of an authority, the line a measure is
 * listed by, the address that opens it, and what a refusal of the routes means for a lawyer. The labels themselves
 * (`citeMeasure`) are the convention's; this file only chooses between them and the source's own title.
 */
import { formatDateForCitation, formatDateItalianLong } from './dateUtils';
import { citeMeasure, measurePath } from './measureLabels';
import type {
  ConsobKind, FetchMeasureAnswer, MeasureAttributes, MeasureAuthority, MeasureDocument, MeasureIdentity, MeasureReference, MeasureSearchResult,
} from '../types/measures';
import { sourceDownMessage } from './officialSource';

export const AUTHORITY_NAMES: Record<MeasureAuthority, string> = {
  garante_privacy: 'Garante privacy',
  consob: 'Consob',
};

/** The Garante's web document number is an attribute of a numbered measure, which its citation writes in brackets. */
function identityWithDocweb(identita: MeasureIdentity, attributi: MeasureAttributes): MeasureIdentity {
  return identita.docweb === undefined && attributi.docweb !== undefined ? { ...identita, docweb: attributi.docweb } : identita;
}

/** A measure by its citation, or by the source's title when it has no identity (a document read and never stored). */
export function measureHeading(autorita: MeasureAuthority, identita: MeasureIdentity | null, attributi: MeasureAttributes): string {
  if (identita) return citeMeasure(identityWithDocweb(identita, attributi));
  return attributi.titolo ? `${AUTHORITY_NAMES[autorita]}: ${attributi.titolo}` : AUTHORITY_NAMES[autorita];
}

/**
 * The page that opens a measure. The Garante's by its web document whenever it is known: two of its pages may bear one
 * number and day, and only that number tells them apart. Else by its identity, else by the Bollettino's page; null when
 * nothing opens it.
 */
export function measureAddress(autorita: MeasureAuthority, identita: MeasureIdentity | null, attributi: MeasureAttributes): string | null {
  if (autorita === 'garante_privacy' && attributi.docweb !== undefined) return `/provvedimenti/garante-privacy/doc-web/${attributi.docweb}`;
  if (identita) return measurePath(identita);
  if (autorita === 'consob' && attributi.pagina) return `/provvedimenti/consob/pagina/${attributi.pagina}`;
  return null;
}

/** The page that opens a result: by what opens its document (the web document number, the page), else by its identity. */
export function resultAddress(autorita: MeasureAuthority, result: MeasureSearchResult): string | null {
  const opens = { docweb: result.docweb, pagina: result.pagina };
  if (autorita === 'garante_privacy' && result.docweb !== undefined) return measureAddress(autorita, null, opens);
  if (autorita === 'consob' && result.pagina) return measureAddress(autorita, null, opens);
  return measureAddress(autorita, result.identita ?? null, {});
}

/** The title of a measure found: its citation, or the source's own title for a document with no identity. */
export function foundHeading(found: MeasureDocument): string {
  return measureHeading(found.autorita, found.identita, found.attributi);
}

const CONSOB_KIND_TITLE: Record<ConsobKind, string> = {
  delibera: 'Delibera',
  comunicazione: 'Comunicazione',
  richiamo_attenzione: 'Richiamo di attenzione',
};

/**
 * A found measure as a frontispiece (R6, the decisions' and the articles' page): the authority over the title, the
 * measure's own name in large («Provvedimento n. 112»), its day and its web document under it. A measure with no
 * number is titled by the source's own title, else by the authority.
 */
export function measureFront(found: MeasureDocument): { over: string; title: string; after: string[] } {
  const { autorita, identita, attributi } = found;
  const kind = autorita === 'consob' && identita?.tipo ? CONSOB_KIND_TITLE[identita.tipo] : 'Provvedimento';
  // With no number, the source's own title; with none, the kind (the authority is over it already).
  const title = identita?.numero ? `${kind} n. ${identita.numero}` : (attributi.titolo ?? kind);
  const day = measureDay(attributi.data ?? identita?.data);
  const docweb = attributi.docweb ?? identita?.docweb;
  const after = [
    day && !(title === attributi.titolo && saysDay(attributi.titolo, attributi.data ?? identita?.data)) ? `del ${day}` : null,
    autorita === 'garante_privacy' && typeof docweb === 'number' ? `doc. web n. ${docweb}` : null,
  ].filter((x): x is string => Boolean(x));
  return { over: AUTHORITY_NAMES[autorita], title, after };
}

/** The day of a measure as a lawyer writes it: «30 marzo 2023». */
export function measureDay(iso: string | undefined): string | null {
  return iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? formatDateItalianLong(iso) : null;
}

/**
 * Whether a text (a source's title) says this day: «30 marzo 2023», and «1° marzo 2023» for the first of a month,
 * never as the tail of another day («11 marzo 2023» does not say the 1st).
 */
export function saysDay(text: string | undefined, iso: string | undefined): boolean {
  const day = measureDay(iso);
  if (!text || !day) return false;
  const [d, ...rest] = day.split(' ');
  const tail = rest.join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<!\\d)${d}°?\\s+${tail}`, 'i').test(text);
}

/** What is asked for, in a few words, for a refusal that has to name it: «n. 112 del 2023», «doc. web n. 1712680». */
function describeReference(ref: MeasureReference): string {
  if (ref.numero) {
    const when = ref.data ? ` del ${measureDay(ref.data) ?? ref.data}` : ref.anno ? ` del ${ref.anno}` : '';
    const kind = ref.tipo ? `${ref.tipo.replace(/_/g, ' ')} ` : '';
    return `${kind}n. ${ref.numero}${when}`;
  }
  if (ref.docweb !== undefined) return `doc. web n. ${ref.docweb}`;
  return 'questa pagina del Bollettino';
}

type NotFound = Extract<FetchMeasureAnswer, { esito: 'non_trovata' }>;

/**
 * Why nothing was found. «Non verificabile» never says the measure does not exist (design 2026-12-12 §4): the source
 * cannot show it where the reader looked, which is not a denial.
 */
export function measureNotFoundMessage(answer: NotFound, ref: MeasureReference): string {
  const name = AUTHORITY_NAMES[ref.autorita];
  const what = describeReference(ref);
  if (answer.motivo === 'non_disponibile') {
    // a numbered act of CONSOB is looked up in the Bollettino's list first: it is there, only its page is not
    if (ref.autorita === 'consob' && ref.numero) {
      return `Il Bollettino della Consob elenca ${what}, ma non ne mostra il testo: può essere pubblicato solo come file allegato. Cercalo sul sito dell'autorità.`;
    }
    // the source does not tell an unknown number from a document published as a file: neither is claimed
    return `La fonte non mostra ${what} (${name}): il documento può essere stato spostato o pubblicato solo come file allegato, oppure il riferimento non è esatto. Cercalo sul sito dell'autorità.`;
  }
  if (answer.motivo === 'non_verificabile') {
    return `Non è stato possibile verificare il provvedimento ${what} (${name}): la fonte non lo mostra nel periodo cercato, ma questo non esclude che esista.`;
  }
  return `Nessun provvedimento ${what} risulta sul sito dell'autorità (${name}): controlla il numero e la data.`;
}

/**
 * Who did not answer, in the page's words. `quota`: the limit of requests. `rete`: the request never reached our
 * server. `risposta <status>`: something answered that was not the route (the ingress, the login gate, the framework).
 * Those are ours, and are never blamed on the source; only the name of an authority is.
 */
export function measureUnreachableMessage(fonte: string, retryAt?: string): string {
  if (fonte === 'quota') return 'Hai raggiunto il limite di richieste: riprova tra un minuto.';
  if (fonte === 'rete') return 'Il server non ha risposto: controlla la connessione e riprova.';
  if (fonte.startsWith('risposta ')) return 'Il servizio non ha risposto correttamente: riprova tra poco.';
  return sourceDownMessage(fonte, retryAt);
}

/**
 * What stands over a text that is a copy the server kept, because the source did not give it today: why, and the day
 * it was read (Rome's). Null for a text just read.
 */
export function measureCopyMessage(found: MeasureDocument): string | null {
  if (!found.copia) return null;
  const why = found.copia === 'silenzio' ? 'non ha ancora risposto' : 'in questo momento non accetta richieste';
  const read = new Date(found.letto_il ?? '');
  const day = Number.isNaN(read.getTime()) ? null : measureDay(read.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }));
  const site = found.autorita === 'garante_privacy' ? 'del Garante' : 'della Consob';
  return `Il sito ${site} ${why}: questa è ${day ? `la copia letta il ${day}` : 'una copia letta in precedenza'}.`;
}

const KIND_WORDS = { delibera: 'delibera', comunicazione: 'comunicazione', richiamo_attenzione: 'richiamo di attenzione' } as const;

/**
 * A reference read from words, as the search box shows it before the measure is opened: «Garante privacy, provv.
 * n. 112/2023», «Consob, delibera n. 23623». Never a citation: the day and the web document number are the source's,
 * known only once the measure is read, and the label of the convention (`citeMeasure`) is written from them.
 */
export function measureReferenceLabel(ref: MeasureReference): string {
  if (ref.autorita === 'garante_privacy') {
    if (!ref.numero) return `Garante privacy, doc. web n. ${ref.docweb}`;
    if (ref.data) return `Garante privacy, provv. ${formatDateForCitation(ref.data)}, n. ${ref.numero}`;
    return `Garante privacy, provv. n. ${ref.numero}/${ref.anno}`;
  }
  if (!ref.numero) return 'Consob, documento del Bollettino';
  const kind = ref.tipo ? KIND_WORDS[ref.tipo] : 'provv.';
  return `Consob, ${kind}${ref.data ? ` ${formatDateForCitation(ref.data)},` : ''} n. ${ref.numero}`;
}

/**
 * A measure of an authority as the app names it: its key, its page, its citation and its short form
 * (core design 2026-12-12 §3). The values and the wording are the convention's
 * (`conventions/sources/golden.json`, `measures`), which `utils/__tests__/measureLabels.test.ts`
 * asserts; the server (`norms/measures.ts`) and the Python API hold the same. Change the golden
 * file and every copy together.
 */
import { formatDateForCitation } from './dateUtils';
import type { MeasureIdentity, MeasureReference } from '../types/measures';

type Named = Pick<MeasureIdentity, 'autorita' | 'tipo' | 'numero' | 'data' | 'docweb' | 'pagina' | 'genere'>;

const KIND_WORDS: Record<string, string> = {
  delibera: 'delibera',
  comunicazione: 'comunicazione',
  richiamo_attenzione: 'richiamo di attenzione',
};
const GENRE_WORDS: Record<string, string> = {
  avviso: 'avviso', orientamenti: 'orientamenti', comunicazione_congiunta: 'comunicazione congiunta', documento: 'documento',
};

/** `garante_privacy:2023-03-30:112`, `consob:delibera:2025-07-02:23623`; with no number, by what opens it. */
export function measureKey(m: Pick<Named, 'autorita' | 'tipo' | 'numero' | 'data' | 'docweb' | 'pagina'>): string {
  if (!m.numero && typeof m.docweb === 'number') return `${m.autorita}:docweb:${m.docweb}`;
  if (!m.numero && m.pagina) return `${m.autorita}:pagina:${m.pagina}`;
  return [m.autorita, m.tipo, m.data, m.numero].filter(Boolean).join(':');
}

/** The page of a measure, in the address: a number's «/» is written «_», which no number holds. */
export function measurePath(m: Named): string {
  const slash = (value: string) => value.replace(/\//g, '_');
  if (m.autorita === 'garante_privacy') {
    if (!m.numero) return `/provvedimenti/garante-privacy/doc-web/${m.docweb}`;
    return `/provvedimenti/garante-privacy/${m.data}/${m.numero}`;
  }
  if (!m.numero) return `/provvedimenti/consob/pagina/${m.pagina}`;
  const kind = (m.tipo ?? '').replace(/_/g, '-');
  return `/provvedimenti/consob/${kind}/${m.data}/${slash(m.numero)}`;
}

/** The page a reference opens, which resolves the measure at its source (a reference may lack the day). */
export function referencePath(ref: MeasureReference): string {
  const slash = (value: string) => value.replace(/\//g, '_');
  if (ref.autorita === 'garante_privacy') {
    if (!ref.numero && ref.docweb !== undefined) return `/provvedimenti/garante-privacy/doc-web/${ref.docweb}`;
    return `/provvedimenti/garante-privacy/${ref.data ?? ref.anno}/${ref.numero}`;
  }
  if (ref.pagina && !ref.numero) return `/provvedimenti/consob/pagina/${ref.pagina}`;
  const kind = (ref.tipo ?? '').replace(/_/g, '-');
  return `/provvedimenti/consob/${kind}/${slash(ref.numero ?? '')}`;
}

function head(m: Named): string {
  if (m.autorita === 'garante_privacy') return 'Garante privacy, provv.';
  return `Consob, ${m.tipo && KIND_WORDS[m.tipo] ? KIND_WORDS[m.tipo] : 'provv.'}`;
}

/** «Garante privacy, provv. 30 marzo 2023, n. 112 [doc. web n. 9870832]», «Consob, delibera 2 luglio 2025, n. 23623». */
export function citeMeasure(m: Named): string {
  const date = m.data ? formatDateForCitation(m.data) : '';
  if (!m.numero) {
    if (m.autorita === 'consob') return `Consob, ${m.genere && GENRE_WORDS[m.genere] ? GENRE_WORDS[m.genere] : 'documento'}${date ? ` ${date}` : ''}`;
    return `Garante privacy, provv.${date ? ` ${date}` : ''}${typeof m.docweb === 'number' ? ` [doc. web n. ${m.docweb}]` : ''}`;
  }
  const docweb = m.autorita === 'garante_privacy' && typeof m.docweb === 'number' ? ` [doc. web n. ${m.docweb}]` : '';
  return `${head(m)}${date ? ` ${date}` : ''}, n. ${m.numero}${docweb}`;
}

/** «Garante privacy, provv. n. 112/2023», «Consob, comunicazione n. 13/25»: the year is added unless the number ends with it. */
export function shortMeasure(m: Named): string {
  if (!m.numero) {
    if (m.autorita === 'garante_privacy' && typeof m.docweb === 'number') return `Garante privacy, doc. web n. ${m.docweb}`;
    return citeMeasure(m);
  }
  const year = m.data.slice(0, 4);
  const ending = /\/(\d{4}|\d{2})$/.exec(m.numero)?.[1];
  const saysItsYear = m.autorita === 'consob' && m.tipo !== 'delibera' && ending !== undefined && (ending === year || ending === year.slice(2));
  return `${head(m)} n. ${m.numero}${saysItsYear ? '' : `/${year}`}`;
}

const ISO_DAY_IN_PATH = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_IN_PATH = /^\d{4}$/;
const REGISTER_NUMBER = /^[1-9]\d{0,3}$/;
const DELIBERA_NUMBER = /^[1-9]\d{0,5}$/;
const PROTOCOL_NUMBER = /^[A-Z0-9]{1,12}(?:\/[A-Z0-9]{1,12}){0,4}$/;
const DOCWEB_NUMBER = /^[1-9]\d{0,7}$/;
const PAGE_SLUG = /^[a-z0-9][a-z0-9.-]{0,119}(?:\/[a-z0-9.-]{1,120}){0,3}$/;
const KIND_IN_PATH: Record<string, NonNullable<MeasureReference['tipo']>> = {
  delibera: 'delibera', comunicazione: 'comunicazione', 'richiamo-attenzione': 'richiamo_attenzione',
};

/**
 * The reference a measure's address names, read back from `measurePath` and `referencePath` (their forms are the golden
 * file's `path` and `reference_path`); null for any other address. Only the shape is checked here: the route says
 * whether the measure exists. The day sits in the reference as `data`, the bare year as `anno`.
 */
export function parseMeasurePath(pathname: string): MeasureReference | null {
  const parts = pathname.replace(/^\/+|\/+$/g, '').split('/');
  if (parts[0] !== 'provvedimenti') return null;
  const [, authority, ...rest] = parts;
  if (authority === 'garante-privacy') {
    if (rest.length !== 2) return null;
    const [first, second] = rest;
    if (first === 'doc-web') return DOCWEB_NUMBER.test(second) ? { autorita: 'garante_privacy', docweb: Number(second) } : null;
    if (!REGISTER_NUMBER.test(second)) return null;
    if (ISO_DAY_IN_PATH.test(first)) return { autorita: 'garante_privacy', numero: second, data: first };
    return YEAR_IN_PATH.test(first) ? { autorita: 'garante_privacy', numero: second, anno: Number(first) } : null;
  }
  if (authority !== 'consob' || rest.length < 2) return null;
  if (rest[0] === 'pagina') {
    const slug = rest.slice(1).join('/');
    // as the API's `is_slug` and the item schema: at most 200 characters, no segment of dots alone
    const ok = slug.length <= 200 && PAGE_SLUG.test(slug) && !slug.split('/').some((segment) => /^\.+$/.test(segment));
    return ok ? { autorita: 'consob', pagina: slug } : null;
  }
  const tipo = Object.hasOwn(KIND_IN_PATH, rest[0]) ? KIND_IN_PATH[rest[0]] : undefined;
  if (!tipo || rest.length > 3) return null;
  const numero = rest[rest.length - 1].replace(/_/g, '/');
  if (!(tipo === 'delibera' ? DELIBERA_NUMBER : PROTOCOL_NUMBER).test(numero)) return null;
  if (rest.length === 2) return { autorita: 'consob', tipo, numero };
  return ISO_DAY_IN_PATH.test(rest[1]) ? { autorita: 'consob', tipo, numero, data: rest[1] } : null;
}

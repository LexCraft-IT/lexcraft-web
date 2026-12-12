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

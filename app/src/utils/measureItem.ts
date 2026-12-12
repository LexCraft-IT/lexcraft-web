/**
 * The content of a dossier item `provvedimento` (design 2026-12-12 §7): the identity of a measure and what opens it at
 * its source, never its text or its title (the source's title names the persons a measure concerns). The twin of the
 * server's `schemas/measureItem.ts`, whose rules are mirrored here: change both together. Stored and imported content
 * is untrusted, so a key it does not know refuses the whole item.
 */
import { citeMeasure } from './measureLabels';
import type { DossierProvvedimentoData, MeasureAuthority, MeasureDocument } from '../types/measures';

const KEYS = new Set(['autorita', 'tipo', 'numero', 'genere', 'data', 'docweb', 'pagina', 'data_pubblicazione', 'etichetta']);
const AUTHORITIES: readonly string[] = ['garante_privacy', 'consob'];
const CONSOB_KINDS: readonly string[] = ['delibera', 'comunicazione', 'richiamo_attenzione'];
const CONSOB_GENRES: readonly string[] = ['avviso', 'orientamenti', 'comunicazione_congiunta', 'documento'];
const FIRST_YEAR: Record<MeasureAuthority, number> = { garante_privacy: 1997, consob: 1974 };
const MAX_DOCWEB = 99_999_999;
const ISO_DAY = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const REGISTER_NUMBER = /^[1-9]\d{0,3}$/;
const DELIBERA_NUMBER = /^[1-9]\d{0,5}$/;
const PROTOCOL_NUMBER = /^[A-Z0-9]{1,12}(?:\/[A-Z0-9]{1,12}){0,4}$/;
const BOLLETTINO_PAGE = /^[a-z0-9][a-z0-9.-]{0,119}(?:\/[a-z0-9.-]{1,120}){0,3}$/;

function realDay(iso: string, now: Date): boolean {
  if (!ISO_DAY.test(iso)) return false;
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false;
  // not after today in Rome
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(now);
  return iso <= today;
}

/** A measure's citation, recomputed from what the item keeps (source convention D9): the stored `etichetta` is a copy. */
export function provvedimentoCitationOf(data: Omit<DossierProvvedimentoData, 'etichetta'>): string {
  return citeMeasure(data);
}

/** The content of a `provvedimento` item, or null. Mirrors apps/server/src/schemas/measureItem.ts. */
export function parseProvvedimentoContent(data: unknown, now: Date = new Date()): DossierProvvedimentoData | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  if (Object.keys(d).some((k) => !KEYS.has(k))) return null;
  const { autorita, tipo, numero, genere, data: day, docweb, pagina, data_pubblicazione, etichetta } = d;
  if (typeof autorita !== 'string' || !AUTHORITIES.includes(autorita)) return null;
  const authority = autorita as MeasureAuthority;
  if (typeof etichetta !== 'string' || !etichetta.trim() || etichetta.length > 300) return null;
  if (numero !== undefined && (typeof numero !== 'string' || numero.length < 1 || numero.length > 64)) return null;
  if (tipo !== undefined && !(typeof tipo === 'string' && CONSOB_KINDS.includes(tipo))) return null;
  if (genere !== undefined && !(typeof genere === 'string' && CONSOB_GENRES.includes(genere))) return null;
  if (typeof day !== 'string' || !realDay(day, now) || Number(day.slice(0, 4)) < FIRST_YEAR[authority]) return null;
  if (docweb !== undefined && !(typeof docweb === 'number' && Number.isInteger(docweb) && docweb >= 1 && docweb <= MAX_DOCWEB)) return null;
  if (pagina !== undefined && !(typeof pagina === 'string' && pagina.length <= 200 && BOLLETTINO_PAGE.test(pagina)
    && !pagina.split('/').some((segment) => /^\.+$/.test(segment)))) return null;
  if (data_pubblicazione !== undefined
    && !(typeof data_pubblicazione === 'string' && realDay(data_pubblicazione, now) && data_pubblicazione >= day)) return null;
  if (authority === 'garante_privacy') {
    if (tipo !== undefined || pagina !== undefined || data_pubblicazione !== undefined || genere !== undefined) return null;
    if (numero === undefined && docweb === undefined) return null;
  } else {
    if (docweb !== undefined) return null;
    if (numero !== undefined) {
      if (tipo === undefined || genere !== undefined) return null;
    } else if (tipo !== undefined || genere === undefined || pagina === undefined) return null;
  }
  if (numero !== undefined) {
    const pattern = authority === 'garante_privacy' ? REGISTER_NUMBER : tipo === 'delibera' ? DELIBERA_NUMBER : PROTOCOL_NUMBER;
    if (!pattern.test(numero as string)) return null;
  }
  return {
    autorita: authority,
    ...(tipo ? { tipo: tipo as DossierProvvedimentoData['tipo'] } : {}),
    ...(numero ? { numero: numero as string } : {}),
    ...(genere ? { genere: genere as string } : {}),
    data: day,
    ...(docweb ? { docweb: docweb as number } : {}),
    ...(pagina ? { pagina: pagina as string } : {}),
    ...(data_pubblicazione ? { data_pubblicazione: data_pubblicazione as string } : {}),
    etichetta,
  };
}

/**
 * The item a measure's page adds: its identity, the attributes the item schema accepts and the citation computed from
 * those. Null for a measure with no identity (an FAQ: read, never stored, design §4).
 */
export function provvedimentoFromMeasure(
  found: Pick<MeasureDocument, 'autorita' | 'identita' | 'attributi'>,
  now: Date = new Date(),
): DossierProvvedimentoData | null {
  const { identita, attributi } = found;
  if (!identita) return null;
  // a publication day the item schema would refuse (no day, in the future, before the act) is dropped, never the
  // measure: the server's `measureFrom` does the same
  const kept = {
    autorita: identita.autorita,
    ...(identita.tipo ? { tipo: identita.tipo } : {}),
    ...(identita.numero ? { numero: identita.numero } : {}),
    ...(identita.genere ? { genere: identita.genere } : {}),
    data: identita.data,
    // the web document number is the Garante's, an attribute of a numbered measure and the identity of one with none
    ...(identita.autorita === 'garante_privacy' && (identita.docweb ?? attributi.docweb) !== undefined ? { docweb: identita.docweb ?? attributi.docweb } : {}),
    ...(identita.pagina ? { pagina: identita.pagina } : {}),
    ...(identita.autorita === 'consob' && typeof attributi.data_pubblicazione === 'string'
      && realDay(attributi.data_pubblicazione, now) && attributi.data_pubblicazione >= identita.data
      ? { data_pubblicazione: attributi.data_pubblicazione } : {}),
  };
  // what the server would refuse is not offered: no «Aggiunto» followed by a silent 400
  return parseProvvedimentoContent({ ...kept, etichetta: provvedimentoCitationOf(kept) }, now);
}

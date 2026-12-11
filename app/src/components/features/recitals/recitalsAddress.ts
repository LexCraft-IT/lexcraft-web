import type { RecitalAct } from '../../../utils/sources/recital';

/** The page's address for an act: its identity, and the recital to show. Nothing else travels in it. */
export function recitalsPath(act: RecitalAct, number?: string): string {
  const params = new URLSearchParams({ tipo: act.tipo_atto.trim().toLowerCase(), anno: act.data.trim().slice(0, 4), numero: act.numero_atto?.trim() ?? '' });
  if (number) params.set('n', number);
  return `/considerando?${params.toString()}`;
}

/** The act an address names, or null when it names none. */
export function actOfAddress(params: URLSearchParams): RecitalAct | null {
  const tipo = (params.get('tipo') ?? '').trim().toLowerCase();
  const anno = params.get('anno') ?? '';
  const numero = params.get('numero') ?? '';
  if ((tipo !== 'regolamento ue' && tipo !== 'direttiva ue') || !/^\d{4}$/.test(anno) || !/^\d{1,6}$/.test(numero)) return null;
  return { tipo_atto: tipo, data: anno, numero_atto: numero };
}

/** The number a reader typed in the field: «26», «(26)», «cons. 26», «considerando n. 26»; null for other words. */
export function typedRecital(text: string): string | null {
  const match = /^(?:(?:considerando|consid\.?|cons\.?)\s*)?(?:(?:n\.|n°|nr\.)\s*)?\(?0*([1-9]\d{0,3})\)?$/i.exec(text.trim());
  return match ? match[1] : null;
}

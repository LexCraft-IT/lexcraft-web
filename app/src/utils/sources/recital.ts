import type { Norma } from '../../types';
import { citeAct } from './normLabels';

/** The act a recital belongs to: the fields its labels read. */
export type RecitalAct = Pick<Norma, 'tipo_atto' | 'numero_atto' | 'data'>;

/** A regulation or a directive of the Union, the acts whose recitals are numbered; the case as it comes (gotcha 28). */
export function hasRecitals(act: RecitalAct): boolean {
  const type = act.tipo_atto.trim().toLowerCase();
  return (type === 'regolamento ue' || type === 'direttiva ue') && !!act.numero_atto?.trim() && !!act.data?.trim();
}

/** «considerando 26, reg. (UE) 2016/679» (convention golden file, section `recitals`): the word is never shortened. */
export function citeRecital(act: RecitalAct, number: string): string {
  return `considerando ${number}, ${citeAct(act)}`;
}

/** «Considerando 26»: a recital's heading. Never «Art.». */
export function recitalUnitLabel(number: string): string {
  return `Considerando ${number}`;
}

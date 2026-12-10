import type { ContributionsRemoved } from '../../../services/accountService';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What «Togli i miei contributi» did, one line per kind with something done; none when there was nothing. */
export function removedLines(done: ContributionsRemoved): string[] {
  const lines: Array<[number, string]> = [
    [done.glosse.cancellate, count(done.glosse.cancellate, 'discussione cancellata', 'discussioni cancellate')],
    [done.glosse.svuotate, count(done.glosse.svuotate, 'discussione svuotata: restano le risposte degli altri', 'discussioni svuotate: restano le risposte degli altri')],
    [done.risposte.cancellate, count(done.risposte.cancellate, 'risposta o commento cancellato', 'risposte e commenti cancellati')],
    [done.risposte.svuotate, count(done.risposte.svuotate, 'risposta o commento svuotato', 'risposte e commenti svuotati')],
    [done.validazioniForum, count(done.validazioniForum, 'validazione ritirata nel Forum', 'validazioni ritirate nel Forum')],
    [done.schede.cancellate, count(done.schede.cancellate, 'scheda cancellata', 'schede cancellate')],
    [done.schede.senzaNome, count(done.schede.senzaNome, 'scheda rimasta senza il tuo nome', 'schede rimaste senza il tuo nome')],
    [done.schede.ritirate, count(done.schede.ritirate, 'scheda proposta tornata bozza', 'schede proposte tornate bozze')],
    [done.motivazioni, count(done.motivazioni, 'motivazione di voto cancellata', 'motivazioni di voto cancellate')],
  ];
  return lines.filter(([n]) => n > 0).map(([, line]) => line);
}

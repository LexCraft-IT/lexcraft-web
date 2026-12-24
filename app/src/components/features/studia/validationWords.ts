import type { StatoScheda, Validazione } from '../../../types/studia';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The votes against, said as they are: how many ask to improve the card, how many judge it wrong. Empty with none. */
function against({ migliorabili, errate }: Validazione): string[] {
  return [
    ...(migliorabili > 0 ? [plural(migliorabili, 'chiede di migliorarla', 'chiedono di migliorarla')] : []),
    ...(errate > 0 ? [plural(errate, 'la giudica errata', 'la giudicano errata')] : []),
  ];
}

/**
 * The validators' votes on a public card in words, to read beside its state: «1 di 2 validazioni» while it is proposed,
 * «3 favorevoli» once it is validated («Validata · 3 favorevoli»), then the votes against. Null in any other state. The
 * threshold is the server's. Never the community's score, which is said with its own word.
 */
export function validationWords(stato: StatoScheda, validazione: Validazione | null | undefined): string | null {
  if (!validazione) return null;
  const { favorevoli, soglia } = validazione;
  const lead =
    stato === 'PROPOSTA_COMMUNITY' ? `${favorevoli} di ${plural(soglia, 'validazione', 'validazioni')}`
      : stato === 'VALIDATA' ? plural(favorevoli, 'favorevole', 'favorevoli')
        : null;
  return lead && [lead, ...against(validazione)].join(' · ');
}

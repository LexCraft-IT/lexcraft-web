import type { TestoDaAccettare } from '../types/studia';

/**
 * The Community's licence, accepted once per version before a first glossa, reply or comment (T209, core plan C4).
 * The server answers such a write with 409 and the text (`richiedeTesto`); the write is sent again with the accepted
 * version's id. The question is asked by `CommunityLicenceHost`, mounted once in the layout, so every place that writes
 * through `articleDiscussionService` gets it without a dialog of its own.
 */

type Asker = (text: TestoDaAccettare) => Promise<string | null>;
let asker: Asker | null = null;

/** The host registers how it asks; null when it unmounts. */
export function registerLicenceAsker(next: Asker | null) {
  asker = next;
}

/** The text the server asks to accept first, from a write's rejection; null for any other failure. */
export function licenceAsked(error: unknown): TestoDaAccettare | null {
  if (typeof error !== 'object' || error === null) return null;
  const { status, data } = error as { status?: unknown; data?: { richiedeTesto?: TestoDaAccettare } };
  return status === 409 && data?.richiedeTesto?.chiave === 'CONTRIBUTO_COMMUNITY' ? data.richiedeTesto : null;
}

/** The person declined the text: the contribution was not published. */
export const LICENCE_DECLINED = 'Non pubblicato: per scrivere nella Community serve accettare il testo.';

/** The failure a declined write ends in: the code tells the Forum's callers to show these words. */
const declined = () => ({ status: 409, message: LICENCE_DECLINED, data: { error: 'licence_declined' } });

/**
 * Sends a contribution; when the server asks for the licence, shows it and, once accepted, sends it again with the
 * version's id. If the version changed in between (an administrator saved a new one), the new text is asked once more.
 * Declined (or with no host mounted), it fails with the words of `LICENCE_DECLINED`.
 */
export async function withCommunityLicence<T>(send: (accettoTestoId?: string) => Promise<T>): Promise<T> {
  let accettoTestoId: string | undefined;
  for (let round = 0; ; round += 1) {
    try {
      return await send(accettoTestoId);
    } catch (error) {
      const text = licenceAsked(error);
      if (!text || round === 2) throw error;
      const accepted = asker ? await asker(text) : null;
      if (!accepted) throw declined();
      accettoTestoId = accepted;
    }
  }
}

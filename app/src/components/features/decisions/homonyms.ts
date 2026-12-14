/**
 * Several decisions with the same estremi (the C.G.A.R.S.'s «n. 100/2024», a judgment and an order): what they share
 * and what tells them apart, read from their headings (`formatDecisionHeading`, parts joined by « · »). Rifinitura 2:
 * the shared parts are said once above, the parts that differ are what the reader chooses by.
 */
export interface HomonymParts {
  /** The parts every heading has, in order (the court, its section). */
  common: string[];
  /** For each decision, the parts that differ, without its ECLI. */
  differing: string[][];
  /** For each decision, its ECLI when its heading carries one. */
  ecli: Array<string | undefined>;
}

export function splitHomonyms(headings: readonly string[]): HomonymParts {
  const parts = headings.map((heading) => heading.split(' · '));
  // a part every heading has, wherever it stands in it (an ECtHR heading has the parties' name, or not)
  const shared = (part: string) => parts.every((p) => p.includes(part));
  return {
    common: (parts[0] ?? []).filter((part) => shared(part) && !part.startsWith('ECLI')),
    differing: parts.map((p) => p.filter((part) => !shared(part) && !part.startsWith('ECLI'))),
    ecli: parts.map((p) => p.find((part) => part.startsWith('ECLI'))),
  };
}

/** «Due», «Tre»… for the sentence over the choice. */
export function howManyWord(n: number): string {
  return ['Due', 'Tre', 'Quattro', 'Cinque', 'Sei'][n - 2] ?? String(n);
}

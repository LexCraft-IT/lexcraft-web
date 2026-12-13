import type { EventType, WorkRule } from '../../../types/work';

/** The catalogue's own rules (terms of law, and of a judge or a counterparty): the others are the firm's. */
const CATALOGUE = 'lexcraft';

export interface RuleGroup {
  label: string;
  rules: WorkRule[];
}

/**
 * The rules of «Calcolata da un altro evento» in groups (W4: one list of ~30 codes, the firm's own practice mixed with
 * the terms of law): before the starting event and after it, the catalogue's; then the firm's own rules, apart. With a
 * hearing as the start the terms before it come first (a memory, an appearance), otherwise those after it (an appeal
 * from a notice). Each group by its description; an empty group is left out.
 */
export function ruleGroups(rules: readonly WorkRule[], startType: EventType | null): RuleGroup[] {
  const byDescription = (a: WorkRule, b: WorkRule) => a.description.localeCompare(b.description, 'it');
  const catalogue = rules.filter((rule) => rule.origin === CATALOGUE);
  const before = { label: "Prima dell'evento di partenza", rules: catalogue.filter((rule) => rule.direction === 'backward').sort(byDescription) };
  const after = { label: "Dopo l'evento di partenza", rules: catalogue.filter((rule) => rule.direction !== 'backward').sort(byDescription) };
  const firm = { label: 'Regole dello studio', rules: rules.filter((rule) => rule.origin !== CATALOGUE).sort(byDescription) };
  const ordered = startType === 'hearing' ? [before, after, firm] : [after, before, firm];
  return ordered.filter((group) => group.rules.length > 0);
}

/**
 * A rule as the list says it: what it is and where it comes from, never its code (the value keeps it) — unless another
 * rule of `among` reads the same (a rule duplicated with other days, as the catalogue's notes suggest), when its code
 * tells the two apart.
 */
export function ruleLabel(rule: WorkRule, among: readonly WorkRule[] = []): string {
  const textOf = (r: WorkRule) => `${r.description}${r.reference ? ` — ${r.reference}` : ''}`;
  const text = textOf(rule);
  const twin = among.some((other) => other.code !== rule.code && textOf(other) === text);
  return `${text}${twin ? ` (${rule.code})` : ''}${rule.validated ? '' : ' (non convalidata)'}`;
}

import { useWorkRead } from './WorkRegisterRead';
import { readRulesShared } from './workStore';

/**
 * The norm of a rule («art. 171-ter, n. 1, c.p.c.»), for a term the rule computed: `WorkRule.reference`, read once for
 * every row of the page (`readRulesShared`). Null while it is not read, for a rule with no norm written, and for no
 * rule at all (then nothing is asked): the caller says the rule's code in its place.
 */
export function useRuleReference(rule: string | null): string | null {
  const rules = useWorkRead(async () => (rule ? readRulesShared() : []), `rule-reference:${rule ? 'asked' : 'none'}`);
  if (!rule) return null;
  return rules.data?.find((entry) => entry.code === rule)?.reference ?? null;
}

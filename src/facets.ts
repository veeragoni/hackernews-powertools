// Each item lists its values in every group, such as role or topic. One chosen value per group filters the items.
export type Facts = Record<string, string[]>;
export type Filters = Map<string, string>;
export type Rules = [name: string, rule: RegExp][];

export const matching = (rules: Rules, text: string) => rules.filter(([, rule]) => rule.test(text)).map(([name]) => name);

export function matchesFilters(facts: Facts, filters: Filters, except?: string) {
  return [...filters].every(([facet, value]) => facet === except || facts[facet].includes(value));
}

// total counts every loaded item. count applies the filters chosen in the other groups.
export function facetCounts(all: Facts[], facet: string, filters: Filters) {
  const counts = new Map<string, { total: number; count: number }>();
  for (const facts of all) {
    const matches = matchesFilters(facts, filters, facet);
    for (const value of facts[facet]) {
      const entry = counts.get(value) || { total: 0, count: 0 };
      entry.total++;
      if (matches) entry.count++;
      counts.set(value, entry);
    }
  }
  return [...counts].map(([value, entry]) => ({ value, ...entry })).sort((a, b) => b.total - a.total);
}

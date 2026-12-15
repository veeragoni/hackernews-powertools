import { type Facts, type Filters, facetCounts, matchesFilters } from './facets.js';
import { element } from './hn.js';

export type Count = ReturnType<typeof facetCounts>[number];
export const plural = (count: number, noun: string, many = noun + 's') => count.toLocaleString() + ' ' + (count === 1 ? noun : many);

// Charts whose bars filter the items they count.
export function insights(noun: string, many: string, repaint: () => void) {
  const filters: Filters = new Map();
  let facts: Facts[] = [];
  const root = element('div');
  root.className = 'hnt-insights';
  const clear = element('button', 'Clear filters');
  clear.type = 'button';
  clear.className = 'hnt-insights-clear';
  const groups = element('div');
  groups.className = 'hnt-insight-groups';
  root.append(clear, groups);
  clear.addEventListener('click', () => {
    filters.clear();
    repaint();
    groups.querySelector('button')?.focus({ preventScroll: true });
  });

  const counts = (facet: string) => facetCounts(facts, facet, filters);
  const largest = (entries: Count[]) => Math.max(1, ...entries.map(({ total }) => total));

  function option(facet: string, { value, count }: Count, className: string, name = value) {
    const button = element('button');
    button.type = 'button';
    button.className = className;
    button.dataset.facet = facet;
    button.dataset.value = value;
    const selected = filters.get(facet) === value;
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute('aria-label', name + ': ' + plural(count, noun, many));
    button.title = name + ' · ' + plural(count, noun, many);
    button.disabled = !count && !selected;
    button.addEventListener('click', () => {
      if (selected) filters.delete(facet);
      else filters.set(facet, value);
      repaint();
    });
    return button;
  }

  return {
    root, filters, counts,
    matches: (item: Facts) => matchesFilters(item, filters),
    chosen: () => [...filters.values()].join(' · '),
    update(next: Facts[]) {
      facts = next;
      for (const [facet, value] of filters) {
        if (!facts.some(item => item[facet].includes(value))) filters.delete(facet);
      }
    },
    group(title: string, content: HTMLElement, note?: string) {
      const section = element('section');
      section.append(element('h3', title), content);
      if (note) section.append(element('p', note));
      return section;
    },
    bars(facet: string, entries = counts(facet)) {
      const list = element('div');
      const most = largest(entries);
      for (const entry of entries) {
        const button = option(facet, entry, 'hnt-insight-bar');
        const track = element('span');
        track.className = 'hnt-guide-track';
        const bar = element('span');
        bar.style.width = 100 * entry.count / most + '%';
        track.append(bar);
        button.append(element('span', entry.value), track, element('b', String(entry.count)));
        list.append(button);
      }
      return list;
    },
    columns(facet: string, order: string[], describe: (value: string) => string) {
      const chart = element('div');
      chart.className = 'hnt-insight-columns';
      chart.style.gridTemplateColumns = `repeat(${order.length}, minmax(0, 1fr))`;
      const entries = counts(facet);
      const most = largest(entries);
      for (const value of order) {
        const entry = entries.find(count => count.value === value) || { value, count: 0, total: 0 };
        const button = option(facet, entry, 'hnt-insight-column', describe(value));
        const bar = element('i');
        bar.style.height = 48 * entry.count / most + 'px';
        button.append(element('b', String(entry.count)), bar, element('span', value));
        chart.append(button);
      }
      return chart;
    },
    chips(facet: string, entries: Count[], describe = (value: string) => value) {
      const list = element('div');
      list.className = 'hnt-insight-chips';
      const most = largest(entries);
      for (const entry of entries) {
        const button = option(facet, entry, 'hnt-insight-chip', describe(entry.value));
        button.style.setProperty('--tint', 6 + 30 * entry.count / most + '%');
        button.append(element('span', entry.value), element('b', String(entry.count)));
        list.append(button);
      }
      return list;
    },
    show(sections: HTMLElement[]) {
      clear.hidden = !filters.size;
      const focused = groups.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : undefined;
      const { facet, value } = focused || {};
      groups.replaceChildren(...sections);
      if (facet) {
        [...groups.querySelectorAll('button')].find(button => button.dataset.facet === facet && button.dataset.value === value)
          ?.focus({ preventScroll: true });
      }
    },
  };
}

export function showRows(items: { nativeRows: HTMLTableRowElement[] }[], visible: (index: number) => boolean = () => true) {
  items.forEach((item, index) => {
    for (const row of item.nativeRows) row.hidden = !visible(index);
  });
}

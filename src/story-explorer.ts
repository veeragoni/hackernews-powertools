import { element } from './hn.js';
import { storyGraph } from './story-graph.js';
import { choices, settings } from './settings.js';

interface ExplorerStory {
  title: string;
  url: URL;
  author: string;
  kind: string;
  points: number;
  comments: number;
  anchor: HTMLAnchorElement;
}

export function storyExplorer<T extends ExplorerStory>(stories: T[], rows: HTMLElement, update: (matches: T[]) => void) {
  const rail = element('details');
  rail.className = 'filters';
  const narrow = matchMedia('(max-width: 860px)');
  rail.open = !narrow.matches;
  narrow.addEventListener('change', () => { rail.open = !narrow.matches; });
  rail.append(element('summary', 'Filters'));
  const form = element('form');
  form.addEventListener('submit', event => event.preventDefault());
  rail.append(form);

  function group(title: string, name: string, options: [string, string, number?][]) {
    const fieldset = element('fieldset');
    fieldset.append(element('legend', title));
    for (const [value, label, count] of options) {
      const row = element('label');
      const radio = element('input');
      radio.type = 'radio';
      radio.name = name;
      radio.value = value;
      radio.defaultChecked = value === '';
      row.append(radio, element('span', label));
      if (count !== undefined) row.append(element('small', String(count)));
      fieldset.append(row);
    }
    form.append(fieldset);
  }
  group('Story type', 'kind', [
    ['', 'All stories', stories.length],
    ...['Article', 'Ask HN', 'Show HN', 'Job'].map((kind): [string, string, number] =>
      [kind, kind, stories.filter(story => story.kind === kind).length]),
  ]);
  group('Comments', 'minimum', [['', 'Any count'], ['1', 'At least 1'], ['25', '25 or more'], ['100', '100 or more']]);
  const domainLabel = element('label', 'Source');
  domainLabel.className = 'source-filter';
  const domain = element('select');
  domain.add(new Option('All domains', ''));
  const hostname = (story: T) => story.url.hostname.replace(/^www\./, '');
  for (const site of [...new Set(stories.map(hostname))].sort()) domain.add(new Option(site, site));
  domainLabel.append(domain);
  form.append(domainLabel);

  const clear = element('button', 'Clear filters');
  clear.type = 'button';
  clear.className = 'clear-filters';
  form.append(clear);

  const toolbar = element('div');
  toolbar.className = 'explorer-toolbar';
  const search = element('input');
  search.type = 'search';
  search.title = 'Search this page by title, domain or author';
  search.placeholder = 'Search this page…';
  search.setAttribute('aria-label', 'Search stories by title, domain or author');
  const sort = element('select');
  sort.setAttribute('aria-label', 'Sort stories');
  for (const [value, label] of choices.explorerSort) sort.add(new Option(label, value));
  const views = element('div');
  views.className = 'explorer-views';
  views.setAttribute('role', 'group');
  views.setAttribute('aria-label', 'Explorer view');
  let view = 'cards';
  let focusedGroup = '';
  for (const [value, label] of choices.explorerView) {
    const button = element('button', label);
    button.type = 'button';
    button.value = value;
    button.addEventListener('click', () => {
      view = value;
      focusedGroup = '';
      apply();
    });
    views.append(button);
  }
  const graphTools = element('div');
  graphTools.className = 'graph-tools';
  const relationLabel = element('label', 'Connect stories by ');
  const relation = element('select');
  for (const [value, text] of choices.graphRelation) relation.add(new Option(text, value));
  relationLabel.append(relation);
  const resetGroup = element('button', 'Show all groups');
  resetGroup.type = 'button';
  resetGroup.addEventListener('click', () => {
    focusedGroup = '';
    apply();
    relation.focus();
  });
  graphTools.append(relationLabel, resetGroup);
  toolbar.append(search, sort, views, graphTools);

  function apply() {
    const fields = new FormData(form);
    const kind = fields.get('kind');
    const minimum = Number(fields.get('minimum'));
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = stories.filter(story => {
      const text = [story.title, hostname(story), story.author].join(' ').toLowerCase();
      return (!kind || story.kind === kind) && story.comments >= minimum &&
        (!domain.value || hostname(story) === domain.value) && terms.every(term => text.includes(term));
    });
    if (sort.value === 'points') matches.sort((a, b) => b.points - a.points);
    if (sort.value === 'comments') matches.sort((a, b) => b.comments - a.comments);
    clear.disabled = !(kind || minimum || domain.value || terms.length);
    for (const button of views.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === view));
    }
    const graph = view === 'graph';
    graphTools.hidden = !graph;
    resetGroup.hidden = !focusedGroup;
    rows.classList.toggle('story-graph', graph);
    if (graph) {
      const result = storyGraph(matches, relation.value, focusedGroup, name => {
        const oldName = focusedGroup;
        focusedGroup = name;
        apply();
        rows.querySelector<HTMLElement>('[data-group="' + CSS.escape(name || oldName) + '"]')?.focus();
      });
      rows.replaceChildren(...(result.ordered.length ? [result.graph] : []));
      update(result.ordered);
    } else {
      rows.replaceChildren(...matches.map(story => story.anchor));
      update(matches);
    }
  }
  function refilter() {
    focusedGroup = '';
    apply();
  }
  form.addEventListener('change', refilter);
  search.addEventListener('input', refilter);
  relation.addEventListener('change', refilter);
  sort.addEventListener('change', apply);
  clear.addEventListener('click', () => {
    form.reset();
    search.value = '';
    refilter();
    search.focus();
  });
  let defaultSort: string;
  let defaultView: string;
  let defaultRelation: string;
  return { rail, toolbar, search, refresh() {
    if (defaultView !== settings.explorerView || defaultRelation !== settings.graphRelation) {
      defaultView = settings.explorerView;
      defaultRelation = settings.graphRelation;
      view = defaultView;
      relation.value = defaultRelation;
      focusedGroup = '';
    }
    if (defaultSort !== settings.explorerSort) {
      defaultSort = settings.explorerSort;
      sort.value = defaultSort;
    }
    apply();
  } };
}

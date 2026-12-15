import { chooseView } from './hn-lists.js';
import { explorerPages } from './explorer-pages.js';
import { storyTypeFeeds } from './explorer-sections.js';
import { storyTitle } from './story-listing.js';
import { element } from './hn.js';
import { storyGroupName, storyGraph } from './story-graph.js';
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

export function renderStoryRows(rows: HTMLElement, matches: { anchor: HTMLAnchorElement }[]) {
  // Keep the cards already in rank order mounted when the longer batch arrives.
  let next = rows.firstElementChild;
  for (const { anchor } of matches) {
    if (next === anchor) next = next.nextElementSibling;
    else rows.insertBefore(anchor, next);
  }
  while (next) {
    const stale = next;
    next = next.nextElementSibling;
    stale.remove();
  }
}

export function storyExplorer<T extends ExplorerStory>(stories: T[], rows: HTMLElement, update: (matches: T[]) => void,
  signal: AbortSignal, navigate: (path: string) => void) {
  const rail = element('details');
  rail.className = 'filters';
  const narrow = matchMedia('(max-width: 860px)');
  rail.open = !narrow.matches;
  narrow.addEventListener('change', () => { rail.open = !narrow.matches; }, { signal });
  rail.append(element('summary', 'Filters'));
  const form = element('form');
  form.addEventListener('submit', event => event.preventDefault());
  rail.append(form);

  function group(title: string, name: string, options: [string, string][]) {
    const fieldset = element('fieldset');
    fieldset.append(element('legend', title));
    const controls = options.map(([value, label]) => {
      const row = element('label');
      const radio = element('input');
      radio.type = 'radio';
      radio.name = name;
      radio.value = value;
      radio.defaultChecked = value === '';
      const count = element('small');
      row.append(radio, element('span', label), count);
      fieldset.append(row);
      return { radio, count };
    });
    form.append(fieldset);
    return controls;
  }
  const kinds = ['', 'Article', 'Ask HN', 'Show HN', 'Job'];
  const kindFilter = group('Story type', 'kind', kinds.map(kind => [kind, kind || 'All stories']));
  const activeKind = [...storyTypeFeeds].find(([, feed]) => feed.path === location.pathname)?.[0] || '';
  const feedCounts = kindFilter.flatMap(({ radio, count }) => {
    radio.defaultChecked = radio.value === activeKind;
    const feed = storyTypeFeeds.get(radio.value);
    if (!feed || feed.path === location.pathname) return [];
    radio.parentElement!.title = 'Open the ' + feed.label + ' feed';
    const href = new URL(feed.path, location.origin).href;
    const load = explorerPages([], href,
      (rows, url) => rows.filter(row => storyTitle(row, url)).map(row => ({ id: row.id })),
      (batch, _next, state) => {
        count.textContent = state === 'ready' ? String(batch.length) : state === 'loading' ? '…' : '—';
        count.title = state === 'ready' ? 'Stories in the ' + feed.label + ' feed' :
          state === 'loading' ? 'Counting stories…' : 'Count unavailable';
      }, href);
    return [{ feed, load }];
  });
  function refreshFeedCounts() {
    const enabled = settings.layout === 'explorer' && rail.open && rail.isConnected;
    for (const { feed, load } of feedCounts) load(enabled ? Number(settings[feed.key] || settings.explorerCount) : 0);
  }
  rail.addEventListener('toggle', refreshFeedCounts, { signal });
  signal.addEventListener('abort', () => { for (const { load } of feedCounts) load(0); }, { once: true });
  const commentFilter = group('Comments', 'minimum', [['', 'Any count'], ['1', 'At least 1'], ['25', '25 or more'], ['100', '100 or more']]);
  const domainLabel = element('label', 'Source');
  domainLabel.className = 'source-filter';
  const domain = element('select');
  domain.add(new Option('All domains', ''));
  const hostname = (story: T) => story.url.hostname.replace(/^www\./, '');
  function setStories(next: T[]) {
    stories = next;
    const selected = domain.value;
    domain.replaceChildren(new Option('All domains', ''));
    const sites = [...new Set(stories.map(hostname))].sort();
    for (const site of sites) domain.add(new Option(site, site));
    if (sites.includes(selected)) domain.value = selected;
    apply();
  }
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
      chooseView({ layout: 'explorer', explorerView: value });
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

  let selectedKind = activeKind;
  function apply() {
    const fields = new FormData(form);
    const kind = selectedKind;
    const minimum = Number(fields.get('minimum'));
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const candidates = stories.filter(story => {
      const text = [story.title, hostname(story), story.author].join(' ').toLowerCase();
      return (!focusedGroup || storyGroupName(story, relation.value) === focusedGroup) &&
        (!domain.value || hostname(story) === domain.value) && terms.every(term => text.includes(term));
    });
    const byComments = candidates.filter(story => story.comments >= minimum);
    const byKind = candidates.filter(story => !kind || kind === activeKind || story.kind === kind);
    for (const { radio, count } of kindFilter) {
      if (storyTypeFeeds.has(radio.value) && radio.value !== activeKind) continue;
      const n = radio.value && radio.value !== activeKind ? byComments.filter(story => story.kind === radio.value).length : byComments.length;
      count.textContent = String(n);
      radio.disabled = !!radio.value && !radio.checked && !n;
    }
    for (const { radio, count } of commentFilter) {
      const n = byKind.filter(story => story.comments >= Number(radio.value)).length;
      count.textContent = String(n);
      radio.disabled = !!radio.value && !radio.checked && !n;
    }
    const matches = byKind.filter(story => story.comments >= minimum);
    if (sort.value === 'points') matches.sort((a, b) => b.points - a.points);
    if (sort.value === 'comments') matches.sort((a, b) => b.comments - a.comments);
    clear.disabled = !(kind !== activeKind || minimum || domain.value || terms.length || focusedGroup);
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
      renderStoryRows(rows, matches);
      update(matches);
    }
  }
  function refilter() {
    focusedGroup = '';
    apply();
  }
  form.addEventListener('change', event => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.name === 'kind') {
      const feed = storyTypeFeeds.get(input.value);
      if (feed && feed.path !== location.pathname) {
        navigate(feed.path);
        return;
      }
      selectedKind = input.value;
      navigate(location.pathname + location.search);
    }
    apply();
  });
  search.addEventListener('input', refilter);
  relation.addEventListener('change', refilter);
  sort.addEventListener('change', apply);
  clear.addEventListener('click', () => {
    selectedKind = activeKind;
    navigate(location.pathname + location.search);
    form.reset();
    search.value = '';
    refilter();
    search.focus();
  });
  let defaultSort: string;
  let defaultView: string;
  let defaultRelation: string;
  function pending(url?: URL) {
    const destination = kindFilter.find(({ radio }) => url && storyTypeFeeds.get(radio.value)?.path === url.pathname);
    (destination || kindFilter.find(({ radio }) => radio.value === selectedKind)!).radio.checked = true;
    rows.setAttribute('aria-busy', String(Boolean(url)));
  }
  return { rail, toolbar, search, setStories, pending, refreshFeedCounts, refresh() {
    refreshFeedCounts();
    if (defaultView !== settings.explorerView) {
      defaultView = view = settings.explorerView;
      focusedGroup = '';
    }
    if (defaultRelation !== settings.graphRelation) {
      relation.value = defaultRelation = settings.graphRelation;
      focusedGroup = '';
    }
    if (defaultSort !== settings.explorerSort) {
      defaultSort = settings.explorerSort;
      sort.value = defaultSort;
    }
    apply();
  } };
}

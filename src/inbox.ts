import { discussionGuide, postingTime } from './discussion-guide.js';
import { jobsGuide } from './jobs-guide.js';
import { nativeStoryList, nativeStoryRows } from './native-story-list.js';
import { explorerSection } from './explorer-sections.js';
import { explorerPages } from './explorer-pages.js';
import { element, link, profileLink } from './hn.js';
import { updateFavicon } from './favicons.js';
import { settings } from './settings.js';
import { renderStoryRows, storyExplorer } from './story-explorer.js';
import { inboxDivider } from './inbox-divider.js';
import { type StoryListing, storyTitle } from './story-listing.js';
import { setupInboxShortcuts } from './inbox-shortcuts.js';
import explorerCSS from './story-explorer.css';
import inboxCSS from './inbox.css';
import shortcutHelpCSS from './shortcut-help.css';
import faviconCSS from './favicon.css';

function labeled<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = element(tag, text);
  node.className = className;
  return node;
}

function parseStories(rows: HTMLTableRowElement[], page: URL) {
  return rows.flatMap(row => {
    const entry = storyTitle(row, page);
    if (!entry) return [];
    const { title, url } = entry;
    const meta = row.nextElementSibling?.querySelector('.subtext');
    const anchor = link('', '/item?id=' + row.id);
    anchor.className = 'story-row';
    const source = labeled('span', 'story-source', url.hostname.replace(/^www\./, ''));
    const counts = [...(meta?.querySelectorAll('a') || [])].find(a => /comments?$|^discuss$/i.test(a.textContent.trim()));
    const detail = [meta?.querySelector('.score'), counts, meta?.querySelector('.age')]
      .filter(Boolean).map(node => node!.textContent.trim()).join(' · ');
    const headline = labeled('span', 'story-title', title.textContent.trim());
    anchor.append(source, headline, labeled('span', 'story-meta', detail));
    const name = title.textContent.trim();
    const author = meta?.querySelector(profileLink)?.textContent.trim() || '';
    // HN job rows have an age link but no vote cell or submission byline.
    const job = page.pathname === '/jobs' || (meta?.querySelector('.age') && !author && !counts &&
      !meta.querySelector('.score, .subline') && !row.querySelector('.votelinks'));
    const kind = job ? 'Job' : /^Ask HN:/i.test(name) ? 'Ask HN' : /^Show HN:/i.test(name) ? 'Show HN' : 'Article';
    const points = parseInt(meta?.querySelector('.score')?.textContent || '0', 10);
    const comments = parseInt(counts?.textContent.replaceAll(',', '') || '0', 10) || 0;
    const postedAt = postingTime(meta?.querySelector('.age')?.getAttribute('title') ?? null);
    const category = labeled('small', 'story-kind', kind);
    category.dataset.kind = kind;
    source.append(category);
    return [{ id: row.id, nativeRows: nativeStoryRows(row), nativeTitle: title, postedAt, anchor, headline, title: name, url, author, kind, points, comments }];
  });
}

export function setupInbox({ rows, table, paging, section }: StoryListing, updateReader: (frame: HTMLIFrameElement) => void,
  signal: AbortSignal, navigate: (path: string) => void, bindPreviews: (rows: HTMLTableRowElement[]) => void) {
  const host = element('section');
  host.id = 'hnt-inbox';
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(inboxCSS + explorerCSS + faviconCSS + shortcutHelpCSS);
  const custom = new CSSStyleSheet();
  shadow.adoptedStyleSheets = [sheet, custom];

  const inbox = labeled('div', 'inbox');
  const list = labeled('nav', 'story-list');
  list.id = 'story-list';
  list.setAttribute('aria-label', 'Story inbox');
  const heading = labeled('header', 'list-header');
  const storyRows = labeled('div', 'story-rows');
  list.append(heading, storyRows);

  const pane = labeled('section', 'discussion');
  pane.setAttribute('aria-label', 'Selected discussion');
  const toolbar = labeled('header', 'discussion-header');
  const back = labeled('button', 'back', '← Stories');
  const standalone = link('Open in new tab ↗', '');
  standalone.target = '_blank';
  standalone.rel = 'noopener';
  toolbar.append(back, labeled('span', 'discussion-label', 'Discussion'), standalone);
  const status = labeled('p', 'status');
  status.setAttribute('role', 'status');
  pane.append(toolbar, status);
  const splitter = inboxDivider(inbox);
  inbox.append(list, splitter.divider, pane);
  const shell = element('div');
  shadow.append(shell);
  shell.append(inbox);

  const stories = parseStories(rows, new URL(location.href));
  if (!stories.length) return;
  const title = element('h2', 'Story inbox');
  const total = element('span');
  total.setAttribute('role', 'status');
  heading.append(title, total);
  list.append(paging.pager);

  const narrow = matchMedia('(max-width: 860px)');
  let active: HTMLAnchorElement | undefined;
  let frame: HTMLIFrameElement | undefined;
  let batch = stories;
  const renderNative = nativeStoryList(stories);
  const refreshGuide = (section.path === '/jobs' ? jobsGuide : discussionGuide)(table, signal);
  let visible = stories;
  let opening = '';
  function updateTotal() {
    total.textContent = opening || visible.length + ' of ' + batch.length + ' stories';
  }
  const empty = labeled('p', 'empty-results', 'No stories match these filters.');
  const explorer = storyExplorer(stories, storyRows, matches => {
    visible = matches;
    if (!matches.length) storyRows.append(empty);
    updateTotal();
    if (active && !matches.some(story => story.anchor === active)) {
      inbox.classList.remove('reading');
      inbox.classList.add('list-only');
    }
  }, signal, navigate);
  const loadStatus = element('span');
  loadStatus.setAttribute('role', 'status');
  const retry = element('button', 'Retry');
  retry.type = 'button';
  retry.hidden = true;
  paging.pager.append(loadStatus, retry);
  function renderBatch() {
    if (settings.layout === 'classic') return;
    if (settings.layout === 'explorer') {
      const focused = shadow.activeElement;
      explorer.setStories(batch);
      if (focused instanceof HTMLAnchorElement && storyRows.contains(focused)) focused.focus({ preventScroll: true });
    } else {
      visible = batch;
      storyRows.classList.remove('story-graph');
      renderStoryRows(storyRows, batch);
      total.textContent = batch.length + ' stories';
    }
    for (const story of batch) updateFavicon(story.headline, story.url);
  }
  const loadStories = explorerPages(stories, paging.nativeNext, parseStories, (loaded, next, state) => {
    batch = loaded;
    renderNative(batch);
    refreshGuide(batch);
    bindPreviews(batch.map(story => story.nativeRows[0]));
    for (const story of batch) updateFavicon(story.nativeTitle, story.url);
    renderBatch();
    paging.setNext(next);
    loadStatus.textContent = state === 'failed' ? 'Could not load more stories.' : state === 'loading' ? 'Loading more stories…' : '';
    retry.hidden = state !== 'failed';
  });
  const desiredCount = () => Number(settings[section.key] || settings.explorerCount);
  retry.addEventListener('click', () => loadStories(desiredCount(), true));
  explorer.search.addEventListener('keydown', event => {
    if (settings.inboxKeys && event.key === 'ArrowDown' && visible.length && !event.isComposing) {
      event.preventDefault();
      visible[0].anchor.focus();
    }
  });
  shell.prepend(explorer.rail);
  heading.after(explorer.toolbar);
  function returnToList() {
    inbox.classList.remove('reading');
    inbox.classList.add('list-only');
    (visible.find(story => story.anchor === active)?.anchor || visible[0]?.anchor || explorer.search).focus();
  }

  const shortcuts = setupInboxShortcuts(host, shadow, {
    move(step, keepReading) {
      if (!visible.length) return;
      const focused = visible.findIndex(story => story.anchor === shadow.activeElement);
      const current = focused >= 0 ? focused : visible.findIndex(story => story.anchor === active);
      const story = visible[Math.max(0, Math.min(visible.length - 1, current + step))];
      if (settings.layout === 'explorer' && !inbox.classList.contains('reading')) {
        story.anchor.focus();
        return;
      }
      select(story, keepReading || narrow.matches);
      if (!keepReading && !narrow.matches) story.anchor.focus({ preventScroll: true });
      story.anchor.scrollIntoView({ block: 'nearest' });
    },
    read(row) {
      const story = visible.find(story => story.anchor === (row || active)) || visible[0];
      if (story) select(story, true);
    },
    returnToList,
    search() {
      if (narrow.matches) returnToList();
      explorer.search.focus();
    },
    page: paging.go,
  }, signal);
  heading.insertBefore(shortcuts.trigger, heading.lastChild);
  toolbar.insertBefore(shortcuts.discussionControls, standalone);

  function select(story: typeof stories[number], focusReader = false) {
    inbox.classList.remove('list-only');
    inbox.classList.add('reading');
    if (active === story.anchor && frame) {
      if (focusReader) frame.focus();
      return;
    }
    active?.removeAttribute('aria-current');
    active = story.anchor;
    active.setAttribute('aria-current', 'true');
    standalone.href = active.href;
    status.hidden = false;
    status.textContent = 'Loading discussion…';
    frame?.remove();
    const next = element('iframe');
    next.title = story.title + ' — Hacker News discussion';
    next.name = 'hnt-inbox-discussion';
    next.src = active.href;
    next.addEventListener('load', () => {
      if (next !== frame) return;
      const doc = next.contentDocument;
      if (!doc?.querySelector('#hnmain')) {
        status.textContent = 'This page could not be displayed here. Open it in a new tab.';
        status.hidden = false;
        return;
      }
      updateReader(next);
      status.hidden = true;
      standalone.href = doc.URL;
      shortcuts.listenIn(doc);
      // Keep article links usable when their publishers disallow embedding.
      for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
        if (!a.closest('.hnt-shared-links') && a.origin !== location.origin && ['http:', 'https:'].includes(a.protocol)) {
          a.target = '_blank';
          a.relList.add('noopener');
        }
      }
    });
    frame = next;
    pane.append(next);
    if (focusReader) next.focus();
  }

  storyRows.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a.story-row') : null;
    const story = anchor && visible.find(candidate => candidate.anchor === anchor);
    if (!story) return;
    event.preventDefault();
    select(story);
    if (narrow.matches) back.focus();
  });
  back.addEventListener('click', returnToList);
  narrow.addEventListener('change', () => {
    if (host.isConnected && settings.layout === 'inbox' && !narrow.matches && !frame && batch.length) select(batch[0]);
  }, { signal });
  signal.addEventListener('abort', () => { loadStories(0); host.remove(); }, { once: true });

  let previousLayout = '';
  function refresh(preview = false) {
    const isExplorer = settings.layout === 'explorer';
    const changed = previousLayout !== settings.layout;
    previousLayout = settings.layout;
    const enabled = settings.layout !== 'classic';
    shortcuts.refresh();
    document.documentElement.classList.toggle('hnt-inbox-page', enabled);
    table.classList.toggle('hnt-original-list', enabled);
    host.hidden = !enabled;
    if (changed) {
      if (!isExplorer) explorer.refreshFeedCounts();
      (enabled ? paging.pager : paging.nativeMore.parentElement!).append(loadStatus, retry);
    }
    const previousBatch = batch;
    loadStories(desiredCount());
    if (previousBatch === batch) {
      refreshGuide(batch);
      if (changed) renderBatch();
    }
    if (!enabled) {
      // Detaching a live iframe would discard its discussion and any unsent chat on Cancel.
      if (preview) return;
      frame?.remove();
      frame = undefined;
      host.remove();
      return;
    }
    if (!host.isConnected) {
      table.before(host);
      inbox.classList.remove('reading');
    }
    shell.classList.toggle('explorer', isExplorer);
    explorer.rail.hidden = explorer.toolbar.hidden = !isExplorer;
    title.textContent = isExplorer ? (section.path === '/ask' ? 'Ask HN' : section.path === '/show' ? 'Show HN' : section.path === '/jobs' ? 'Jobs' : 'Stories') : 'Story inbox';
    list.setAttribute('aria-label', isExplorer ? 'Story explorer' : 'Story inbox');
    if (isExplorer) {
      if (changed) {
        inbox.classList.remove('reading');
        inbox.classList.add('list-only');
      }
      explorer.refresh();
    } else {
      if (changed) {
        inbox.classList.remove('list-only');
        if (frame && !narrow.matches) inbox.classList.add('reading');
      }
      total.textContent = batch.length + ' stories';
    }
    custom.replaceSync(settings.inboxCSS);
    splitter.refresh();
    host.style.setProperty('--row-padding', settings.inboxDensity === 'compact' ? '7px' : '13px');
    for (const story of batch) updateFavicon(story.headline, story.url);
    if (!isExplorer && !narrow.matches && !frame && batch.length) select(batch.find(story => active === story.anchor) || batch[0]);
  }
  function pending(url?: URL) {
    opening = url ? 'Opening ' + (explorerSection(url.pathname)?.label || 'feed') + '…' : '';
    updateTotal();
    explorer.pending(url);
  }
  return { refresh, pending };
}

import { element, link, profileLink } from './hn.js';
import { updateFavicon } from './favicons.js';
import { settings } from './settings.js';
import { storyExplorer } from './story-explorer.js';
import { inboxDivider } from './inbox-divider.js';
import type { StoryListing } from './story-listing.js';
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

export function setupInbox({ rows, table, paging }: StoryListing, updateReader: (frame: HTMLIFrameElement) => void) {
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

  const stories = rows.flatMap(row => {
    const title = row.querySelector<HTMLAnchorElement>('.titleline > a[href]');
    if (!title || !/^\d+$/.test(row.id)) return [];
    const meta = row.nextElementSibling?.querySelector('.subtext');
    const anchor = link('', '/item?id=' + row.id);
    anchor.className = 'story-row';
    const source = labeled('span', 'story-source', title.hostname.replace(/^www\./, ''));
    const counts = [...(meta?.querySelectorAll('a') || [])].find(a => /comments?$|^discuss$/i.test(a.textContent.trim()));
    const detail = [meta?.querySelector('.score'), counts, meta?.querySelector('.age')]
      .filter(Boolean).map(node => node!.textContent.trim()).join(' · ');
    const headline = labeled('span', 'story-title', title.textContent.trim());
    anchor.append(source, headline, labeled('span', 'story-meta', detail));
    storyRows.append(anchor);
    const name = title.textContent.trim();
    const author = meta?.querySelector(profileLink)?.textContent.trim() || '';
    const kind = /^Ask HN:/i.test(name) ? 'Ask HN' : /^Show HN:/i.test(name) ? 'Show HN' :
      location.pathname === '/jobs' || (!author && !meta?.querySelector('.score')) ? 'Job' : 'Article';
    const points = parseInt(meta?.querySelector('.score')?.textContent || '0', 10);
    const comments = parseInt(counts?.textContent.replaceAll(',', '') || '0', 10) || 0;
    const category = labeled('small', 'story-kind', kind);
    category.dataset.kind = kind;
    source.append(category);
    return [{ anchor, headline, title: name, url: new URL(title.href), author, kind, points, comments }];
  });
  if (!stories.length) return;
  const title = element('h2', 'Story inbox');
  const total = element('span');
  total.setAttribute('role', 'status');
  heading.append(title, total);
  list.append(paging.pager);

  const narrow = matchMedia('(max-width: 860px)');
  let active: HTMLAnchorElement | undefined;
  let frame: HTMLIFrameElement | undefined;
  let visible = stories;
  const empty = labeled('p', 'empty-results', 'No stories match these filters.');
  const explorer = storyExplorer(stories, storyRows, matches => {
    visible = matches;
    if (!matches.length) storyRows.append(empty);
    total.textContent = matches.length + ' of ' + stories.length + ' stories';
    if (active && !matches.some(story => story.anchor === active)) {
      inbox.classList.remove('reading');
      inbox.classList.add('list-only');
    }
  });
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
  });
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

  for (const story of stories) {
    story.anchor.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(story);
      if (narrow.matches) back.focus();
    });
  }
  back.addEventListener('click', returnToList);
  narrow.addEventListener('change', () => {
    if (host.isConnected && settings.layout === 'inbox' && !narrow.matches && !frame) select(stories[0]);
  });

  let previousLayout = '';
  return (preview = false) => {
    const isExplorer = settings.layout === 'explorer';
    const changed = previousLayout !== settings.layout;
    previousLayout = settings.layout;
    const enabled = settings.layout !== 'classic';
    shortcuts.refresh();
    document.documentElement.classList.toggle('hnt-inbox-page', enabled);
    table.classList.toggle('hnt-original-list', enabled);
    host.hidden = !enabled;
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
    title.textContent = isExplorer ? 'Stories' : 'Story inbox';
    list.setAttribute('aria-label', isExplorer ? 'Story explorer' : 'Story inbox');
    if (isExplorer) {
      if (changed) {
        inbox.classList.remove('reading');
        inbox.classList.add('list-only');
      }
      explorer.refresh();
    } else {
      if (changed) {
        storyRows.classList.remove('story-graph');
        visible = stories;
        storyRows.replaceChildren(...stories.map(story => story.anchor));
        inbox.classList.remove('list-only');
        if (frame && !narrow.matches) inbox.classList.add('reading');
      }
      total.textContent = stories.length + ' stories';
    }
    custom.replaceSync(settings.inboxCSS);
    splitter.refresh();
    host.style.setProperty('--row-padding', settings.inboxDensity === 'compact' ? '7px' : '13px');
    for (const story of stories) updateFavicon(story.headline, story.url);
    if (!isExplorer && !narrow.matches && !frame) select(stories.find(story => active === story.anchor) || stories[0]);
  };
}

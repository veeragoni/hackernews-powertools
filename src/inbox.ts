import { element, link } from './hn.js';
import { updateFavicon } from './favicons.js';
import { settings } from './settings.js';
import { inboxDivider } from './inbox-divider.js';
import { inboxPager } from './inbox-pager.js';
import { setupInboxShortcuts } from './inbox-shortcuts.js';
import inboxCSS from './inbox.css';
import faviconCSS from './favicon.css';

const listings = new Set(['/', '/news', '/newest', '/best', '/ask', '/show', '/front', '/jobs', '/shownew']);

function labeled<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = element(tag, text);
  node.className = className;
  return node;
}

export function setupInbox() {
  if (window.self !== window.top || !listings.has(location.pathname)) return;
  const rows = [...document.querySelectorAll<HTMLTableRowElement>('#hnmain tr.athing[id]')];
  const table = rows[0]?.closest('table');
  if (!table) return;

  const host = element('section');
  host.id = 'hnt-inbox';
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(inboxCSS + faviconCSS);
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
  shadow.append(inbox);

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
    return [{ anchor, headline, url: new URL(title.href), title: title.textContent.trim() }];
  });
  if (!stories.length) return;
  heading.append(element('h2', 'Story inbox'), element('span', stories.length + ' stories'));
  const paging = inboxPager(table);
  list.append(paging.pager);

  const narrow = matchMedia('(max-width: 860px)');
  let active: HTMLAnchorElement | undefined;
  let frame: HTMLIFrameElement | undefined;
  function returnToList() {
    inbox.classList.remove('reading');
    (active || stories[0].anchor).focus();
  }

  const shortcuts = setupInboxShortcuts(host, shadow, {
    move(step, keepReading) {
      const focused = stories.findIndex(story => story.anchor === shadow.activeElement);
      const current = focused >= 0 ? focused : stories.findIndex(story => story.anchor === active);
      const story = stories[Math.max(0, Math.min(stories.length - 1, current + step))];
      select(story, keepReading || narrow.matches);
      if (!keepReading && !narrow.matches) story.anchor.focus({ preventScroll: true });
      story.anchor.scrollIntoView({ block: 'nearest' });
    },
    read(row) {
      select(stories.find(story => story.anchor === (row || active)) || stories[0], true);
    },
    returnToList,
    page: paging.go,
  });
  heading.insertBefore(shortcuts.trigger, heading.lastChild);

  function select(story: typeof stories[number], focusReader = false) {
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
      status.hidden = true;
      standalone.href = doc.URL;
      shortcuts.listenIn(doc);
      // Keep article links usable when their publishers disallow embedding.
      for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
        if (a.origin !== location.origin && ['http:', 'https:'].includes(a.protocol)) {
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
    if (host.isConnected && !narrow.matches && !frame) select(stories[0]);
  });

  return () => {
    const enabled = settings.layout === 'inbox';
    shortcuts.refresh();
    document.documentElement.classList.toggle('hnt-inbox-page', enabled);
    table.classList.toggle('hnt-original-list', enabled);
    if (!enabled) {
      frame?.remove();
      frame = undefined;
      host.remove();
      return;
    }
    if (!host.isConnected) {
      table.before(host);
      inbox.classList.remove('reading');
    }
    custom.replaceSync(settings.inboxCSS);
    splitter.refresh();
    host.style.setProperty('--row-padding', settings.inboxDensity === 'compact' ? '7px' : '13px');
    for (const story of stories) updateFavicon(story.headline, story.url);
    if (!narrow.matches && !frame) select(stories.find(story => active === story.anchor) || stories[0]);
  };
}

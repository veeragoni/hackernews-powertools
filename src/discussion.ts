import { element, link, profileLink, copyCommentBody, nextCommentPage } from './hn.js';
import { choices, settings, storageKey } from './settings.js';
import { addThreadChat } from './thread-chat.js';
import type { CollectedComment, ReadThread, SharedLink } from './discussion-context.js';
import { postingTime } from './discussion-guide.js';
import { commentText } from './comment-list.js';
import { addThreadInsights } from './thread-insights.js';
import { addThreadSummary } from './thread-summary.js';

let disposeDiscussionAI: (() => void) | undefined;

interface DiscussionComment {
  id: string;
  author?: HTMLAnchorElement | null;
  body: HTMLElement | null;
  isOP: boolean;
  age: string;
  permalink?: string;
  timestamp: string;
  replies: number;
  parent?: DiscussionComment;
}
interface Commenter { name: string; href: string; posts: DiscussionComment[] }


function makeBadge(text: string) {
  const badge = element('span', text);
  badge.className = 'hn-op-badge hnt-owned-op';
  badge.title = 'Original poster';
  return badge;
}

function updateOP(author: Element | null | undefined, label: string, reply: boolean) {
  if (!author) return;
  author.classList.toggle('hn-original-poster', settings.highlightOP);
  if (reply) author.closest('.default')?.classList.toggle('hn-op-reply', settings.highlightOP);
  if (settings.highlightOP) author.after(makeBadge(label));
}

function compareDate(a: DiscussionComment, b: DiscussionComment, direction: number) {
  if (!a.timestamp || !b.timestamp) {
    if (!a.timestamp && b.timestamp) return 1;
    if (a.timestamp && !b.timestamp) return -1;
    return direction * (Number(a.id) - Number(b.id));
  }
  return direction * (
    a.timestamp.localeCompare(b.timestamp) || Number(a.id) - Number(b.id)
  );
}

function commenterPosts(user: Commenter) {
  const details = element('details');
  details.className = 'hnt-user-posts';
  const total = user.posts.length;
  const count = `${total} ${total === 1 ? 'comment' : 'comments'}`;
  const summary = element('summary', count);
  summary.setAttribute('aria-label', `${count} by ${user.name}`);
  const list = element('div');
  list.className = 'hnt-user-post-list';
  details.append(summary, list);

  details.addEventListener('toggle', () => {
    if (!details.open || list.hasChildNodes()) return;
    for (const { id, body, age, permalink } of user.posts) {
      const entry = element('article');
      entry.append(
        link(age ? `Open original · ${age}` : 'Open original', permalink || `#${id}`),
        copyCommentBody(body!),
      );
      list.append(entry);
    }
  });

  return details;
}

function collectThreadOverview(page: Document, pageURL: URL, participants: Set<string>, shared: Map<string, SharedLink>, seenComments: Set<string>, includeLinks: boolean, collectedComments?: CollectedComment[]) {
  function addAuthor(anchor: Element | null | undefined) {
    if (!anchor) return;
    const account = new URL(anchor.getAttribute('href')!, pageURL).searchParams.get('id');
    if (account) participants.add(account);
  }

  const submission = page.querySelector('#hnmain .fatitem');
  if (submission?.querySelector('.titleline')) {
    addAuthor(submission.querySelector<HTMLAnchorElement>(`:is(.subtext, .subline) :is(${profileLink})`));
  }

  for (const row of page.querySelectorAll('#hnmain .comment-tree tr.comtr[id]')) {
    const body = row.querySelector<HTMLElement>('.commtext');
    if (seenComments.has(row.id)) continue;
    seenComments.add(row.id);
    const author = row.querySelector('.comhead')?.querySelector<HTMLAnchorElement>(profileLink);
    if (body) addAuthor(author);
    if (collectedComments) {
      const parent = Array.from(row.querySelectorAll<HTMLAnchorElement>('.navs a')).find(a => a.textContent.trim() === 'parent');
      const parentURL = parent && new URL(parent.getAttribute('href')!, pageURL);
      collectedComments.push({
        id: row.id, author: author?.textContent.trim() || '', text: body?.textContent.trim() || '',
        page: Number(pageURL.searchParams.get('p')) || 1,
        depth: Math.max(0, Math.min(100, parseInt(row.querySelector('.ind')?.getAttribute('indent') || '0', 10) || 0)),
        parent: parentURL?.hash.slice(1) || (parentURL?.pathname === '/item' ? parentURL.searchParams.get('id') || undefined : undefined),
      });
    }
    if (!includeLinks || !body) continue;

    for (const anchor of body.querySelectorAll('a[href]')) {
      const url = URL.parse(anchor.getAttribute('href')!, pageURL);
      if (!url || !['http:', 'https:'].includes(url.protocol)) continue;
      const entry = shared.get(url.href) || { firstComment: row.id, comments: new Set() };
      entry.comments.add(row.id);
      shared.set(url.href, entry);
    }
  }
}

function addThreadOverview(tools: HTMLElement, workspace: HTMLElement) {
  if (!settings.participantCount && !settings.sharedLinks && !settings.threadSummary && !settings.threadChat) return;

  const collectedComments: CollectedComment[] | undefined = settings.threadSummary || settings.threadChat ? [] : undefined;
  const showLinks = settings.sharedLinks;
  const participants = new Set<string>();
  const shared = new Map<string, SharedLink>();
  const seenComments = new Set<string>();
  const currentURL = new URL(location.href);
  currentURL.hash = '';
  let next = nextCommentPage(document, currentURL);
  if (Number(currentURL.searchParams.get('p')) > 1) {
    next = new URL(currentURL);
    next.searchParams.delete('p');
  }

  const count = element('p');
  if (settings.participantCount) tools.append(count);
  const status = element('p');
  status.setAttribute('role', 'status');
  status.hidden = true;
  tools.append(status);

  const links = element('details');
  links.open = settings.discussionOpen;
  const heading = element('summary');
  const list = element('ul');
  list.className = 'hnt-shared-links';
  links.append(heading, list);
  if (showLinks) tools.append(links);

  function renderOverview(partial: boolean) {
    const scope = partial ? ' so far' : '';
    count.textContent = `${participants.size} distinct ${participants.size === 1 ? 'participant' : 'participants'}${scope} · Includes the submitter and named commenters.`;
    heading.textContent = `Shared links · ${shared.size}${scope}`;
    if (!showLinks || !links.open) return;

    const expanded = new Set(Array.from(list.querySelectorAll<HTMLDetailsElement>('details[open]'), details => details.dataset.url));
    const items = document.createDocumentFragment();
    for (const [href, { comments }] of shared) {
      const item = element('li');
      const url = link(href, href);
      item.append(url);
      let mentions: HTMLElement = item;
      if (comments.size > 1) {
        const details = element('details');
        details.dataset.url = href;
        details.open = expanded.has(href);
        details.append(element('summary', 'Mentioned in ' + comments.size + ' comments'));
        mentions = element('ul');
        details.append(mentions);
        item.append(details);
      }
      for (const id of comments) {
        const mention = link(comments.size === 1 ? 'Source comment' : 'Comment #' + id, '/item?id=' + id);
        if (mentions === item) item.append(' · ', mention);
        else {
          const entry = element('li');
          entry.append(mention);
          mentions.append(entry);
        }
      }
      if (settings.sharedLinksNewTab) {
        for (const anchor of item.querySelectorAll('a')) {
          anchor.target = '_blank';
          anchor.rel = 'noopener';
        }
      } else if (url.origin !== location.origin && window !== window.top) {
        url.target = '_top';
      }
      items.append(item);
    }
    if (!shared.size) items.append(element('li', 'No shared links found in comments.'));
    list.replaceChildren(items);
  }

  collectThreadOverview(document, currentURL, participants, shared, seenComments, showLinks || settings.threadChat, collectedComments);
  let partial = Boolean(next);
  renderOverview(partial);
  links.addEventListener('toggle', () => renderOverview(partial));
  let loading: Promise<void> | undefined;
  function loadPages() {
    if (next) loading ??= loadRemainingPages().finally(() => { loading = undefined; });
    return loading;
  }
  if (collectedComments && (collectedComments.length || next)) {
    const submission = document.querySelector('#hnmain .fatitem');
    const headline = submission?.querySelector<HTMLAnchorElement>('.titleline > a');
    const readThread: ReadThread = async () => {
      await loadPages();
      return {
        title: submission?.querySelector('.titleline')?.textContent.trim() || '', storyURL: headline?.href || currentURL.href,
        submitter: submission?.querySelector(`:is(.subtext, .subline) :is(${profileLink})`)?.textContent.trim() || '',
        storyText: submission?.querySelector('.toptext')?.textContent.trim() || '',
        comments: collectedComments, participants: participants.size, shared, partial: Boolean(next),
      };
    };
    let summary = '';
    const assistant = element('div');
    assistant.className = 'hnt-tools-assistant';
    workspace.append(assistant);
    const stopSummary = settings.threadSummary && addThreadSummary(assistant, readThread, text => { summary = text; });
    const stopChat = settings.threadChat && addThreadChat(assistant, readThread, () => summary);
    disposeDiscussionAI = () => { if (stopSummary) stopSummary(); if (stopChat) stopChat(); };
  }
  if (!next || (!showLinks && !settings.participantCount)) return;
  status.textContent = 'Counting participants and links across comment pages…';
  status.hidden = false;

  async function loadRemainingPages() {
    const currentPage = Number(currentURL.searchParams.get('p')) || 1;
    const visited = new Set<number>(currentPage === 1 ? [1] : []);
    try {
      while (tools.isConnected && next && visited.size < 30) {
        const pageURL = next;
        const number = Number(pageURL.searchParams.get('p')) || 1;
        if (visited.has(number)) break;
        visited.add(number);
        if (number === currentPage) {
          next = nextCommentPage(document, currentURL);
          continue;
        }
        const response = await fetch(pageURL, {
          signal: AbortSignal.timeout(10000),
          redirect: 'error',
        });
        if (!response.ok) throw new Error('Could not load a comment page');
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        if (!tools.isConnected) return;
        if (!page.querySelector('#hnmain .comment-tree')) throw new Error('Comment table missing');
        collectThreadOverview(page, pageURL, participants, shared, seenComments, showLinks || settings.threadChat, collectedComments);
        next = nextCommentPage(page, pageURL);
        renderOverview(Boolean(next));
      }
    } catch {
      // Keep the results already collected and label them as partial.
    }
    if (!tools.isConnected) return;
    partial = Boolean(next);
    status.hidden = !partial;
    status.textContent = partial ? 'Some comment pages could not be included. The totals are partial.' : '';
    renderOverview(partial);
  }

  const panel = workspace.closest('details')!;
  if (panel.open) void loadPages();
  else panel.addEventListener('toggle', () => {
    if (panel.open) void loadPages();
  });
}

let previousRenderKey = '';

// Keep the live panel, including unsent chat text, while previewing a different panel.
let originalPanel: { node: HTMLElement; key: string; dispose?: () => void } | undefined;

export function renderDiscussion(preview = false) {
  if (location.pathname !== '/item') return;

  const main = document.querySelector('#hnmain');
  if (!main) return;
  let existing = document.getElementById('hn-tools-panel');
  const { threadChatLayout } = settings;
  const renderKey = JSON.stringify([location.href, settings.highlightOP, settings.discussion, settings.discussionOpen,
    settings.threadSummary, settings.summaryMode, settings.summaryLength, settings.threadChat, settings.rememberThreadChat,
    settings.chatEnterToSend, settings.chatPanelGateway, settings.chatPanelModel, settings.participantCount,
    settings.sharedLinks, settings.sharedLinksNewTab, settings.threadInsights, settings.users, settings.userSort, settings.userLimit,
    settings.threads, settings.threadSort, settings.threadLimit, settings.timeline, settings.timelineSort, settings.timelineOpen]);
  let restored = false;
  if (originalPanel && originalPanel.key === renderKey) {
    disposeDiscussionAI?.();
    existing?.remove();
    existing = originalPanel.node;
    main.querySelector('.comment-tree')?.before(existing);
    disposeDiscussionAI = originalPanel.dispose;
    originalPanel = undefined;
    restored = true;
  } else if (!preview && originalPanel) {
    originalPanel.dispose?.();
    originalPanel = undefined;
  }
  if (!restored && previousRenderKey === renderKey) {
    if (!existing || existing.dataset.chatLayout === threadChatLayout) return;
    existing.dataset.chatLayout = threadChatLayout;
    const chat = existing.querySelector<HTMLDetailsElement>('#hnt-thread-chat');
    if (chat && threadChatLayout === 'split') chat.open = true;
    return;
  }
  if (!restored) {
    if (preview && existing && !originalPanel) {
      originalPanel = { node: existing, key: previousRenderKey, dispose: disposeDiscussionAI };
    } else {
      disposeDiscussionAI?.();
    }
    disposeDiscussionAI = undefined;
    existing?.remove();
  }
  previousRenderKey = renderKey;
  for (const row of main.querySelectorAll('.hnt-insight-match')) row.classList.remove('hnt-insight-match');
  for (const badge of main.querySelectorAll(':is(.fatitem, .comment-tree) .hnt-owned-op')) badge.remove();

  const submission = main.querySelector('.fatitem');
  const op = submission?.querySelector('.titleline')
    ? submission.querySelector<HTMLAnchorElement>(`:is(.subtext, .subline) :is(${profileLink})`)
    : null;
  updateOP(op, 'Original poster', false);

  const tree = main.querySelector('.comment-tree');
  if (!tree) return;

  const comments: DiscussionComment[] = [];
  const threads: DiscussionComment[] = [];
  const users = new Map<string, Commenter>();
  let root: DiscussionComment | null = null;
  const ancestors: DiscussionComment[] = [];

  for (const row of tree.querySelectorAll('tr.comtr[id]')) {
    const author = row.querySelector('.comhead')?.querySelector<HTMLAnchorElement>(profileLink);
    const body = row.querySelector<HTMLElement>('.commtext');
    const age = row.querySelector('.comhead .age');
    const depth = row.querySelector('.ind')?.getAttribute('indent');
    const isOP = Boolean(author && author.href === op?.href);
    if (isOP) updateOP(author, 'OP', true);

    const level = Number(depth) || 0;
    const comment: DiscussionComment = {
      id: row.id,
      author,
      body,
      isOP,
      age: age?.textContent.trim() || '',
      permalink: age?.querySelector('a')?.href,
      timestamp: age?.getAttribute('title')?.match(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      )?.[0] || '',
      replies: 0,
      parent: level ? ancestors[level - 1] : undefined,
    };
    ancestors[level] = comment;
    ancestors.length = level + 1;

    if (depth === '0') {
      root = comment;
      threads.push(root);
    }
    if (!body) continue;
    comments.push(comment);
    if (root && Number(depth) > 0) root.replies++;

    if (author) {
      const user: Commenter = users.get(author.href) || {
        name: author.textContent.trim(), href: author.href, posts: [],
      };
      user.posts.push(comment);
      users.set(author.href, user);
    }
  }

  if (restored && existing) {
    existing.dataset.chatLayout = threadChatLayout;
    return;
  }
  if (!settings.threadChat && !settings.threadSummary && !settings.participantCount && !settings.sharedLinks && (!settings.discussion || !comments.length)) return;

  const tools = element('details');
  tools.id = 'hn-tools-panel';
  tools.open = settings.discussionOpen;
  tools.append(element('summary', 'Hacker News tools'));
  tools.dataset.chatLayout = threadChatLayout;
  const workspace = element('div');
  workspace.className = 'hnt-tools-workspace';
  const overview = element('div');
  overview.className = 'hnt-tools-overview';
  workspace.append(overview);
  tools.append(workspace);
  tree.before(tools);
  addThreadOverview(overview, workspace);
  if (!settings.discussion || !comments.length) return;

  const panel = element('details');
  panel.id = 'hn-discussion-tools';
  panel.open = settings.discussionOpen;
  panel.append(
    element('summary', 'Discussion tools'),
    element('p', 'Counts cover comments loaded on this page.'),
  );

  function ranking<T extends { name: string; href: string }>(title: string, entries: T[], limit: string, emptyText: string, renderCount: (entry: T) => string | Node) {
    const list = element('ol');
    const shown = limit === 'all' ? entries : entries.slice(0, Number(limit));
    for (const entry of shown) {
      const item = element('li');
      item.append(link(entry.name, entry.href), ' · ', renderCount(entry));
      list.append(item);
    }
    if (!shown.length) list.append(element('li', emptyText));
    panel.append(element('strong', title), list);
  }

  function commentEntry({ id, author, body, isOP, age, timestamp, parent }: DiscussionComment) {
    const entry = element('article');
    entry.append(author ? link(author.textContent.trim(), author.href) : 'Unknown author');
    if (isOP && settings.highlightOP) entry.append(makeBadge('OP'));
    const jump = link(age || 'Original comment', `#${id}`);
    if (timestamp) jump.title = timestamp;
    entry.append(' · ', jump);
    const repliedTo = parent?.author?.textContent.trim();
    if (repliedTo) entry.append(' · replying to ', link(repliedTo, `#${parent!.id}`));
    entry.append(copyCommentBody(body!));
    return entry;
  }

  if (settings.threadInsights) {
    addThreadInsights(panel, comments.map(comment => ({
      ...comment,
      ...commentText(comment.body!, comment.author),
      parentId: comment.parent?.id,
      postedAt: postingTime(comment.timestamp),
    })), commentEntry);
  }

  if (settings.users) {
    const byName = (a: Commenter, b: Commenter) => a.name.localeCompare(b.name);
    const sorts: Record<string, (a: Commenter, b: Commenter) => number> = {
      most: (a, b) => b.posts.length - a.posts.length || byName(a, b),
      least: (a, b) => a.posts.length - b.posts.length || byName(a, b),
      name: byName,
      nameDesc: (a, b) => byName(b, a),
    };
    const entries = [...users.values()].sort(sorts[settings.userSort]);
    ranking('Commenter ranking', entries, settings.userLimit, 'No named commenters.', commenterPosts);
  }

  if (settings.threads) {
    const sorts: Record<string, (a: DiscussionComment, b: DiscussionComment) => number> = {
      most: (a, b) => b.replies - a.replies,
      least: (a, b) => a.replies - b.replies,
      oldest: (a, b) => compareDate(a, b, 1),
      newest: (a, b) => compareDate(a, b, -1),
    };
    const ordered = [...threads];
    if (settings.threadSort !== 'native') ordered.sort(sorts[settings.threadSort]);

    const entries = ordered.map(item => {
      const name = item.author?.textContent.trim() || 'Thread';
      const excerpt = item.body?.textContent.replace(/\s+/g, ' ').trim() || '';
      const preview = excerpt.length > 75 ? `${excerpt.slice(0, 75)}…` : excerpt;
      return {
        name: preview ? `${name}: ${preview}` : name,
        href: `#${item.id}`,
        count: `${item.replies} ${item.replies === 1 ? 'reply' : 'replies'}`,
      };
    });
    ranking('Thread ranking', entries, settings.threadLimit, 'No top-level threads on this page.', entry => entry.count);
  }

  if (settings.timeline) {
    const timeline = element('details');
    timeline.open = settings.timelineOpen;
    const summary = element('summary');
    const sort = element('select');
    for (const [value, label] of choices.timelineSort) sort.add(new Option(label, value));
    sort.value = settings.timelineSort;
    const label = element('label', 'Sort by');
    label.append(sort);
    const status = element('span');
    status.setAttribute('role', 'status');
    const controls = element('div');
    controls.className = 'hnt-timeline-controls';
    controls.append(label, status);
    const list = element('div');
    list.className = 'hnt-timeline';
    timeline.append(summary, controls, list);
    panel.append(timeline);

    function updateSummary() {
      const order = sort.options[sort.selectedIndex].text;
      summary.textContent = `Timeline · ${order.toLowerCase()}`;
    }

    function renderTimeline() {
      const entries = document.createDocumentFragment();
      const direction = sort.value === 'newest' ? -1 : 1;
      const ordered = [...comments].sort((a, b) => compareDate(a, b, direction));
      for (const comment of ordered) entries.append(commentEntry(comment));
      list.replaceChildren(entries);
    }

    sort.addEventListener('change', () => {
      settings.timelineSort = sort.value;
      updateSummary();
      renderTimeline();
      try {
        localStorage.setItem(storageKey, JSON.stringify(settings));
        status.textContent = '';
      } catch {
        status.textContent = 'Order changed for this page. Browser storage is unavailable.';
      }
    });

    function renderIfOpen() {
      if (panel.open && timeline.open && !list.hasChildNodes()) renderTimeline();
    }
    panel.addEventListener('toggle', renderIfOpen);
    timeline.addEventListener('toggle', renderIfOpen);
    updateSummary();
    renderIfOpen();
  }

  if (!settings.threadInsights && !settings.users && !settings.threads && !settings.timeline) {
    panel.append(element('p', 'Turn on a discussion tool in HN settings.'));
  }
  overview.prepend(panel);
}

import { element, profileLink, copyCommentBody, nextCommentPage } from './hn.js';
import { settings } from './settings.js';

interface PeekComment {
  id: string;
  author: string;
  depth: number;
  age?: string;
  body: HTMLElement | null;
}

async function fetchCommentPeek(href: string) {
  const response = await fetch(href, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!response.ok) throw new Error('Discussion unavailable');
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  if (!page.querySelector('#hnmain .fatitem')) throw new Error('Story missing');

  const comments: PeekComment[] = [];
  for (const row of page.querySelectorAll('.comment-tree .comtr')) {
    const body = row.querySelector<HTMLElement>('.commtext');
    const author = row.querySelector('.comhead')?.querySelector(profileLink)?.textContent.trim();
    comments.push({
      id: row.id,
      author: author || 'Unavailable comment',
      depth: Number(row.querySelector('.ind')?.getAttribute('indent')) || 0,
      age: row.querySelector('.age')?.textContent.trim(),
      body,
    });
  }
  return { comments, next: nextCommentPage(page, new URL(href))?.href };
}

function readerComment(comment: PeekComment) {
  const details = element('details');
  details.open = true;
  if (comment.depth >= 4) details.className = 'hnt-deep';
  const summary = element('summary');
  summary.append(element('b', comment.author));
  if (comment.age) summary.append(' · ' + comment.age);
  details.append(summary);
  if (comment.body) {
    const body = element('div');
    body.className = 'hnt-comment-body';
    const limit = Number(settings.peekLength);
    const text = comment.body.textContent;
    if (limit && text.length > limit) body.textContent = text.slice(0, limit - 1).trimEnd() + '…';
    else body.append(copyCommentBody(comment.body));
    details.append(body);
  }
  return details;
}

export function setupCommentPeek(signal: AbortSignal) {
  if (!['/', '/news'].includes(location.pathname)) return;
  const panel = element('section');
  panel.id = 'hnt-comment-peek';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  const title = element('h2');
  title.id = 'hnt-comment-peek-title';
  panel.setAttribute('aria-labelledby', title.id);
  const header = element('header');
  const fullThread = element('a', 'Open discussion');
  const dismiss = element('button', 'Close');
  const escapeHint = element('kbd', 'Esc');
  dismiss.append(' ', escapeHint);
  dismiss.setAttribute('aria-label', 'Close preview');
  dismiss.setAttribute('aria-keyshortcuts', 'Escape');
  dismiss.addEventListener('click', dismissReader);
  header.append(title, fullThread, dismiss);
  const layout = element('div');
  layout.className = 'hnt-reader-layout';
  const nav = element('nav');
  nav.setAttribute('aria-label', 'Discussion threads');
  const content = element('div');
  content.className = 'hnt-reader-body';
  content.tabIndex = 0;
  content.setAttribute('aria-label', 'Selected thread');
  const status = element('p');
  status.className = 'hnt-reader-status';
  status.setAttribute('role', 'status');
  layout.append(nav, content);
  panel.append(header, status, layout);
  document.body.append(panel);

  const cache = new Map<string, { time: number; request: ReturnType<typeof fetchCommentPeek> }>();
  const anchors = new Map<string, HTMLAnchorElement>();
  let active: HTMLAnchorElement | null = null;
  let openTimer: number;
  let closeTimer: number;

  function close() {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    active?.setAttribute('aria-expanded', 'false');
    active = null;
    panel.hidden = true;
  }

  function dismissReader() {
    if (panel.contains(document.activeElement)) active?.focus({ preventScroll: true });
    close();
  }

  function leave() {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    if (panel.hidden) close();
    else if (settings.peekAutoClose) closeTimer = setTimeout(close, 220);
  }

  function position(anchor: HTMLAnchorElement) {
    const margin = 12;
    const rect = anchor.getBoundingClientRect();
    const available = innerWidth - margin * 2;
    const preferred = Math.min(Number(settings.readerWidth), available);
    const beside = innerWidth - rect.right - margin - 5;
    const width = beside >= Math.min(preferred, 700) ? Math.min(beside, preferred) : preferred;
    panel.style.width = width + 'px';
    panel.style.right = margin + 'px';
    panel.style.setProperty('--hnt-reader-size', settings.readerSize + 'px');
  }

  function loadPage(href: string) {
    let entry = cache.get(href);
    if (!entry || Date.now() - entry.time > 60000) {
      const request = fetchCommentPeek(href).catch(error => {
        if (cache.get(href) === entry) cache.delete(href);
        throw error;
      });
      entry = { time: Date.now(), request };
      cache.set(href, entry);
    }
    return entry.request;
  }

  let generation = 0;
  async function show(anchor: HTMLAnchorElement, storyTitle: string) {
    const view = ++generation;
    const threads: PeekComment[][] = [];
    const seen = new Set();
    const pages = new Set();
    let next: string | undefined = anchor.href;
    let selected = -1;
    let shown = Number(settings.peekCount);
    let busy = false;
    const current = () => active === anchor && generation === view && !panel.hidden;
    title.textContent = storyTitle;
    fullThread.href = anchor.href;
    status.textContent = 'Loading comments…';
    status.hidden = false;
    layout.hidden = true;
    nav.replaceChildren();
    content.replaceChildren();
    panel.hidden = false;
    anchor.setAttribute('aria-expanded', 'true');
    position(anchor);

    function selectThread(index: number) {
      selected = index;
      const stack: { depth: number; node: HTMLDetailsElement }[] = [];
      const fragment = document.createDocumentFragment();
      for (const comment of threads[index]) {
        while (stack.length && stack.at(-1)!.depth >= comment.depth) stack.pop();
        const node = readerComment(comment);
        (stack.at(-1)?.node || fragment).append(node);
        stack.push({ depth: comment.depth, node });
      }
      if (threads[index].length === 1) {
        fragment.append(element('small', next ? 'No replies on the pages loaded so far.' : 'No replies to this comment.'));
      }
      content.replaceChildren(fragment);
      content.scrollTop = 0;
      for (const button of nav.querySelectorAll<HTMLButtonElement>('.hnt-thread-choice')) {
        button.setAttribute('aria-current', String(Number(button.dataset.index) === index));
      }
    }

    function renderNav() {
      const byReplies = settings.peekOrder === 'replies';
      nav.replaceChildren(element('strong', byReplies ? 'Most replies' : 'HN order'));
      // Keep the source array in HN order so replies on the next page join the correct thread.
      const ordered = threads.map((comments, index) => ({ root: comments[0], replies: comments.length - 1, index }));
      if (byReplies) ordered.sort((a, b) => b.replies - a.replies || a.index - b.index);
      if (selected < 0 && ordered.length) selected = ordered[0].index;
      shown = Math.max(shown, ordered.findIndex(thread => thread.index === selected) + 1);
      ordered.slice(0, shown).forEach(({ root, replies, index }) => {
        const button = element('button');
        button.className = 'hnt-thread-choice';
        button.dataset.index = String(index);
        button.setAttribute('aria-current', String(index === selected));
        const count = element('small', replies === 1 ? '1 reply' : replies + ' replies');
        count.className = 'hnt-reply-count';
        count.title = 'All nested replies on the discussion pages loaded so far';
        button.append(element('span', root.author), count, element('small', root.body?.textContent.slice(0, 140) || root.age));
        button.addEventListener('click', () => selectThread(index));
        nav.append(button);
      });
      if (shown < threads.length || next) {
        const more = element('button', shown < threads.length ? 'More threads' : 'Load next page');
        more.addEventListener('click', () => {
          if (shown < threads.length) {
            shown += Number(settings.peekCount);
            renderNav();
          } else appendPage();
        });
        nav.append(more);
      }
    }

    async function appendPage() {
      if (busy || !next) return;
      busy = true;
      const href = next;
      try {
        const result = await loadPage(href);
        if (!current()) return;
        pages.add(href);
        next = pages.has(result.next) ? undefined : result.next;
        const oldSize = threads[selected]?.length || 0;
        for (const comment of result.comments) {
          if (seen.has(comment.id)) continue;
          seen.add(comment.id);
          if (!threads.length || comment.depth === 0) threads.push([]);
          threads.at(-1)!.push(comment);
        }
        status.hidden = Boolean(threads.length);
        if (!threads.length) status.textContent = 'No comments to preview yet.';
        layout.hidden = !threads.length && !next;
        renderNav();
        if (threads[selected]?.length && threads[selected].length !== oldSize) {
          const scroll = content.scrollTop;
          selectThread(selected);
          content.scrollTop = scroll;
        }
      } catch {
        if (!current()) return;
        status.hidden = false;
        status.textContent = 'Couldn’t load this comment page. ';
        const retry = element('button', 'Retry');
        retry.addEventListener('click', appendPage);
        status.append(retry);
      } finally {
        busy = false;
      }
    }
    await appendPage();
  }

  function bindRows(rows: Iterable<Element>) {
    for (const row of rows) {
      const anchor = [...(row.nextElementSibling?.querySelectorAll<HTMLAnchorElement>('.subtext a[href]') || [])]
        .find(a => /^(?:[\d,]+\s+comments?|discuss)$/i.test(a.textContent.trim()) &&
          a.origin === location.origin && a.pathname === '/item' &&
          new URL(a.href).searchParams.get('id') === row.id);
      if (!anchor || anchors.get(row.id) === anchor) continue;
      updateAnchor(anchor);
      const storyTitle = row.querySelector('.titleline > a')?.textContent || 'Comments';
      anchors.set(row.id, anchor);
      const enter = () => {
        if (!settings.commentPeek || settings.layout !== 'classic') return;
        clearTimeout(closeTimer);
        if (active === anchor) return;
        close();
        active = anchor;
        openTimer = setTimeout(() => show(anchor, storyTitle), Number(settings.peekDelay));
      };
      anchor.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') enter(); });
      anchor.addEventListener('pointerleave', leave);
      anchor.addEventListener('focus', () => { if (anchor.matches(':focus-visible')) enter(); });
      anchor.addEventListener('blur', event => { if (!panel.contains(event.relatedTarget as Node | null)) leave(); });
      anchor.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown' && active === anchor && !panel.hidden) {
          event.preventDefault();
          fullThread.focus({ preventScroll: true });
        }
      });
    }
  }
  bindRows(document.querySelectorAll('#hnmain tr.athing[id]'));
  panel.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  panel.addEventListener('pointerleave', leave);
  panel.addEventListener('focusin', () => clearTimeout(closeTimer));
  panel.addEventListener('focusout', leave);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active) return;
    dismissReader();
  }, { signal });
  document.addEventListener('pointerdown', event => {
    if (!panel.contains(event.target as Node) && !active?.contains(event.target as Node)) close();
  }, { signal });
  window.addEventListener('resize', () => { if (active && !panel.hidden) position(active); }, { signal });
  signal.addEventListener('abort', () => { close(); panel.remove(); }, { once: true });
  function updateAnchor(anchor: HTMLAnchorElement) {
    if (settings.commentPeek) {
      anchor.setAttribute('aria-haspopup', 'dialog');
      anchor.setAttribute('aria-controls', panel.id);
      anchor.setAttribute('aria-expanded', 'false');
    } else {
      for (const attr of ['aria-haspopup', 'aria-controls', 'aria-expanded']) anchor.removeAttribute(attr);
    }
  }
  function refresh() {
    close();
    for (const anchor of anchors.values()) updateAnchor(anchor);
  }

  function preview(id: string, storyTitle: string) {
    const anchor = anchors.get(id);
    if (!settings.commentPeek || !anchor) return;
    close();
    active = anchor;
    void show(anchor, storyTitle);
    fullThread.focus({ preventScroll: true });
  }

  return { refresh, preview, close, bindRows };
}

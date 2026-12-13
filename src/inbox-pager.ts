import { nativeMoreLink } from './native-story-list.js';
import { element, link } from './hn.js';

export type PageDirection = 'home' | 'previous' | 'next';

export function inboxPager(table: HTMLTableElement) {
  const current = new URL(location.href);
  current.hash = '';
  const number = Number(current.searchParams.get('p') || 1);
  const next = nativeMoreLink(table);
  const pager = element('footer');
  pager.className = 'inbox-pager';
  const home = link('Home', '/');
  home.title = 'Return to the Hacker News front page';
  const destinations: Partial<Record<PageDirection, HTMLAnchorElement>> = { home };
  pager.append(home);

  // Cursor-based feeds need the actual preceding URL. Numbered feeds can also be opened directly.
  const trailKey = (href: string) => 'hn-tools-inbox-previous:' + href;
  let previous: URL | null = null;
  try {
    const saved = sessionStorage.getItem(trailKey(current.href));
    if (saved) {
      const url = new URL(saved);
      const feed = (path: string) => path === '/' ? '/news' : path;
      if (url.origin === current.origin && feed(url.pathname) === feed(current.pathname)) previous = url;
    }
  } catch { /* Numbered pagination also works without tab storage. */ }
  if (!previous && Number.isSafeInteger(number) && number > 1 && !current.searchParams.has('next')) {
    previous = new URL(current);
    previous.searchParams.delete('hnt_start');
    if (number === 2) previous.searchParams.delete('p');
    else previous.searchParams.set('p', String(number - 1));
  }
  if (previous) {
    destinations.previous = link('← Previous', previous.href);
    pager.append(destinations.previous);
  }
  if (current.searchParams.has('p') && Number.isSafeInteger(number) && number > 0) {
    pager.append(element('span', 'Page ' + number));
  }
  const nativeNext = next.hasAttribute('href') && next.origin === current.origin ? next.href : undefined;
  const forward = link('Next →', '');
  function remember(href: string) {
    try { sessionStorage.setItem(trailKey(href), current.href); } catch { /* Navigation is still available. */ }
  }
  next.addEventListener('click', () => remember(next.href));
  forward.addEventListener('click', () => remember(forward.href));
  pager.append(forward);
  function setNext(href: string | undefined) {
    forward.hidden = next.hidden = !href;
    if (href) {
      forward.href = next.href = href;
      destinations.next = forward;
    } else {
      forward.removeAttribute('href');
      next.removeAttribute('href');
      delete destinations.next;
    }
  }
  setNext(nativeNext);

  return { pager, setNext, nativeNext, nativeMore: next, go(direction: PageDirection) { destinations[direction]?.click(); } };
}

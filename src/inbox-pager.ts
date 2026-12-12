import { element, link } from './hn.js';

export type PageDirection = 'home' | 'previous' | 'next';

export function inboxPager(table: HTMLTableElement) {
  const current = new URL(location.href);
  current.hash = '';
  const number = Number(current.searchParams.get('p') || 1);
  const next = table.querySelector<HTMLAnchorElement>('a.morelink[href]');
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
  if (next && next.origin === location.origin) {
    const forward = link('Next →', next.href);
    function rememberPrevious() {
      try { sessionStorage.setItem(trailKey(forward.href), current.href); } catch { /* Navigation is still available. */ }
    }
    next.addEventListener('click', rememberPrevious);
    forward.addEventListener('click', rememberPrevious);
    pager.append(forward);
    destinations.next = forward;
  }

  return { pager, go(direction: PageDirection) { destinations[direction]?.click(); } };
}

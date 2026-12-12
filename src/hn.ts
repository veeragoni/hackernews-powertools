export const profileLink = 'a[href^="user?id="], a[href^="/user?id="]';

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

export function link(text: string, href: string) {
  const anchor = element('a', text);
  anchor.href = href;
  return anchor;
}

export function copyCommentBody(body: HTMLElement) {
  const copy = body.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  for (const node of copy.querySelectorAll('[id]')) node.removeAttribute('id');
  return copy;
}

export function nextCommentPage(page: Document, currentURL: URL) {
  for (const anchor of page.querySelectorAll('a.morelink[href]')) {
    const next = new URL(anchor.getAttribute('href')!, currentURL);
    if (next.origin === currentURL.origin && next.pathname === '/item' &&
        next.searchParams.get('id') === currentURL.searchParams.get('id') &&
        /^\d+$/.test(next.searchParams.get('p') || '')) {
      next.hash = '';
      return next;
    }
  }
  return null;
}

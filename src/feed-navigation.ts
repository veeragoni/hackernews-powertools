import { feedDocument } from './feed-document.js';
import { explorerSection } from './explorer-sections.js';
import { settings } from './settings.js';
import { storyTitle } from './story-listing.js';

// Keep the current listing on screen until its replacement is ready to mount in the same paint.
export function setupFeedNavigation(remount: () => void, pending: (url?: URL) => void) {
  let displayed = location.pathname + location.search;
  let request: AbortController | undefined;

  function cancel() {
    if (!request) return;
    request.abort();
    request = undefined;
    pending();
  }

  async function navigate(href: string, traverse = false) {
    cancel();
    const url = new URL(href, location.href);
    const path = url.pathname + url.search;
    if (path === displayed) return;
    const controller = new AbortController();
    request = controller;
    pending(url);
    try {
      const doc = await feedDocument(url.href, controller.signal);
      controller.signal.throwIfAborted();
      const rows = doc.querySelectorAll<HTMLTableRowElement>('#hnmain tr.athing[id]');
      const nativeTable = document.querySelector('#hnmain tr.athing[id]')?.closest('table');
      const nextTable = rows[0]?.closest('table');
      const currentContent = document.querySelector('#bigbox');
      const nextContent = doc.querySelector('#bigbox');
      if (!nativeTable || !nextTable || !Array.from(rows).some(row => storyTitle(row, url))) throw new Error();

      const focused = document.activeElement;
      const restoreRadio = focused?.shadowRoot?.activeElement?.matches('input[name="kind"]');
      const headerHref = focused instanceof HTMLAnchorElement && focused.closest('.pagetop') ? focused.href : undefined;
      if (!traverse) history.pushState(null, '', url);
      displayed = path;
      if (currentContent && nextContent) currentContent.replaceWith(nextContent);
      else nativeTable.replaceWith(nextTable);
      const headers = document.querySelectorAll('#hnmain .pagetop');
      doc.querySelectorAll('#hnmain .pagetop').forEach((incoming, i) => {
        const header = headers[i];
        if (!header) return;
        const opener = header.querySelector('#hnt-settings-button');
        header.replaceChildren(...incoming.childNodes);
        if (opener) header.append(opener);
      });
      document.title = doc.title;
      request = undefined;
      remount();
      if (restoreRadio) {
        document.getElementById('hnt-inbox')?.shadowRoot?.querySelector<HTMLInputElement>('input[name="kind"]:checked')?.focus({ preventScroll: true });
      } else if (headerHref) {
        Array.from(document.querySelectorAll<HTMLAnchorElement>('.pagetop a[href]')).find(a => a.href === headerHref)?.focus({ preventScroll: true });
      }
    } catch {
      if (controller.signal.aborted) return;
      request = undefined;
      // Let HN handle redirects, empty feeds, and pages with an unfamiliar layout.
      if (traverse) location.reload();
      else location.assign(url.href);
    }
  }

  document.addEventListener('click', event => {
    if (settings.layout !== 'explorer' || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('#hnmain .pagetop a[href]') : null;
    if (!anchor || anchor.target || anchor.hasAttribute('download') || anchor.origin !== location.origin ||
        !explorerSection(anchor.pathname)) return;
    event.preventDefault();
    void navigate(anchor.href);
  });
  window.addEventListener('popstate', () => {
    if (location.pathname + location.search === displayed) { cancel(); return; }
    if (settings.layout === 'explorer' && explorerSection(location.pathname)) void navigate(location.href, true);
    else location.reload();
  });
  window.addEventListener('pagehide', cancel);
  return { navigate, cancel };
}

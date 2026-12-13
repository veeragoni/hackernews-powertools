import { inboxPager } from './inbox-pager.js';
import { explorerSection } from './explorer-sections.js';

export function storyListing() {
  const section = explorerSection(location.pathname);
  if (window.self !== window.top || !section) return;
  const rows = [...document.querySelectorAll<HTMLTableRowElement>('#hnmain tr.athing[id]')];
  const table = rows[0]?.closest('table');
  if (table) return { rows, table, section, paging: inboxPager(table) };
}

export type StoryListing = NonNullable<ReturnType<typeof storyListing>>;

export function storyTitle(row: HTMLTableRowElement, page: URL) {
  const title = row.querySelector<HTMLAnchorElement>('.titleline > a[href]');
  if (!title || !/^\d+$/.test(row.id)) return;
  try { return { title, url: new URL(title.getAttribute('href')!, page) }; } catch { return; }
}

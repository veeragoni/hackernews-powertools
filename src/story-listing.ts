import { inboxPager } from './inbox-pager.js';

const listings = new Set(['/', '/news', '/newest', '/best', '/ask', '/show', '/front', '/jobs', '/shownew']);

export function storyListing() {
  if (window.self !== window.top || !listings.has(location.pathname)) return;
  const rows = [...document.querySelectorAll<HTMLTableRowElement>('#hnmain tr.athing[id]')];
  const table = rows[0]?.closest('table');
  if (table) return { rows, table, paging: inboxPager(table) };
}

export type StoryListing = NonNullable<ReturnType<typeof storyListing>>;

import { element, link } from './hn.js';
import { settings } from './settings.js';

// The pages on https://news.ycombinator.com/lists that HN's own header leaves out.
type List = [href: string, label: string, title: string];
const storyLists: List[] = [
  ['/news', 'top', 'Top stories on the front page'],
  ['/best', 'best', 'Highest-voted recent links'],
  ['/active', 'active', 'Most active current discussions'],
  ['/shownew', 'show new', 'The newest Show HN posts'],
  ['/asknew', 'ask new', 'The newest Ask HN posts'],
  ['/launches', 'launches', 'Launches of YC startups'],
  ['/submitted?id=whoishiring', 'who is hiring', 'Monthly “Who is hiring?” threads'],
  ['/classic', 'classic', 'Front page as voted by the oldest accounts'],
  ['/pool', 'pool', 'Links selected for a second chance at the front page'],
  ['/invited', 'invited', 'Overlooked links, invited to repost'],
  ['/noobstories', 'noob stories', 'Submissions from new accounts'],
];
const otherLists: List[] = [
  ['/bestcomments', 'best comments', 'Highest-voted recent comments'],
  ['/highlights', 'highlights', 'Particularly good comments from over the years'],
  ['/noobcomments', 'noob comments', 'Comments from new accounts'],
  ['/leaders', 'leaders', 'Users with the most karma'],
  ['/topcolors', 'top colors', 'Header colors chosen by active users'],
];

// HN keeps these per account. Favorites are its bookmarks.
function accountLists(user: string): List[] {
  const id = '?id=' + encodeURIComponent(user);
  return [
    ['/favorites' + id, 'favorites', 'Stories you favorited (bookmarked)'],
    ['/favorites' + id + '&comments=t', 'favorite comments', 'Comments you favorited'],
    ['/upvoted' + id, 'upvoted', 'Stories you upvoted. Only you can see this list.'],
    ['/upvoted' + id + '&comments=t', 'upvoted comments', 'Comments you upvoted. Only you can see this list.'],
    ['/hidden', 'hidden', 'Stories you hid'],
    ['/submitted' + id, 'submissions', 'Stories you submitted'],
    ['/threads' + id, 'your comments', 'Your comments and their replies'],
  ];
}

const views: [layout: string, explorerView: string | undefined, label: string, title: string][] = [
  ['classic', undefined, 'classic list', 'Numbered list with a guide on wide screens'],
  ['inbox', undefined, 'inbox', 'Story list beside the discussion'],
  ['explorer', 'cards', 'explorer', 'Search and filter stories as cards'],
  ['explorer', 'graph', 'graph', 'Stories connected by source, submitter or type'],
];

// Story pages handle this event by saving the chosen layout and redrawing.
export interface ViewChoice { layout: string; explorerView?: string }
export function chooseView(detail: ViewChoice) {
  document.dispatchEvent(new CustomEvent('hnt-choose-view', { detail }));
}

export function setupLists(hasStories: boolean) {
  const header = document.querySelector('#hnmain .pagetop')?.closest('table');
  if (!header) return;
  const nav = element('nav');
  const me = document.querySelector<HTMLAnchorElement>('#hnmain .pagetop a#me');
  const user = me && new URL(me.href).searchParams.get('id');
  // Sharing HN's header class gives these links the header's colors and in-page feed navigation.
  nav.className = 'pagetop hnt-lists';
  nav.setAttribute('aria-label', 'More Hacker News lists');
  const groups: [string, List[]][] = [['Stories', storyLists], ['More', otherLists]];
  if (user) groups.push(['You', accountLists(user)]);
  const links = groups.flatMap(([name, lists]) => {
    const row = element('div');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', name);
    nav.append(element('b', name), row);
    return lists.map(([href, label, title]) => {
      const anchor = link(label, href);
      anchor.title = title;
      const item = element('span');
      item.append(anchor);
      row.append(item);
      return anchor;
    });
  });
  const viewButtons = !hasStories ? [] : views.map(([layout, explorerView, label, title]) => {
    const button = element('button', label);
    button.type = 'button';
    button.title = title;
    button.addEventListener('click', () => chooseView({ layout, explorerView }));
    return { button, layout, explorerView };
  });
  if (viewButtons.length) {
    const row = element('div');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Story view');
    for (const { button } of viewButtons) {
      const item = element('span');
      item.append(button);
      row.append(item);
    }
    nav.append(element('b', 'View'), row);
  }
  header.after(nav);

  function refresh() {
    for (const { button, layout, explorerView } of viewButtons) {
      button.setAttribute('aria-pressed', String(settings.layout === layout && (!explorerView || settings.explorerView === explorerView)));
    }
    const current = new URLSearchParams(location.search);
    const path = location.pathname === '/' ? '/news' : location.pathname;
    for (const anchor of links) {
      const wanted = new URLSearchParams(anchor.search);
      if (anchor.pathname === path && ['id', 'comments'].every(key => wanted.get(key) === current.get(key))) anchor.setAttribute('aria-current', 'page');
      else anchor.removeAttribute('aria-current');
    }
    // HN appends the name of an unlisted page to its own links. The marked link here already shows it.
    const label = document.querySelector('#hnmain span.pagetop > font');
    if (label && nav.querySelector('[aria-current]')) {
      const separator = label.previousSibling;
      if (separator instanceof Text) separator.data = separator.data.replace(/\s*\|\s*$/, '');
      label.remove();
    }
  }
  refresh();
  return refresh;
}

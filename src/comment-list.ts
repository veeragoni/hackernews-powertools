import { postingTime } from './discussion-guide.js';
import { guidePanel } from './guide-panel.js';
import { element, profileLink } from './hn.js';
import { insights, plural, showRows } from './insights.js';
import { settings } from './settings.js';
import { storyAges } from './story-facts.js';
import { type ListedComment, commentLengths, listedFacts } from './thread-facts.js';

export function commentText(body: HTMLElement, author?: Element | null) {
  return {
    // HN separates paragraphs with <p> inside one block, which textContent would run together.
    text: [...body.childNodes].map(node => node.textContent).join('\n'),
    hasLink: Boolean(body.querySelector('a[href^="http"]')),
    hasCode: Boolean(body.querySelector('pre, code')),
    name: author?.textContent.trim() || '',
    // HN prints the names of new accounts in green.
    isNew: Boolean(author?.querySelector('font')),
  };
}

function listRows(row: HTMLTableRowElement) {
  const spacer = row.nextElementSibling;
  return spacer instanceof HTMLTableRowElement && spacer.classList.contains('spacer') ? [row, spacer] : [row];
}

// New, best and highlighted comments, your own comments, and the comments you favorited or upvoted.
export function setupCommentList() {
  if (window.self !== window.top || location.pathname === '/item') return;
  const rows = [...document.querySelectorAll<HTMLTableRowElement>('#hnmain tr.athing[id]:has(.comhead)')];
  const body = rows[0]?.parentElement;
  if (!body || rows.some(row => row.parentElement !== body)) return;
  let table = body.closest('table')!;
  if (table.id === 'hnmain') {
    // Your comments are rows of the page's own table, so give them a table that can sit beside the guide.
    table = element('table');
    table.cellPadding = table.cellSpacing = '0';
    const holder = element('tr');
    const cell = element('td');
    cell.append(table);
    holder.append(cell);
    rows[0].before(holder);
    const list = table.createTBody();
    for (const row of rows) list.append(...listRows(row));
  }
  let story = '';
  const comments = rows.flatMap((row): (ListedComment & { nativeRows: HTMLTableRowElement[] })[] => {
    const heading = row.querySelector('.onstory a');
    // Only the first comment of a conversation names its story.
    if (heading || !Number(row.querySelector('.ind')?.getAttribute('indent'))) story = heading?.getAttribute('title') || heading?.textContent.trim() || '';
    const text = row.querySelector<HTMLElement>('.commtext');
    if (!text) return [];
    return [{
      ...commentText(text, row.querySelector('.comhead')?.querySelector(profileLink)),
      isOP: false,
      postedAt: postingTime(row.querySelector('.comhead .age')?.getAttribute('title') ?? null),
      story,
      nativeRows: listRows(row),
    }];
  });
  const deleted = rows.filter(row => !row.querySelector('.commtext')).map(row => ({ nativeRows: listRows(row) }));

  const { wide, grid, panel, scope, attach, detach } = guidePanel(table, 'Comment guide', 'commentInsights');
  scope.setAttribute('role', 'status');
  const charts = insights('comment', 'comments', paint);
  panel.append(charts.root);

  function paint() {
    const facts = listedFacts(comments, Date.now());
    charts.update(facts);
    const { counts, group, bars, columns, chips, filters } = charts;
    showRows(comments, index => charts.matches(facts[index]));
    showRows(deleted, () => !filters.size);
    scope.textContent = filters.size ?
      'Showing ' + facts.filter(charts.matches).length + ' of ' + plural(comments.length, 'comment') + ': ' + charts.chosen() :
      plural(comments.length, 'loaded comment') + ' by ' + plural(counts('author').length, 'person', 'people') +
        ' on ' + plural(counts('story').length, 'story', 'stories');
    const repeated = (facet: string) => counts(facet).filter(({ total }) => total > 1);
    const sections: HTMLElement[] = [];
    if (counts('says').length) sections.push(group('What people say', bars('says'), 'Matched from common phrases, so some are missed.'));
    if (repeated('story').length) sections.push(group('Stories with several comments', bars('story', repeated('story').slice(0, 8))));
    if (counts('term').length) sections.push(group('Most mentioned', chips('term', counts('term'))));
    if (counts('age').length) sections.push(group('Time since posting', columns('age', storyAges, value => 'Posted ' + value + ' ago')));
    sections.push(group('Words per comment', columns('length', commentLengths, value => value + ' words')));
    if (counts('contains').length) sections.push(group('Comments with', bars('contains')));
    if (counts('who').length) sections.push(group('Written by', bars('who')));
    if (repeated('author').length && counts('author').length > 1) sections.push(group('People with several comments', chips('author', repeated('author'))));
    charts.show(sections);
  }

  function refresh() {
    if (!settings.commentInsights || !wide.matches) {
      showRows([...comments, ...deleted]);
      detach();
    } else if (!grid.isConnected) {
      attach();
      paint();
    }
  }
  wide.addEventListener('change', refresh);
  return refresh;
}

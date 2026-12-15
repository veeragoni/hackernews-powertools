import { element, link } from './hn.js';
import { insights, plural } from './insights.js';
import { type ThreadComment, commentLengths, excerpt, exchanges, mostReplies, threadFacts } from './thread-facts.js';

const prompt = 'Select any bar or term to list the matching comments and mark them in the thread.';

export function addThreadInsights<T extends ThreadComment>(panel: HTMLDetailsElement, comments: T[], entry: (comment: T) => HTMLElement) {
  const charts = insights('comment', 'comments', paint);
  const { counts, group, bars, columns, chips, filters } = charts;
  const status = element('p', prompt);
  status.setAttribute('role', 'status');
  const picks = element('div');
  picks.className = 'hnt-insight-picks';
  const matches = element('div');
  matches.className = 'hnt-timeline';
  matches.hidden = true;
  charts.root.prepend(picks, status);
  charts.root.append(matches);
  panel.append(charts.root);
  let thread: ReturnType<typeof threadFacts> | undefined;

  function pickList(title: string, items: { comment: T; name: string; detail: string }[]) {
    const list = element('ol');
    for (const { comment, name, detail } of items) {
      const item = element('li');
      item.append(element('b', name), ' ', link(excerpt(comment.text), '#' + comment.id), element('small', detail));
      list.append(item);
    }
    return group(title, list);
  }

  function paint() {
    if (!thread) {
      thread = threadFacts(comments);
      charts.update(thread.facts);
      const talks = exchanges(comments, 5);
      if (talks.length) {
        picks.append(pickList('Back-and-forths', talks.map(({ start, length, names }) =>
          ({ comment: start, name: names.join(' and '), detail: length + ' comments in a row' }))));
      }
    }
    const { facts, periods } = thread;
    const shown = filters.size ? comments.filter((_, index) => charts.matches(facts[index])) : comments;
    const replied = mostReplies(comments, shown, 5);
    picks.querySelector('[data-picks=replies]')?.remove();
    if (replied.length) {
      const section = pickList('Drew the most replies', replied.map(({ comment, count }) =>
        ({ comment, name: comment.name || 'Unknown author', detail: 'Replies from ' + plural(count, 'person', 'people') })));
      section.dataset.picks = 'replies';
      picks.prepend(section);
    }

    const sections: HTMLElement[] = [];
    if (counts('says').length) sections.push(group('What people say', bars('says'), 'Matched from common phrases, so some are missed.'));
    if (counts('term').length) sections.push(group('Most mentioned', chips('term', counts('term')), 'Counts comments, not repeats within a comment.'));
    if (periods) {
      const { names, end } = periods;
      const describe = (name: string) => name + ' to ' + (names[names.indexOf(name) + 1] || end) + ' after the first comment';
      const busiest = counts('period').reduce((a, b) => b.total > a.total ? b : a);
      sections.push(group('Activity since the first comment', columns('period', names, describe),
        'Busiest: ' + describe(busiest.value) + ', with ' + plural(busiest.total, 'comment') + '.'));
    }
    if (counts('contains').length) sections.push(group('Comments with', bars('contains')));
    sections.push(group('Words per comment', columns('length', commentLengths, value => value + ' words')));
    if (counts('who').length) sections.push(group('Written by', bars('who')));
    charts.show(sections);

    status.textContent = filters.size ? 'Showing ' + shown.length + ' of ' + plural(comments.length, 'comment') + ' below: ' + charts.chosen() : prompt;
    const marked = new Set(filters.size ? shown.map(({ id }) => id) : []);
    for (const { id } of comments) document.getElementById(id)?.classList.toggle('hnt-insight-match', marked.has(id));
    matches.replaceChildren(...(filters.size ? shown.map(entry) : []));
    matches.hidden = !filters.size;
    matches.scrollTop = 0;
  }
  // Long threads are only measured once someone opens the panel.
  if (panel.open) paint();
  else panel.addEventListener('toggle', () => { if (!thread) paint(); }, { once: true });
}

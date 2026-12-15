import { insights, plural } from './insights.js';
import { type StoryDetails, discussionSizes, storyAges, storyFacts, unclearTopic } from './story-facts.js';

export function storyInsights(repaint: () => void) {
  const charts = insights('story', 'stories', repaint);
  const { counts, group, bars, columns, chips } = charts;
  return {
    root: charts.root, filters: charts.filters, chosen: charts.chosen,
    // Returns which stories match the chosen bars.
    paint(stories: StoryDetails[]) {
      const facts = stories.map(story => storyFacts(story, Date.now()));
      charts.update(facts);
      const unclearLast = (entry: { value: string }) => Number(entry.value === unclearTopic);
      const sections = [group('Topics', bars('topic', counts('topic').sort((a, b) => unclearLast(a) - unclearLast(b))),
        'Matched from words in titles. A story can have several topics.')];
      if (counts('age').length) {
        sections.push(group('Time since posting', columns('age', storyAges, value => 'Posted ' + value + ' ago')));
      }
      const quiet = stories.filter(story => !story.comments).length;
      sections.push(group('Comments per story', columns('size', discussionSizes, value => value === 'None' ? 'No comments' : value + ' comments'),
        quiet ? plural(quiet, 'story has', 'stories have') + ' no comments yet.' : undefined));
      if (counts('reaction').length) {
        sections.push(group('Reaction', bars('reaction'), 'More comments than points often means a debate.'));
      }
      if (counts('kind').length > 1) sections.push(group('Story type', bars('kind')));
      const repeated = (facet: string) => counts(facet).filter(({ total }) => total > 1).slice(0, 12);
      if (repeated('site').length) sections.push(group('Sites with several stories', chips('site', repeated('site'))));
      const authors = repeated('author');
      if (authors.length && counts('author').length > 1) sections.push(group('Submitters with several stories', chips('author', authors)));
      charts.show(sections);
      return facts.map(charts.matches);
    },
  };
}

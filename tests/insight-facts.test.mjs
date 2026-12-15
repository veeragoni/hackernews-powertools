import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  stdin: { contents: "export * from './src/story-facts.ts'; export * from './src/thread-facts.ts';", resolveDir: process.cwd() },
  bundle: true, write: false, format: 'esm',
});
const { activityPeriods, commonTerms, excerpt, exchanges, mostReplies, storyFacts, threadFacts } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const now = Date.UTC(2026, 11, 15);
const hour = 3_600_000;
const story = (title, extra = {}) => storyFacts({
  title, url: new URL('https://www.example.com/a'), author: 'pg', kind: 'Article', points: 100, comments: 50, postedAt: now - 4 * hour, ...extra,
}, now);

test('a story gets its topics, age, size, site and submitter', () => {
  assert.deepEqual(story('Memory safe C and C++, checked at compile time'), {
    topic: ['Programming'], kind: ['Article'], age: ['3–6h'], size: ['25–99'], reaction: [], site: ['example.com'], author: ['pg'],
  });
  assert.deepEqual(story('Unauthorized access to a ministry server').topic, ['Security and privacy', 'Systems and infrastructure', 'Policy and society']);
  assert.deepEqual(story('Disappearing White Christmas').topic, ['Other']);
  assert.deepEqual(story('Kill Your Darlings: Your Edge Needs to Go').topic, ['Other']);
});

test('reactions compare comments with points and skip quiet stories', () => {
  assert.deepEqual(story('a', { points: 40, comments: 90 }).reaction, ['More comments than points']);
  assert.deepEqual(story('a', { points: 400, comments: 90 }).reaction, ['4+ points per comment']);
  assert.deepEqual(story('a', { points: 3, comments: 5 }).reaction, []);
});

test('text posts have no source site and unknown dates have no age', () => {
  const post = story('Launch HN: A', { url: new URL('https://news.ycombinator.com/item?id=1'), postedAt: NaN });
  assert.deepEqual([post.kind, post.site, post.age], [['Launch HN'], [], []]);
});

test('terms count comments once, skip common words and links, and favor names', () => {
  const terms = commonTerms(['Rust rust rust is really fine', "I think Rust isn't slow, memory", 'memory https://memory.example Rust', 'memory again'], 5);
  assert.deepEqual(terms.map(({ name, comments }) => [name, comments.size]), [['Rust', 3], ['memory', 3]]);
});

test('singular and plural forms are one term, shown in the more common form', () => {
  const terms = commonTerms(['computers', 'computers', 'a computer', 'process'], 5);
  assert.deepEqual(terms.map(({ name, comments }) => [name, comments.size]), [['computers', 3]]);
});

test('activity splits the thread into at most eight periods', () => {
  const periods = activityPeriods([now, now + 5 * hour, now + 0.5 * hour, NaN]);
  assert.deepEqual([periods.names, periods.end], [['0h', '1h', '2h', '3h', '4h', '5h'], '6h']);
  assert.equal(periods.at(now + 5 * hour), '5h');
  assert.equal(periods.at(NaN), undefined);
  assert.equal(activityPeriods([now, now]), undefined);
  for (const days of [1, 30, 900, 9000]) assert.ok(activityPeriods([now, now + days * 24 * hour]).names.length <= 8);
});

const comment = (text, extra = {}) => ({ text, hasLink: false, hasCode: false, isOP: false, isNew: false, postedAt: now, ...extra });
test('questions inside a quoted reply do not count, and replies mark a question answered', () => {
  const { facts } = threadFacts([comment('> Is it fast?\nIt is.', { id: '1' }), comment('Is it fast?', { id: '2' }), comment('Yes.', { id: '3', parentId: '2' }), comment('Why?', { id: '4' })]);
  assert.deepEqual(facts.map(fact => fact.contains), [['Quotes'], ['Questions'], [], ['Questions', 'Unanswered questions']]);
});

test('statements are read from the comment, not from what it quotes', () => {
  const says = text => threadFacts([comment(text, { id: '1' })]).facts[0].says;
  assert.deepEqual(says('I’ve worked on compilers. I’d recommend the dragon book.'), ['First-hand experience', 'Recommendations']);
  assert.deepEqual(says('> I disagree\nAgreed.'), ['Agreement']);
  assert.deepEqual(says('That is simply not correct.'), ['Disagreement']);
  assert.deepEqual(says('ARM have agreed to allow this site.'), []);
});

const reply = (id, name, parentId) => ({ id, name, parentId });
test('replies count distinct people other than the author', () => {
  const all = [reply('1', 'a'), reply('2', 'b', '1'), reply('3', 'b', '1'), reply('4', 'c', '1'), reply('5', 'a', '1'), reply('6', 'a', '4')];
  assert.deepEqual(mostReplies(all, all, 5).map(({ comment, count }) => [comment.id, count]), [['1', 2]]);
  assert.deepEqual(mostReplies(all, all.slice(1), 5), []);
});

test('a back-and-forth needs four alternating comments and keeps its longest run', () => {
  const all = [reply('1', 'x'), reply('2', 'a', '1'), reply('3', 'b', '2'), reply('4', 'a', '3'), reply('5', 'b', '4'), reply('6', 'a', '5'), reply('7', 'c', '6'), reply('8', 'b', '4')];
  assert.deepEqual(exchanges(all, 5).map(({ start, length, names }) => [start.id, length, names]), [['2', 5, ['a', 'b']]]);
});

test('an excerpt skips quoted lines', () => {
  assert.equal(excerpt('> quoted\nMy  reply'), 'My reply');
  assert.equal(excerpt('> only a quote'), '> only a quote');
});

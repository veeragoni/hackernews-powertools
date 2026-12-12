import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/discussion-context.ts'], bundle: true, write: false, format: 'esm' });
const { discussionEvidence } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('a question can reach a late OP reply beyond the summary cutoff and retain its sources', () => {
  const url = 'https://example.com/paper';
  const context = {
    title: 'An experiment', submitter: 'ada', participants: 2, partial: true, storyText: '', storyURL: 'https://example.com',
    shared: new Map([[url, { firstComment: '3', comments: new Set(['3']) }]]),
    comments: [
      { id: '3', author: 'ada', text: 'x'.repeat(40000) + ' cobalt', page: 2, depth: 2 },
      { id: '1', author: 'ben', text: 'Question', page: 1, depth: 0 },
      { id: '2', author: 'ben', text: 'Details', page: 1, depth: 1 },
    ],
  };
  for (const compact of [true, false]) {
    const result = discussionEvidence(context, 'cobalt', compact);
    assert.deepEqual(result.topThreads[0], { id: '1', replies: 2, author: 'ben' });
    assert.equal(result.excerpts[0].id, '3');
    assert.equal(result.excerpts[0].parent, '2');
    assert.match(result.excerpts[0].text, /cobalt/);
    assert.equal(result.links[0].url, url);
    assert.equal(result.links[0].comment, '3');
    assert.equal(result.submitter, 'ada');
    assert.equal(result.commentsCollected, 3);
    assert.equal(result.partial, true);
  }
});

test('a named author gets coverage across pages and branches before other authors or mentions', () => {
  const decoys = Array.from({ length: 80 }, (_, i) => ({
    id: String(i + 1), author: 'other', text: 'simonw said this across all comments. '.repeat(80), page: 1, depth: 0,
  }));
  const originals = ['one', 'two', 'three', 'four'].map((text, i) => ({
    id: String(100 + i), author: 'simonw', text, page: i % 2 + 1, depth: 1, parent: String(i + 1),
  }));
  const data = { title: 'Test', submitter: 'other', comments: [...decoys, ...originals],
    shared: new Map(), partial: false, participants: 2, storyText: '', storyURL: '' };
  for (const compact of [true, false]) {
    const question = 'what did simonw said overall across all comments';
    for (const q of [question, '@SIMONW’s take?', 'What else did he say?']) {
      const evidence = discussionEvidence(data, q, compact, question);
      assert.deepEqual(evidence.authorCoverage, [{ author: 'simonw', found: 4, included: 4, shortened: 0 }]);
      assert.deepEqual(new Set(evidence.excerpts.slice(0, 4).map(c => c.id)), new Set(originals.map(c => c.id)));
      assert(evidence.excerpts.some(c => c.id === '2'));
    }
    assert.deepEqual(discussionEvidence(data, 'What about the pricing?', compact, question).authorCoverage, []);
    assert.deepEqual(discussionEvidence(data, 'What did @missing say?', compact, question).authorCoverage,
      [{ author: 'missing', found: 0, included: 0, shortened: 0 }]);
    const changed = discussionEvidence(data, 'What did @other say?', compact, question);
    assert.equal(changed.authorCoverage.length, 1);
    const [coverage] = changed.authorCoverage;
    assert.equal(coverage.author, 'other');
    assert.equal(coverage.found, decoys.length);
    assert.equal(coverage.included, changed.excerpts.filter(c => c.author === 'other').length);
    assert(coverage.shortened > 0);
  }
});

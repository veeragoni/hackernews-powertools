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

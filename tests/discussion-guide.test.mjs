import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: ['src/discussion-guide.ts'], bundle: true, write: false, format: 'esm',
  banner: { js: 'const matchMedia = () => ({ matches: false });' },
});
const { postingTime, rankedDiscussions } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const now = Date.UTC(2026, 11, 12, 9);
const story = (comments, hours) => ({ comments, postedAt: now - hours * 3_600_000 });

test('native HN timestamps are UTC, with or without a trailing Unix timestamp', () => {
  for (const date of ['2026-12-12T09:00:00', '2026-12-12T09:00:00Z', '2026-12-12T09:00:00 1797066000']) {
    assert.equal(postingTime(date), now);
  }
  assert.ok(Number.isNaN(postingTime(null)));
});

test('most discussed ranks five threads and keeps feed order for tied counts', () => {
  const stories = [story(1, 1), story(8, NaN), story(4, 2), story(8, 36), story(2, 1), story(0, 1), story(3, 5)];
  const ranked = rankedDiscussions(stories, false, now, 5);
  assert.deepEqual(ranked.map(r => r.index), [1, 3, 2, 6, 4]);
  assert.deepEqual(rankedDiscussions([story(0, 1)], false, now, 5), []);
});

test('new and active uses the first 24 hours and a one-hour floor', () => {
  const stories = [story(20, 0.1), story(64, 2), story(42, 24), story(800, 24.1), story(300, NaN), story(4, -1), story(0, 1)];
  const ranked = rankedDiscussions(stories, true, now, 5);
  assert.deepEqual(ranked.map(r => [r.index, r.value]), [[1, 32], [0, 20], [2, 1.75]]);
});

test('both rankings respect the configured count and the number of eligible stories', () => {
  const stories = Array.from({ length: 15 }, (_, i) => story(i, 2));
  for (const recent of [false, true]) {
    for (const [limit, size] of [[1, 1], [12, 12], [100, 14]]) {
      assert.equal(rankedDiscussions(stories, recent, now, limit).length, size);
    }
  }
});

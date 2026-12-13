import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  stdin: { contents: "export * from './src/explorer-pages.ts'; export * from './src/settings.ts';", resolveDir: process.cwd() },
  bundle: true, write: false, format: 'esm',
  banner: { js: 'const matchMedia = () => ({ matches: false });' },
});
const { explorerPages, normalizeSettings } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('older profiles inherit 30 and each section can inherit or override a custom default', () => {
  assert.equal(normalizeSettings({}).explorerCount, '30');
  const profile = normalizeSettings({ explorerCount: '72', explorerAskCount: '11', explorerNewCount: '0' });
  assert.equal(profile.explorerCount, '72');
  assert.equal(profile.explorerAskCount, '11');
  assert.equal(profile.explorerNewCount, '');
  assert.equal(profile.explorerJobsCount, '');
  assert.equal(normalizeSettings({ explorerCount: '1.5' }).explorerCount, '30');
});

test('profiles accept custom header colors and the two original accent settings', () => {
  for (const accent of ['orange', 'blue', '#173856', '#AACC99']) {
    assert.equal(normalizeSettings({ accent }).accent, accent);
  }
  assert.equal(normalizeSettings({ accent: 'invalid color' }).accent, 'orange');
});

test('a partial batch resumes at the first unseen story and a smaller target cancels an outstanding fetch', async t => {
  const current = 'https://news.ycombinator.com/newest?next=42&hnt_start=1';
  const nextPage = 'https://news.ycombinator.com/newest?next=84';
  t.mock.method(globalThis, 'fetch', (_url, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  const original = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL(current) });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'location', original);
    else delete globalThis.location;
  });
  const results = [];
  const load = explorerPages(['a', 'b', 'b', 'c', 'd'].map(id => ({ id })), nextPage, () => assert.fail(),
    (stories, next, state) => results.push([stories.map(s => s.id), next, state]));
  load(4);
  load(2);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(fetch.mock.calls.length, 1);
  assert.equal(fetch.mock.calls[0].arguments[1].signal.aborted, true);
  assert.deepEqual(results, [
    [['b', 'c', 'd'], undefined, 'loading'],
    [['b', 'c'], current.replace('hnt_start=1', 'hnt_start=4'), 'ready'],
  ]);
  load(3);
  assert.deepEqual(results.at(-1), [['b', 'c', 'd'], nextPage, 'ready']);
});

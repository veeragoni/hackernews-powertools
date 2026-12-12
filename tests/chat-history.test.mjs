import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/chat-history.ts'], bundle: true, write: false, format: 'esm' });
const { discussionHistory } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('reopens turns by item, preserves concurrent additions, and clears only the selected chat', () => {
  const storage = Object.create({
    getItem(key) { return this[key] ?? null; },
    setItem(key, value) { this[key] = value; },
    removeItem(key) { delete this[key]; },
  });
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const first = discussionHistory('42');
    const anotherTab = discussionHistory('42');
    const otherStory = discussionHistory('420');
    const partial = { id: 'a', time: 1, question: 'Where?', answer: 'Part', provider: 'test', state: 'interrupted' };
    const next = { ...partial, id: 'b', time: 2, answer: 'There.', state: 'complete' };
    anotherTab.save(next, true);
    first.save(partial, true);
    otherStory.save(next, true);
    storage.setItem(first.prefix + 'broken', '{');
    first.save({ ...partial, answer: 'Partial reply' });
    assert.deepEqual(discussionHistory('42').read().map(t => t.answer), ['Partial reply', 'There.']);
    first.clear();
    anotherTab.save({ ...partial, answer: 'Late write' });
    assert.deepEqual(first.read(), []);
    assert.deepEqual(otherStory.read(), [next]);
    assert.equal(discussionHistory(null), undefined);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

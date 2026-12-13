import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { build } from 'esbuild';

// Tampermonkey on mobile does not honour responseType: 'stream' — it never hands over a ReadableStream, and answers
// with the whole body (the SSE text) or with nothing. The chat must still answer.
const bundle = await build({ entryPoints: ['src/chatpanel.ts'], bundle: true, write: false, format: 'esm' });
const { chat } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const base = 'https://gateway.example';
const sse = [
  { choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }] },
  { choices: [{ index: 0, delta: {}, finish_reason: null }], chatpanel: { kind: 'activity', event: { type: 'run' } } },
  { choices: [{ index: 0, delta: { content: 'Most ' }, finish_reason: null }] },
  { choices: [{ index: 0, delta: { content: 'replies.' }, finish_reason: null }] },
  { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
  { choices: [], usage: { total_tokens: 9 } },
].map(p => 'data: ' + JSON.stringify(p) + '\n\n').join('') + 'data: [DONE]\n\n';

function manager(answer) {
  const calls = [];
  globalThis.window = globalThis;
  globalThis.GM = {
    async getValue() { return 'cpk_fixture'; },
    xmlHttpRequest(options) {
      calls.push({ responseType: options.responseType, stream: JSON.parse(options.data).stream });
      const p = Promise.resolve(answer(options));
      p.abort = () => {};
      return p;
    },
  };
  return calls;
}
afterEach(() => { delete globalThis.GM; delete globalThis.window; });

test('a whole SSE body in place of a stream is read with the same parser and still delivered as text', async () => {
  const calls = manager(() => ({ status: 200, response: sse }));
  let shown = '';
  assert.equal(await chat(base, 'claude', [], new AbortController().signal, t => { shown += t; }), 'Most replies.');
  assert.equal(shown, 'Most replies.');
  assert.deepEqual(calls, [{ responseType: 'stream', stream: true }]);
});

test('the body as responseText or bytes is read too', async () => {
  manager(() => ({ status: 200, response: null, responseText: sse }));
  assert.equal(await chat(base, 'claude', [], new AbortController().signal, () => {}), 'Most replies.');
  manager(() => ({ status: 200, response: new TextEncoder().encode(sse).buffer }));
  assert.equal(await chat(base, 'claude', [], new AbortController().signal, () => {}), 'Most replies.');
});

test('a refused request is still reported as refused, not retried', async () => {
  const calls = manager(() => ({ status: 403, response: null }));
  await assert.rejects(chat(base, 'claude', [], new AbortController().signal, () => {}), /did not accept this app key/);
  assert.equal(calls.length, 1);
});

// Last: once a manager returned nothing for a stream, this page stops asking it for one.
test('no streamed reply at all asks once more for the whole reply, and later chats skip the stream', async () => {
  const calls = manager(options => options.responseType === 'stream' ? { status: 200, response: null } :
    { status: 200, response: { choices: [{ message: { content: 'Whole reply.' } }] } });
  assert.equal(await chat(base, 'claude', [], new AbortController().signal, () => {}), 'Whole reply.');
  assert.deepEqual(calls, [{ responseType: 'stream', stream: true }, { responseType: 'json', stream: false }]);
  calls.length = 0;
  assert.equal(await chat(base, 'claude', [], new AbortController().signal, () => {}), 'Whole reply.');
  assert.deepEqual(calls, [{ responseType: 'json', stream: false }]);
});

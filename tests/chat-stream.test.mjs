import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/chat-stream.ts'], bundle: true, write: false, format: 'esm' });
const { readCompletion, readPrompt } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const encoder = new TextEncoder();
const signal = () => new AbortController().signal;

test('shows split UTF-8 text before the final event and finishes even if the manager keeps the reader open', async () => {
  let source;
  const stream = new ReadableStream({ start(controller) { source = controller; } });
  let receiveFirst;
  const first = new Promise(resolve => { receiveFirst = resolve; });
  const parts = [];
  const answer = readCompletion(stream, signal(), text => { parts.push(text); receiveFirst(text); });
  const data = encoder.encode(': heartbeat\r\n\r\ndata: {"choices":[{"delta":{"role":"assistant"}}]}\r\n\r\ndata: {"choices":[{"delta":{"content":"A café"}}]}\r\n\r\n');
  for (const byte of data) source.enqueue(Uint8Array.of(byte));
  assert.equal(await first, 'A café');
  source.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"."},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'));
  assert.equal((await answer).choices[0].message.content, 'A café.');
  assert.deepEqual(parts, ['A café', '.']);
  assert.equal(stream.locked, false);
});

test('accepts a full JSON completion returned to a streaming request', async () => {
  const full = { choices: [{ message: { content: 'One answer' } }] };
  const stream = new ReadableStream({ start(c) { c.enqueue(encoder.encode(JSON.stringify(full))); } });
  assert.deepEqual(await readCompletion(stream, signal(), assert.fail), full);
});

test('reports a truncated response', async () => {
  const stream = new ReadableStream({ start(c) { c.enqueue(encoder.encode('data: {"choices":[]}\n\n')); c.close(); } });
  await assert.rejects(readCompletion(stream, signal(), assert.fail), /ended early/);
});

test('canceling a native prompt releases its reader after the partial reply', async () => {
  const controller = new AbortController();
  let canceled = false;
  const stream = new ReadableStream({ start(c) { c.enqueue('Partial'); }, cancel() { canceled = true; } });
  await assert.rejects(readPrompt(stream, controller.signal, text => {
    assert.equal(text, 'Partial');
    controller.abort();
  }), { name: 'AbortError' });
  assert.equal(canceled, true);
  assert.equal(stream.locked, false);
});

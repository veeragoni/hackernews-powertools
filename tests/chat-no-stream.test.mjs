import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { build } from 'esbuild';

// How a streamed chat reply reaches the script differs by userscript manager. Desktop Tampermonkey hands over a
// ReadableStream. Firefox's (measured on a Pixel, 2026-12-13) gives an empty object or only the reply's last fragment.
// The chat then asks for the whole reply, as the summary does, and keeps that choice for the device.
const bundle = await build({ entryPoints: ['src/chatpanel.ts'], bundle: true, write: false, format: 'esm' });
let page = 0; // each import is a fresh page: the remembered delivery lives in GM storage, not the module
const fresh = async () => (await import('data:text/javascript;base64,' +
  Buffer.from(bundle.outputFiles[0].text + '\n//' + ++page).toString('base64'))).chat;
const base = 'https://gateway.example';
const event = p => 'data: ' + JSON.stringify(p) + '\n\n';
const head = [
  { choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }] },
  { choices: [{ index: 0, delta: {}, finish_reason: null }], chatpanel: { kind: 'activity', event: { type: 'run' } } },
  { choices: [{ index: 0, delta: { content: 'Most ' }, finish_reason: null }] },
  { choices: [{ index: 0, delta: { content: 'replies.' }, finish_reason: null }] },
].map(event).join('');
// What Firefox's Tampermonkey resolved with: the finish, the usage and [DONE] — no text.
const tail = event({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + event({ choices: [], usage: { total_tokens: 9 } }) + 'data: [DONE]\n\n';
const sse = head + tail;
const whole = { status: 200, response: { choices: [{ message: { content: 'Whole reply.' } }] } };

function manager(answer, saved = new Map()) {
  const calls = [];
  saved.set('chatpanel-pairing:' + base, 'cpk_fixture');
  globalThis.window = globalThis;
  globalThis.GM = {
    async getValue(key, fallback) { return saved.get(key) ?? fallback; },
    async setValue(key, value) { saved.set(key, value); },
    xmlHttpRequest(options) {
      calls.push(options.responseType);
      const p = Promise.resolve().then(() => answer(options));
      p.abort = () => {};
      return p;
    },
  };
  return { calls, saved };
}
afterEach(() => { delete globalThis.GM; delete globalThis.window; });
const byType = map => options => map[options.responseType](options);

test('a whole SSE body in place of a stream is read with the same parser and still delivered as text', async () => {
  const { calls, saved } = manager(() => ({ status: 200, response: sse }));
  let shown = '';
  assert.equal(await (await fresh())(base, 'claude', [], new AbortController().signal, t => { shown += t; }), 'Most replies.');
  assert.equal(shown, 'Most replies.');
  assert.deepEqual(calls, ['stream']);
  assert.equal(saved.has('chatpanel-delivery'), false);
});

test('the body as responseText or bytes is read too', async () => {
  const chat = await fresh();
  manager(() => ({ status: 200, response: null, responseText: sse }));
  assert.equal(await chat(base, 'claude', [], new AbortController().signal, () => {}), 'Most replies.');
  manager(() => ({ status: 200, response: new TextEncoder().encode(sse).buffer }));
  assert.equal(await chat(base, 'claude', [], new AbortController().signal, () => {}), 'Most replies.');
});

test('a refused request is still reported as refused, not retried', async () => {
  const { calls } = manager(() => ({ status: 403, response: null }));
  await assert.rejects((await fresh())(base, 'claude', [], new AbortController().signal, () => {}), /did not accept this app key/);
  assert.equal(calls.length, 1);
});

for (const [name, answer] of [
  ['only the last fragment of the reply (Firefox)', () => ({ status: 200, response: tail })],
  ['an empty object (Firefox)', () => ({ status: 200, response: {} })],
  ['an object with no completion', () => ({ status: 200, response: { readable: true } })],
  ['nothing', () => ({ status: 200, response: null })],
  ['an outright rejection', () => Promise.reject({ error: 'stream not supported', status: 0 })],
]) {
  test(name + ' for a stream: the chat asks for the whole reply, and the device then asks for it first', async () => {
    const { calls, saved } = manager(byType({ stream: answer, json: () => whole }));
    assert.equal(await (await fresh())(base, 'claude', [], new AbortController().signal, () => {}), 'Whole reply.');
    assert.deepEqual(calls, ['stream', 'json']);
    assert.equal(saved.get('chatpanel-delivery'), 'whole');
    const next = manager(byType({ json: () => whole }), saved);
    assert.equal(await (await fresh())(base, 'claude', [], new AbortController().signal, () => {}), 'Whole reply.');
    assert.deepEqual(next.calls, ['json'], 'one agent run per question once the device is known');
  });
}

test('a non-streaming chat (the summary) asks for the whole reply once and touches no delivery memory', async () => {
  const { calls, saved } = manager(byType({ json: () => whole }));
  assert.equal(await (await fresh())(base, 'claude', [], new AbortController().signal), 'Whole reply.');
  assert.deepEqual(calls, ['json']);
  assert.equal(saved.has('chatpanel-delivery'), false);
});

test('when even the whole reply is rejected, the message carries what the manager said', async () => {
  manager(() => Promise.reject({ error: 'Refused to connect: not on the @connect list', status: 0 }));
  await assert.rejects((await fresh())(base, 'claude', [], new AbortController().signal, () => {}),
    /Could not reach https:\/\/gateway\.example\..*\(Tampermonkey: Refused to connect: not on the @connect list\)/);
});

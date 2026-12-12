import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/chatpanel.ts'], bundle: true, write: false, format: 'esm' });
const { pair } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

function gateway(identity = { paired: true }, pairStatus = 200) {
  const calls = [];
  const saved = new Map();
  globalThis.window = globalThis;
  globalThis.GM = {
    xmlHttpRequest(options) {
      calls.push(options);
      const pairing = options.url.endsWith('/pair');
      return Promise.resolve({
        status: pairing ? pairStatus : 200,
        response: pairing ? (pairStatus === 200 ? { token: 'fixture' } : { error: 'pairing code expired — ask for a new one' }) : identity,
      });
    },
    async setValue(key, value) { saved.set(key, value); },
  };
  return { calls, saved };
}
afterEach(() => { delete globalThis.GM; delete globalThis.window; });

for (const input of ['012345', '012-345', 'Pairing code: 012-345   (one use, expires in 5 minutes)']) {
  test('pairs with ' + input, async () => {
    const { calls, saved } = gateway();
    await pair(input, new AbortController().signal);
    assert.deepEqual(JSON.parse(calls[0].data), { code: '012345' });
    assert.equal(calls[1].url, 'http://127.0.0.1:4320/whoami');
    assert.equal(calls[1].headers.Authorization, 'Bearer fixture');
    assert.equal(saved.size, 1);
  });
}

test('invalid input spends no gateway attempt', async () => {
  const { calls } = gateway();
  await assert.rejects(pair('012-3456', new AbortController().signal), /six-digit/);
  assert.equal(calls.length, 0);
});

test('an expired code explains how to recover', async () => {
  const { calls, saved } = gateway(undefined, 403);
  await assert.rejects(pair('012-345', new AbortController().signal), /expired/);
  assert.equal(calls.length, 1);
  assert.equal(saved.size, 0);
});

test('an unverified credential does not replace the saved one', async () => {
  const { saved } = gateway({ paired: false });
  saved.set('chatpanel-pairing', 'previous-fixture');
  await assert.rejects(pair('012345', new AbortController().signal), /did not recognize/);
  assert.equal(saved.get('chatpanel-pairing'), 'previous-fixture');
});

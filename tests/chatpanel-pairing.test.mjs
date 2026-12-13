import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/chatpanel.ts'], bundle: true, write: false, format: 'esm' });
const local = 'http://127.0.0.1:4320';
const { pair, pairedToken, forgetPairing, chat, listModels } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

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
    async getValue(key, fallback) { return saved.get(key) ?? fallback; },
    async deleteValue(key) { saved.delete(key); },
    async setValue(key, value) { saved.set(key, value); },
  };
  return { calls, saved };
}
afterEach(() => { delete globalThis.GM; delete globalThis.window; });

for (const input of ['012345', '012-345', 'Pairing code: 012-345   (one use, expires in 5 minutes)']) {
  test('pairs with ' + input, async () => {
    const { calls, saved } = gateway();
    await pair(local, input, new AbortController().signal);
    assert.deepEqual(JSON.parse(calls[0].data), { code: '012345' });
    assert.equal(calls[1].url, 'http://127.0.0.1:4320/whoami');
    assert.equal(calls[1].headers.Authorization, 'Bearer fixture');
    assert.equal(saved.size, 1);
  });
}

test('invalid input spends no gateway attempt', async () => {
  const { calls } = gateway();
  await assert.rejects(pair(local, '012-3456', new AbortController().signal), /six-digit/);
  assert.equal(calls.length, 0);
});

test('an expired code explains how to recover', async () => {
  const { calls, saved } = gateway(undefined, 403);
  await assert.rejects(pair(local, '012-345', new AbortController().signal), /expired/);
  assert.equal(calls.length, 1);
  assert.equal(saved.size, 0);
});

test('an unverified credential does not replace the saved one', async () => {
  const { saved } = gateway({ paired: false });
  saved.set('chatpanel-pairing', 'previous-fixture');
  await assert.rejects(pair(local, '012345', new AbortController().signal), /did not recognize/);
  assert.equal(saved.get('chatpanel-pairing'), 'previous-fixture');
});

test('remote model discovery, pairing and completions use the selected base path and its own token', async () => {
  const base = 'https://gateway.example/hub';
  const { calls, saved } = gateway();
  const signal = new AbortController().signal;
  saved.set('chatpanel-pairing', 'local-only');
  await pair(base, '012345', signal);
  assert.deepEqual(calls.map(c => c.url), [base + '/pair', base + '/whoami']);
  assert.equal(calls[0].headers.Authorization, undefined);
  globalThis.GM.xmlHttpRequest = async options => {
    calls.push(options);
    assert.equal(options.redirect, 'error');
    const response = options.url.endsWith('/v1/models') ? { data: [{ id: 'remote' }] } :
      { choices: [{ message: { content: 'ok' } }] };
    return { status: 200, response };
  };
  assert.equal((await listModels(base, signal))[0].id, 'remote');
  assert.equal(await chat(base, 'remote', [], signal), 'ok');
  assert.equal(await chat(base, 'remote', [], signal, () => {}), 'ok');
  for (const c of calls.slice(2)) {
    assert.equal(c.headers.Authorization, 'Bearer fixture');
    assert(c.url.startsWith(base + '/v1/'));
  }
  assert.equal(JSON.parse(calls.at(-1).data).stream, true);
  await listModels('https://other.example', signal);
  assert.equal(calls.at(-1).headers.Authorization, undefined);
  await forgetPairing(base);
  assert.equal(await pairedToken(base), '');
  assert.equal(await pairedToken(local), 'local-only');
});

test('gateway addresses preserve proxy prefixes and reject embedded credentials, queries and insecure remote HTTP', async () => {
  const bundle = await build({ entryPoints: ['src/gateway-url.ts'], bundle: true, write: false, format: 'esm' });
  const { gatewayURL } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  assert.equal(gatewayURL(' https://GATEWAY.example:443/prefix/ '), 'https://gateway.example/prefix');
  assert.equal(gatewayURL(local + '/'), local);
  assert.equal(gatewayURL('http://[::1]:5000/'), 'http://[::1]:5000');
  for (const value of ['https://user:pass@gateway.example', 'https://gateway.example/?token=x', 'https://gateway.example/#token',
    'http://127.0.0.1.example', 'file:///gateway', '//gateway.example', 'http://gateway.example']) {
    assert.throws(() => gatewayURL(value));
  }
});

// A remote gateway through a tunnel refuses pairing codes; an app key from its Your apps page is the credential instead.
const key = 'cpk_' + 'A1b2_C3d-'.repeat(4) + 'E4f5G6h';
const tailnet = 'https://gateway.example';
function fixed(status, response) {
  const calls = [];
  globalThis.GM.xmlHttpRequest = async options => { calls.push(options); return { status, response }; };
  return calls;
}

test('an app key is checked against the model list and kept as the credential, with no pairing call', async () => {
  const { calls, saved } = gateway();
  assert.equal(await pair(tailnet, '  ' + key + '\n', new AbortController().signal), 'key');
  assert.deepEqual(calls.map(c => [c.url, c.method]), [[tailnet + '/v1/models', 'GET']]);
  assert.equal(calls[0].headers.Authorization, 'Bearer ' + key);
  assert.equal(await pairedToken(tailnet), key);
  assert.equal(saved.size, 1);
  const sent = fixed(200, { choices: [{ message: { content: 'ok' } }] });
  assert.equal(await chat(tailnet, 'claude-code', [], new AbortController().signal), 'ok');
  assert.equal(sent[0].headers.Authorization, 'Bearer ' + key);
});

test('a six-digit code still reports itself as a code', async () => {
  gateway();
  assert.equal(await pair(local, '012-345', new AbortController().signal), 'code');
});

test('a cut-off app key spends no gateway attempt', async () => {
  const { calls } = gateway();
  await assert.rejects(pair(tailnet, key.slice(0, -1), new AbortController().signal), /incomplete/);
  await assert.rejects(pair(tailnet, 'Bearer cpk_', new AbortController().signal), /incomplete/);
  assert.equal(calls.length, 0);
});

test('a revoked app key is named as such and does not replace the saved credential', async () => {
  const { saved } = gateway();
  saved.set('chatpanel-pairing:' + tailnet, 'previous-fixture');
  fixed(403, { error: { message: 'through the tailnet this route needs an app key', type: 'forbidden' } });
  await assert.rejects(pair(tailnet, key, new AbortController().signal), /did not accept this app key\. A key works only with the gateway that made it/);
  assert.equal(saved.get('chatpanel-pairing:' + tailnet), 'previous-fixture');
});

test('a tunnel refusing a pairing code points to an app key', async () => {
  gateway();
  fixed(403, { error: { message: 'this gateway answers a tunnel only on its Link path (/v1/link) and, with an app key, its model API', type: 'forbidden' } });
  await assert.rejects(pair(tailnet, '012345', new AbortController().signal), /This gateway is remote\. .*app key \(cpk_…\)/);
  fixed(403, null); // a page in front of the gateway that answers HTML
  await assert.rejects(pair(tailnet, '012345', new AbortController().signal), /rejected the pairing code\. .*app key/);
});

test('an unpaired model list on a remote gateway says it needs an app key', async () => {
  gateway();
  fixed(403, { error: { message: 'through the tailnet this route needs an app key — make one on the gateway', type: 'forbidden' } });
  await assert.rejects(listModels(tailnet, new AbortController().signal), /remote and needs an app key/);
});

test('an app key is found in whatever was pasted around it', async () => {
  for (const pasted of ['Bearer ' + key, '"' + key + '"', 'Authorization: Bearer ' + key, 'Key:\n' + key + '\n', '`' + key + '`.']) {
    const { calls } = gateway();
    assert.equal(await pair(tailnet, pasted, new AbortController().signal), 'key', pasted);
    assert.equal(calls[0].headers.Authorization, 'Bearer ' + key, pasted);
    assert.equal(await pairedToken(tailnet), key, pasted);
  }
});

import { readCompletion } from './chat-stream.js';
import { untilAborted } from './abort.js';
import { defaultGateway } from './gateway-url.js';

const completions = '/v1/chat/completions';

// Set once a request asked for a stream and the userscript manager handed back nothing to read: every later chat on
// this page asks for the whole reply instead of paying for a second agent run each time.
let canStream = true;
class StreamUnsupported extends Error {}
const isStream = (body: unknown): body is ReadableStream<Uint8Array> =>
  typeof (body as { getReader?: unknown } | null)?.getReader === 'function';
function textStream(text: string) {
  return new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode(text)); c.close(); } });
}
/** The whole body of a streamed request whose manager could not stream it: an SSE text, a parsed completion, or nothing. */
async function wholeBody(raw: GMStreamResponse): Promise<string | object | null> {
  const body = raw.response ?? null;
  if (typeof body === 'string' && body.trim()) return body;
  if (body instanceof ArrayBuffer) return new TextDecoder().decode(body);
  if (typeof Blob !== 'undefined' && body instanceof Blob) return await body.text();
  if (body && typeof body === 'object' && !isStream(body)) return body;
  return typeof raw.responseText === 'string' && raw.responseText.trim() ? raw.responseText : null;
}

function pairingKey(gateway: string) {
  return gateway === defaultGateway ? 'chatpanel-pairing' : 'chatpanel-pairing:' + gateway;
}

export interface Message { role: 'system' | 'user' | 'assistant'; content: string }
interface Model { id: string; available?: boolean; endpoints?: string[]; provider_type?: string }

// A remote gateway reached through a tunnel (Tailscale serve) refuses pairing codes and answers its model API to an app
// key instead: "cpk_" + 43 base64url characters, made under the gateway's Your apps (chatpanel-gateway keys create).
const appKey = /^cpk_[A-Za-z0-9_-]{43}$/;
const isAppKey = (token?: string) => !!token && token.startsWith('cpk_');
const useAppKey = 'Pairing codes work only on the gateway\'s own computer; for a remote gateway, paste an app key (cpk_…) from its Your apps page instead.';

function accessError(path: string, response: unknown, token?: string) {
  const error = (response as { error?: string | { code?: string; message?: string } } | null)?.error;
  if (path === '/pair') {
    if (typeof error === 'string') {
      if (error.startsWith('wrong pairing code')) return 'The code did not match. Paste the latest code from chatpanel-gateway pair.';
      if (error.startsWith('pairing code expired')) return 'The pairing code expired. Run chatpanel-gateway pair for a fresh code.';
      if (error.startsWith('no pairing code is active')) return 'No active pairing code. Run chatpanel-gateway pair on the gateway host and paste the new code here.';
    }
    if (typeof error === 'object' && /app key|tunnel/i.test(error?.message ?? '')) return 'This gateway is remote. ' + useAppKey;
    return 'ChatPanel rejected the pairing code. Generate a fresh code on the gateway host and try again. ' + useAppKey;
  }
  if (path === '/whoami') return 'The code was accepted, but the gateway could not verify the browser credential.';
  if (isAppKey(token)) return 'The gateway did not accept this app key. It may have been revoked; make a new one under Your apps and select Pair browser.';
  if (typeof error === 'object' && error?.code === 'agent_lane_token_required') {
    return token ? 'The gateway rejected the saved pairing. Select Pair browser and enter a fresh CLI code.' :
      'This agent requires pairing. Run chatpanel-gateway pair and paste the displayed code into Pair browser.';
  }
  if (typeof error === 'object' && /app key/i.test(error?.message ?? '')) return 'This gateway is remote and needs an app key. Select Pair browser and paste one (cpk_…) from its Your apps page.';
  return 'ChatPanel denied this request. Check access for the selected model or agent in ChatPanel.';
}

async function request<T>(gateway: string, path: string, signal: AbortSignal, body?: object, token?: string, onDelta?: (text: string) => void) {
  if (typeof GM === 'undefined' || !GM.xmlHttpRequest) throw new Error('Open this discussion with the userscript enabled in Tampermonkey.');
  signal.throwIfAborted();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const controller = new AbortController();
  const options = { url: gateway + path, anonymous: true, redirect: 'error', headers } as const;
  let reading: Promise<unknown> | undefined;
  function startReading(result: GMStreamResponse) {
    if (result.status >= 400 && result.status !== 401 && result.status !== 403) return;
    if (!reading && isStream(result.response) && !controller.signal.aborted) {
      reading = readCompletion(result.response, controller.signal, onDelta!).catch(error => {
        controller.abort(error);
        throw error;
      });
      // The stream can fail before the userscript manager finishes the request.
      void reading.catch(() => {});
    }
  }
  if (onDelta) headers.Accept = 'text/event-stream, application/json';
  const pending = onDelta
    ? GM.xmlHttpRequest({ ...options, method: 'POST', data: JSON.stringify(body), responseType: 'stream', onloadstart: startReading })
    : GM.xmlHttpRequest<T>({ ...options, method: body ? 'POST' : 'GET', data: body && JSON.stringify(body), responseType: 'json' });
  // Some userscript managers do not reject the request promise after abort().
  const abort = () => controller.abort(signal.reason);
  const stop = () => pending.abort();
  const timeout = window.setTimeout(() => controller.abort(new Error('ChatPanel timed out. Check the gateway before retrying.')),
    path === completions ? 180000 : 12000);
  signal.addEventListener('abort', abort);
  controller.signal.addEventListener('abort', stop);
  try {
    const raw = await untilAborted<GMStreamResponse | { status: number; response: T }>(pending, controller.signal);
    const status = raw.status;
    if (onDelta) startReading(raw as GMStreamResponse);
    let response = reading ? await untilAborted(reading, controller.signal) : raw.response as T;
    if (onDelta && !reading && status >= 200 && status < 300) {
      const body = await untilAborted(wholeBody(raw as GMStreamResponse), controller.signal);
      if (typeof body === 'string') response = await untilAborted(readCompletion(textStream(body), controller.signal, onDelta), controller.signal);
      else if (body) response = body as T;
      else throw new StreamUnsupported('This userscript manager returned no streamed reply.');
    }
    if (status === 401 || status === 403) throw new Error(accessError(path, response, token));
    if (status < 200 || status >= 300) throw new Error(status
      ? 'ChatPanel returned HTTP ' + status + '. Check the selected model and gateway, then try again.'
      : 'Could not connect to ' + gateway + '. Check the gateway URL and Tampermonkey permission.');
    return response as T;
  } catch (error) {
    if (controller.signal.aborted) throw controller.signal.reason;
    if (error instanceof Error) throw error;
    throw new Error('Could not reach ' + gateway + '. Check the gateway URL and Tampermonkey permission.');
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
    controller.signal.removeEventListener('abort', stop);
    if (reading) controller.abort();
  }
}

export async function listModels(gateway: string, signal: AbortSignal) {
  const result = await request<{ data: Model[] }>(gateway, '/v1/models', signal, undefined, await pairedToken(gateway));
  if (!Array.isArray(result?.data)) throw new Error('The gateway returned an invalid model list.');
  return result.data.filter(m => typeof m?.id === 'string' && m.id && m.available !== false &&
    (!m.endpoints || m.endpoints.includes(completions)));
}

export function pairedToken(gateway: string) { return GM.getValue(pairingKey(gateway), ''); }
export function forgetPairing(gateway: string) { return GM.deleteValue(pairingKey(gateway)); }
/** Pair this browser with a six-digit CLI code (a gateway on this computer) or an app key (a remote one): 'code' | 'key'. */
export async function pair(gateway: string, input: string, signal: AbortSignal) {
  const key = input.trim();
  if (key.startsWith('cpk_')) {
    if (!appKey.test(key)) throw new Error('That app key looks incomplete. Copy the whole cpk_… key from Your apps.');
    // The key is the credential itself: check it opens the model list, then keep it like a paired token.
    await request<{ data?: unknown }>(gateway, '/v1/models', signal, undefined, key);
    signal.throwIfAborted();
    await GM.setValue(pairingKey(gateway), key);
    return 'key' as const;
  }
  // The CLI prints "Pairing code: 123-456   (one use, expires in 5 minutes)".
  const match = input.trim().match(/^(?:Pairing code:\s*)?(\d{3})[- ]?(\d{3})(?:\s+\(one use, expires in 5 minutes\))?$/i);
  if (!match) throw new Error('Paste the six-digit CLI code, for example 123-456, or an app key (cpk_…) for a remote gateway.');
  const code = match[1] + match[2];
  const result = await request<{ token?: string }>(gateway, '/pair', signal, { code });
  if (!result?.token || typeof result.token !== 'string') throw new Error('Pairing failed. Get a fresh six-digit code from ChatPanel.');
  const identity = await request<{ paired?: boolean }>(gateway, '/whoami', signal, {}, result.token);
  if (identity?.paired !== true) throw new Error('The gateway accepted the code but did not recognize the browser credential. Check the running gateway before pairing again.');
  signal.throwIfAborted();
  await GM.setValue(pairingKey(gateway), result.token);
  return 'code' as const;
}

export async function chat(gateway: string, model: string, messages: Message[], signal: AbortSignal, onDelta?: (text: string) => void) {
  type Completion = { choices?: { message?: { content?: string } }[] };
  const token = await pairedToken(gateway);
  const ask = (stream?: (text: string) => void) =>
    request<Completion>(gateway, completions, signal, { model, messages, stream: !!stream }, token, stream);
  let response: Completion;
  try { response = await ask(onDelta && canStream ? onDelta : undefined); }
  catch (error) {
    if (!(error instanceof StreamUnsupported)) throw error;
    canStream = false;
    response = await ask();
  }
  const answer = response?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('ChatPanel returned an empty reply. Try another model.');
  return answer.trim();
}

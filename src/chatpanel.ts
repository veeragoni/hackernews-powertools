import { untilAborted } from './abort.js';

const gateway = 'http://127.0.0.1:4320';
const pairingKey = 'chatpanel-pairing';
const completions = '/v1/chat/completions';

export interface Message { role: 'system' | 'user' | 'assistant'; content: string }
interface Model { id: string; available?: boolean; endpoints?: string[]; provider_type?: string }

function accessError(path: string, response: unknown, hasToken: boolean) {
  const error = (response as { error?: string | { code?: string } } | null)?.error;
  if (path === '/pair') {
    if (typeof error === 'string') {
      if (error.startsWith('wrong pairing code')) return 'The code did not match. Paste the latest code from chatpanel-gateway pair.';
      if (error.startsWith('pairing code expired')) return 'The pairing code expired. Run chatpanel-gateway pair for a fresh code.';
      if (error.startsWith('no pairing code is active')) return 'No active pairing code. Run chatpanel-gateway pair on this computer and paste the new code here.';
    }
    return 'ChatPanel rejected the pairing code. Generate a fresh code on this computer and try again.';
  }
  if (path === '/whoami') return 'The code was accepted, but the gateway could not verify the browser credential.';
  if (typeof error === 'object' && error?.code === 'agent_lane_token_required') {
    return hasToken ? 'The gateway rejected the saved pairing. Select Pair browser and enter a fresh CLI code.' :
      'This agent requires pairing. Run chatpanel-gateway pair and paste the displayed code into Pair browser.';
  }
  return 'ChatPanel denied this request. Check access for the selected model or agent in ChatPanel.';
}

async function request<T>(path: string, signal: AbortSignal, body?: object, token?: string) {
  if (typeof GM === 'undefined' || !GM.xmlHttpRequest) throw new Error('Open this discussion with the userscript enabled in Tampermonkey.');
  signal.throwIfAborted();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const pending = GM.xmlHttpRequest<T>({
    method: body ? 'POST' : 'GET', url: gateway + path, anonymous: true, redirect: 'error',
    headers, data: body && JSON.stringify(body), responseType: 'json',
  });
  // Some userscript managers do not reject the request promise after abort().
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  const stop = () => pending.abort();
  const timeout = window.setTimeout(() => controller.abort(new Error('ChatPanel timed out. Check the gateway before retrying.')),
    path === completions ? 180000 : 12000);
  signal.addEventListener('abort', abort);
  controller.signal.addEventListener('abort', stop);
  try {
    const { status, response } = await untilAborted(pending, controller.signal);
    if (status === 401 || status === 403) throw new Error(accessError(path, response, !!token));
    if (status < 200 || status >= 300) throw new Error(status
      ? 'ChatPanel returned HTTP ' + status + '. Check the selected model and gateway, then try again.'
      : 'Start the ChatPanel desktop app or local gateway and allow Tampermonkey to access 127.0.0.1.');
    return response;
  } catch (error) {
    if (controller.signal.aborted) throw controller.signal.reason;
    if (error instanceof Error) throw error;
    throw new Error('Could not reach ChatPanel. Start its local gateway and allow Tampermonkey to access 127.0.0.1.');
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
    controller.signal.removeEventListener('abort', stop);
  }
}

export async function listModels(signal: AbortSignal) {
  const result = await request<{ data: Model[] }>('/v1/models', signal);
  if (!Array.isArray(result?.data)) throw new Error('The gateway returned an invalid model list.');
  return result.data.filter(m => typeof m?.id === 'string' && m.id && m.available !== false &&
    (!m.endpoints || m.endpoints.includes(completions)));
}

export function pairedToken() { return GM.getValue(pairingKey, ''); }
export function forgetPairing() { return GM.deleteValue(pairingKey); }
export async function pair(input: string, signal: AbortSignal) {
  // The CLI prints "Pairing code: 123-456   (one use, expires in 5 minutes)".
  const match = input.trim().match(/^(?:Pairing code:\s*)?(\d{3})[- ]?(\d{3})(?:\s+\(one use, expires in 5 minutes\))?$/i);
  if (!match) throw new Error('Paste the six-digit CLI code, for example 123-456 or 123456.');
  const code = match[1] + match[2];
  const result = await request<{ token?: string }>('/pair', signal, { code });
  if (!result?.token || typeof result.token !== 'string') throw new Error('Pairing failed. Get a fresh six-digit code from ChatPanel.');
  const identity = await request<{ paired?: boolean }>('/whoami', signal, {}, result.token);
  if (identity?.paired !== true) throw new Error('The gateway accepted the code but did not recognize the browser credential. Check the running gateway before pairing again.');
  signal.throwIfAborted();
  await GM.setValue(pairingKey, result.token);
}

export async function chat(model: string, messages: Message[], signal: AbortSignal) {
  const response = await request<{ choices?: { message?: { content?: string } }[] }>(completions, signal,
    { model, messages, stream: false }, await pairedToken());
  const answer = response?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('ChatPanel returned an empty reply. Try another model.');
  return answer.trim();
}

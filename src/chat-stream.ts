// Consume a browser stream immediately and release its reader even when canceled mid-turn.
async function readChunks<T>(stream: ReadableStream<T>, signal: AbortSignal, receive: (chunk: T) => boolean | void) {
  const reader = stream.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel);
  try {
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      if (receive(value)) break;
    }
  } catch (error) {
    cancel();
    throw error;
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}

// SSE messages can cross transport chunks, including in the middle of a UTF-8 character.
export async function readCompletion(stream: ReadableStream<Uint8Array>, signal: AbortSignal, onDelta: (text: string) => void): Promise<unknown> {
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';
  let ended = false;
  let sawEvent = false;
  let json: unknown;
  function consume(event: string) {
    const data = event.split(/\r?\n/).filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).replace(/^ /, '')).join('\n');
    if (ended || !data.trim()) return;
    sawEvent = true;
    if (data.trim() === '[DONE]') { ended = true; return; }
    const packet = JSON.parse(data);
    if (packet?.error) throw new Error('ChatPanel interrupted the reply. Check the model or agent before retrying.');
    const choice = packet?.choices?.[0];
    const text = choice?.delta?.content;
    if (typeof text === 'string' && text) {
      answer += text;
      onDelta(text);
    }
    if (choice?.finish_reason) ended = true;
  }
  function feed(text: string) {
    buffer += text;
    // A non-streaming provider may answer the same request with one JSON completion.
    if (!sawEvent && buffer.trimStart().startsWith('{')) {
      if (!buffer.trimEnd().endsWith('}')) return false;
      try { json = JSON.parse(buffer); return true; } catch { return false; }
    }
    let split;
    while ((split = /\r?\n\r?\n/.exec(buffer))) {
      consume(buffer.slice(0, split.index));
      buffer = buffer.slice(split.index + split[0].length);
    }
    // Tampermonkey can deliver the terminal event while leaving its reader open.
    return ended;
  }
  await readChunks(stream, signal, bytes => feed(decoder.decode(bytes, { stream: true })));
  if (json !== undefined) return json;
  feed(decoder.decode());
  if (!sawEvent && buffer.trimStart().startsWith('{')) return JSON.parse(buffer);
  consume(buffer);
  if (!ended) throw new Error('The reply stream ended early.');
  return { choices: [{ message: { content: answer } }] };
}

export async function readPrompt(stream: ReadableStream<string>, signal: AbortSignal, onDelta: (text: string) => void) {
  let answer = '';
  await readChunks(stream, signal, text => { answer += text; onDelta(text); });
  return answer;
}

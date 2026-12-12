// Stop waiting without canceling a shared discussion fetch.
export async function untilAborted<T>(pending: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted();
  let rejectOnAbort: (reason: unknown) => void;
  const canceled = new Promise<never>((_, reject) => { rejectOnAbort = reject; });
  const stop = () => rejectOnAbort(signal.reason);
  signal.addEventListener('abort', stop, { once: true });
  try { return await Promise.race([pending, canceled]); }
  finally { signal.removeEventListener('abort', stop); }
}

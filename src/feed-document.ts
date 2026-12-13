// Counting a destination and opening it use the same HN pages. Keep a short tab-local cache.
const recent = new Map<string, { html: string; time: number }>();

export async function feedDocument(href: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const cached = recent.get(href);
  let html: string;
  if (cached && Date.now() - cached.time < 30_000) {
    html = cached.html;
  } else {
    const response = await fetch(href, { signal, mode: 'same-origin', redirect: 'error' });
    if (!response.ok) throw new Error('Could not load the HN feed');
    html = await response.text();
    signal.throwIfAborted();
    recent.delete(href);
    recent.set(href, { html, time: Date.now() });
    if (recent.size > 24) recent.delete(recent.keys().next().value!);
  }
  return new DOMParser().parseFromString(html, 'text/html');
}

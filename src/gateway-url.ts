export const defaultGateway = 'http://127.0.0.1:4320';

export function gatewayURL(value: string): string {
  const input = value.trim();
  if (!/^https?:\/\//i.test(input) || /[?#\\\s]/.test(input)) throw new Error('Enter a gateway base URL without a query or fragment.');
  let url: URL;
  try { url = new URL(input); } catch { throw new Error('Enter a valid gateway URL.'); }
  if (url.username || url.password) throw new Error('Remove credentials from the URL and use Pair browser.');
  const loopback = url.hostname === 'localhost' || url.hostname === '[::1]' || /^127\.\d+\.\d+\.\d+$/.test(url.hostname);
  if (url.protocol === 'http:' && !loopback) throw new Error('Use HTTPS for a remote gateway, or a loopback URL for a local tunnel.');
  return url.href.replace(/\/+$/, '');
}

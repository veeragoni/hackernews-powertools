import { element } from './hn.js';
import { settings } from './settings.js';

const faviconCache = new Map<string, Promise<ImageBitmap>>();
const visibleIcons = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    visibleIcons.unobserve(target);
    if (target instanceof HTMLCanvasElement) drawFavicon(target);
  }
}, { rootMargin: '120px' });

async function drawFavicon(canvas: HTMLCanvasElement) {
  const src = canvas.dataset.src!;
  try {
    if (!faviconCache.has(src)) {
      // HN restricts external <img> sources. Decode the icon in the userscript.
      const request = GM.xmlHttpRequest({ method: 'GET', url: src, anonymous: true, responseType: 'blob' });
      faviconCache.set(src, request.then(response => {
        if (response.status !== 200 || !response.response.size) throw new Error('Icon unavailable');
        return createImageBitmap(response.response);
      }));
    }
    const bitmap = await faviconCache.get(src)!;
    if (canvas.isConnected) canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } catch {
    canvas.hidden = true;
  }
}

export function renderFavicons() {
  for (const anchor of document.querySelectorAll<HTMLAnchorElement>('#hnmain .titleline > a[href]')) {
    updateFavicon(anchor, new URL(anchor.href));
  }
}

export function updateFavicon(target: HTMLElement, url: URL) {
  let icon = target.querySelector<HTMLImageElement | HTMLCanvasElement>('.hnt-story-icon');
  const hostname = encodeURIComponent(url.hostname);
  const local = url.origin === location.origin;
  const src = local ? location.origin + '/y18.svg' : settings.faviconSource === 'google'
    ? 'https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&size=32&url=https://' + hostname
    : 'https://icons.duckduckgo.com/ip3/' + hostname + '.ico';
  if (icon && (!settings.favicons || icon.dataset.src !== src)) {
    visibleIcons.unobserve(icon);
    icon.remove();
    icon = null;
  }
  if (!settings.favicons || !['http:', 'https:'].includes(url.protocol)) return;
  if (!icon) {
    icon = element(local ? 'img' : 'canvas');
    icon.className = 'hnt-story-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.dataset.src = src;
    icon.width = icon.height = 32;
    if (icon instanceof HTMLImageElement) {
      icon.alt = '';
      icon.src = src;
    } else {
      visibleIcons.observe(icon);
    }
    target.prepend(icon);
  }
  icon.style.width = icon.style.height = settings.faviconSize + 'px';
}

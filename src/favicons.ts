import { element } from './hn.js';
import { settings } from './settings.js';

const faviconCache = new Map<string, Promise<ImageBitmap>>();
const visibleIcons = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    visibleIcons.unobserve(target);
    if (target instanceof HTMLCanvasElement) void drawFavicon(target);
  }
}, { rootMargin: '120px' });

function loadIcon(src: string) {
  let bitmap = faviconCache.get(src);
  if (!bitmap) {
    // HN restricts external image sources. Decode and paint the provider image locally.
    bitmap = GM.xmlHttpRequest({ method: 'GET', url: src, anonymous: true, responseType: 'blob', timeout: 6000 })
      .then(response => {
        if (response.status !== 200 || !response.response.size) throw new Error('Icon unavailable');
        return createImageBitmap(response.response);
      });
    faviconCache.set(src, bitmap);
  }
  return bitmap;
}

// Compare the contrast of the two backdrops against the visible, alpha-weighted artwork.
const linear = Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
});

function iconBackdrop(pixels: Uint8ClampedArray) {
  let light = 0;
  let coverage = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255;
    light += alpha * (0.2126 * linear[pixels[i]] + 0.7152 * linear[pixels[i + 1]] + 0.0722 * linear[pixels[i + 2]]);
    coverage += alpha;
  }
  if (!coverage) return null;
  const luminance = light / coverage;
  const paleContrast = (0.92 + 0.05) / (luminance + 0.05);
  const darkContrast = (luminance + 0.05) / (0.015 + 0.05);
  return paleContrast >= darkContrast ? '#f6f6f2' : '#202124';
}

async function drawFavicon(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) return;
  for (const src of [canvas.dataset.src, canvas.dataset.fallback]) {
    if (!src) continue;
    try {
      const bitmap = await loadIcon(src);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const backdrop = iconBackdrop(context.getImageData(0, 0, canvas.width, canvas.height).data);
      if (!backdrop) {
        drawInitial(canvas, canvas.dataset.hostname!);
        continue;
      }
      canvas.style.setProperty('--hnt-icon-auto', backdrop);
      canvas.dataset.state = 'favicon';
      return;
    } catch {
      // The hostname tile stays visible while the next provider is tried.
    }
  }
  canvas.dataset.state = 'initial';
}

function drawInitial(canvas: HTMLCanvasElement, hostname: string) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const hue = [...hostname].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 0);
  context.fillStyle = 'hsl(' + hue + ' 38% 33%)';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff';
  context.font = 'bold 24px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(hostname.replace(/^www\./, '').charAt(0).toUpperCase(), 16, 16);
  canvas.dataset.state = 'pending';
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
  const google = 'https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&size=32&url=https://' + hostname;
  const duck = 'https://icons.duckduckgo.com/ip3/' + hostname + '.ico';
  const googleFirst = settings.faviconSource === 'google';
  const src = local ? location.origin + '/y18.svg' : googleFirst ? google : duck;
  const fallback = !local && settings.faviconFallback ? (googleFirst ? duck : google) : '';
  if (icon && (!settings.favicons || icon.dataset.src !== src || icon.dataset.fallback !== fallback)) {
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
    icon.dataset.hostname = url.hostname;
    icon.dataset.fallback = fallback;
    icon.width = icon.height = 32;
    if (icon instanceof HTMLImageElement) {
      icon.alt = '';
      icon.src = src;
    } else {
      drawInitial(icon, url.hostname);
      visibleIcons.observe(icon);
    }
    target.prepend(icon);
  }
  icon.dataset.backdrop = settings.faviconBackdrop;
  icon.style.width = icon.style.height = settings.faviconSize + 'px';
}

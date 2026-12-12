import { element } from './hn.js';
import { inboxWidthRange, settings, setSettings, storageKey } from './settings.js';

export function inboxDivider(inbox: HTMLElement) {
  const divider = element('div');
  divider.className = 'splitter';
  divider.tabIndex = 0;
  divider.setAttribute('role', 'separator');
  divider.setAttribute('aria-label', 'Story list width');
  divider.setAttribute('aria-orientation', 'vertical');
  divider.setAttribute('aria-controls', 'story-list');
  divider.setAttribute('aria-valuemin', String(inboxWidthRange.min));
  divider.setAttribute('aria-valuemax', String(inboxWidthRange.max));
  divider.title = 'Drag to resize, or use the left and right arrow keys';
  let width = Number(settings.inboxWidth);
  let drag: { id: number; startX: number; startWidth: number; pixels: number } | undefined;

  function display(value: number) {
    width = Math.max(inboxWidthRange.min, Math.min(inboxWidthRange.max, Math.round(value)));
    inbox.style.setProperty('--list-width', width + '%');
    divider.setAttribute('aria-valuenow', String(width));
    divider.setAttribute('aria-valuetext', width + '% of the inbox');
  }

  function save() {
    const inboxWidth = String(width);
    if (settings.inboxWidth === inboxWidth) return;
    setSettings({ ...settings, inboxWidth });
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null') ?? settings;
      localStorage.setItem(storageKey, JSON.stringify({ ...saved, inboxWidth }));
    } catch { /* Keep the adjusted width for this page when storage is unavailable. */ }
  }

  divider.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    drag = { id: event.pointerId, startX: event.clientX, startWidth: width, pixels: inbox.clientWidth };
    divider.setPointerCapture(event.pointerId);
    inbox.classList.add('resizing');
    divider.focus({ preventScroll: true });
    event.preventDefault();
  });
  divider.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) display(drag.startWidth + (event.clientX - drag.startX) * 100 / drag.pixels);
  });
  divider.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    inbox.classList.remove('resizing');
    save();
  });
  divider.addEventListener('lostpointercapture', () => {
    if (drag) display(drag.startWidth);
    drag = undefined;
    inbox.classList.remove('resizing');
  });
  divider.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? 5 : 1;
    switch (event.key) {
      case 'ArrowLeft': display(width - step); break;
      case 'ArrowRight': display(width + step); break;
      case 'Home': display(inboxWidthRange.min); break;
      case 'End': display(inboxWidthRange.max); break;
      default: return;
    }
    event.preventDefault();
    save();
  });
  return { divider, refresh() { display(Number(settings.inboxWidth)); } };
}

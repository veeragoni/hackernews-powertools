import { element } from './hn.js';
import { settings } from './settings.js';

export function shortcutTarget(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey ||
      event.altKey || (event.shiftKey && event.key !== '?')) return;
  const target = event.composedPath()[0] as HTMLElement;
  if (!target.closest || target.ownerDocument.querySelector('dialog[open]') ||
      target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]')) return;
  return target;
}

export function setupDiscussionHomeShortcut() {
  if (window !== window.top || location.pathname !== '/item') return;
  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'h' || !shortcutTarget(event)) return;
    const enabled = settings.layout === 'inbox' ? settings.inboxKeys : settings.classicKeys;
    if (!enabled) return;
    event.preventDefault();
    if (!event.repeat) location.assign('/');
  });
}

export function shortcutHelp(mode: string, bindings: string[][]) {
  const trigger = element('button', 'Shortcuts');
  trigger.className = 'shortcut-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  const help = element('dialog');
  help.className = 'hnt-shortcut-help';
  help.setAttribute('aria-label', mode + ' keyboard shortcuts');
  const keys = element('dl');
  for (const [key, label] of bindings) {
    const term = element('dt');
    term.append(element('kbd', key));
    keys.append(term, element('dd', label));
  }
  const close = element('button', 'Close');
  close.addEventListener('click', () => help.close());
  help.append(element('h2', mode + ' shortcuts'), keys, close);
  trigger.addEventListener('click', () => help.showModal());
  return { trigger, help };
}

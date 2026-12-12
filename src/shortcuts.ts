import { element, link } from './hn.js';
import { settings } from './settings.js';
import { commentBindings, navigateComment } from './comment-shortcuts.js';

export function shortcutTarget(event: KeyboardEvent, allowReplyEscape = false) {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey ||
      event.altKey || (event.shiftKey && event.key !== '?')) return;
  const target = event.composedPath()[0] as HTMLElement;
  if (!target.closest || target.ownerDocument.querySelector('dialog[open]')) return;
  if (allowReplyEscape && event.key === 'Escape' && target.closest('form[action="comment"]')) return target;
  if (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]')) return;
  return target;
}

export function discussionShortcutControls(trigger: HTMLButtonElement) {
  const controls = element('span');
  controls.className = 'hnt-discussion-shortcuts';
  const home = link('', '/');
  home.append(element('kbd', 'H'), ' to go home');
  controls.append(home, trigger);
  return controls;
}

export function setupDiscussionShortcuts() {
  if (window !== window.top || location.pathname !== '/item') return;
  const { trigger, help } = shortcutHelp('Discussion', [
    ['J / K', 'Next / previous visible comment'],
    ...commentBindings,
    ['H', 'Return to the front page'],
    ['?', 'Show keyboard shortcuts'],
    ['Esc', 'Close shortcut help'],
  ]);
  const controls = discussionShortcutControls(trigger);
  document.querySelector('#hnmain .pagetop')?.append(controls);
  document.body.append(help);
  const enabled = () => settings.layout !== 'classic' ? settings.inboxKeys : settings.classicKeys;
  document.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (!enabled()) return;
    const target = shortcutTarget(event);
    if (!target) return;
    if (key === '?') help.showModal();
    else if (key === 'h') {
      if (!event.repeat) location.assign('/');
    } else if (!navigateComment(key === 'j' ? 'n' : key === 'k' ? 'p' : key, target, event.repeat)) return;
    event.preventDefault();
  });
  return () => {
    controls.hidden = !enabled();
    if (controls.hidden && help.open) help.close();
  };
}

export function shortcutTrigger(help: HTMLDialogElement) {
  const trigger = element('button', 'Shortcuts');
  trigger.type = 'button';
  trigger.className = 'shortcut-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', () => help.showModal());
  return trigger;
}

export function shortcutHelp(mode: string, bindings: string[][]) {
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
  return { trigger: shortcutTrigger(help), help };
}

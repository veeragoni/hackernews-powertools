import type { PageDirection } from './inbox-pager.js';
import { element } from './hn.js';
import { settings } from './settings.js';

interface InboxActions {
  move: (step: number, keepReading: boolean) => void;
  read: (row: Element | null) => void;
  returnToList: () => void;
  page: (direction: PageDirection) => void;
}

export function setupInboxShortcuts(host: HTMLElement, root: ShadowRoot, actions: InboxActions) {
  const trigger = element('button', 'Shortcuts');
  trigger.className = 'shortcut-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  const help = element('dialog');
  help.className = 'shortcut-help';
  help.setAttribute('aria-label', 'Inbox keyboard shortcuts');
  const title = element('h2', 'Inbox shortcuts');
  const keys = element('dl');
  for (const [key, label] of [
    ['J / K', 'Next / previous story'],
    ['↓ / ↑', 'Next / previous story in the list'],
    ['Enter', 'Focus the selected discussion'],
    ['Esc', 'Return to the story list'],
    ['[ / ]', 'Previous / next story page'],
    ['H', 'Return to the front page'],
    ['?', 'Show keyboard shortcuts'],
  ]) {
    const term = element('dt');
    term.append(element('kbd', key));
    keys.append(term, element('dd', label));
  }
  const close = element('button', 'Close');
  close.addEventListener('click', () => help.close());
  help.append(title, keys, close);
  root.append(help);
  trigger.addEventListener('click', () => help.showModal());

  function handle(event: KeyboardEvent) {
    if (!host.isConnected || !settings.inboxKeys || help.open || event.defaultPrevented ||
        event.isComposing || event.metaKey || event.ctrlKey || event.altKey ||
        (event.shiftKey && event.key !== '?')) return;
    const target = event.composedPath()[0] as HTMLElement;
    const doc = target.ownerDocument;
    if (!doc || doc.querySelector('dialog[open]') || target.isContentEditable ||
        target.closest?.('input, textarea, select, [role="textbox"]')) return;
    const inFrame = doc !== document;
    const row = target.closest?.('.story-row') ?? null;
    const onList = !!target.closest?.('.story-list');
    const key = event.key.toLowerCase();

    if (key === '?') {
      help.showModal();
    } else if (key === 'j' || key === 'k' || (onList && (key === 'arrowdown' || key === 'arrowup'))) {
      if (!event.repeat) actions.move(key === 'j' || key === 'arrowdown' ? 1 : -1, inFrame);
    } else if (key === 'h' || key === '[' || key === ']') {
      if (!event.repeat) actions.page(key === 'h' ? 'home' : key === '[' ? 'previous' : 'next');
    } else if (key === 'enter' && !inFrame && (row || target === doc.body)) {
      actions.read(row);
    } else if (key === 'escape' && (inFrame || root.contains(target))) {
      actions.returnToList();
    } else {
      return;
    }
    event.preventDefault();
  }

  document.addEventListener('keydown', handle);
  return {
    trigger,
    listenIn(doc: Document) { doc.addEventListener('keydown', handle); },
    refresh() {
      trigger.hidden = !settings.inboxKeys;
      if (help.open && (!settings.inboxKeys || settings.layout !== 'inbox')) help.close();
    },
  };
}

import type { PageDirection } from './inbox-pager.js';
import { discussionShortcutControls, shortcutHelp, shortcutTarget, shortcutTrigger } from './shortcuts.js';
import { settings } from './settings.js';
import { commentBindings, navigateComment } from './comment-shortcuts.js';

interface InboxActions {
  move: (step: number, keepReading: boolean) => void;
  read: (row: Element | null) => void;
  returnToList: () => void;
  search: () => void;
  page: (direction: PageDirection) => void;
}

export function setupInboxShortcuts(host: HTMLElement, root: ShadowRoot, actions: InboxActions, signal: AbortSignal) {
  const { trigger, help } = shortcutHelp('Inbox', [
    ['J / K', 'Next / previous story'],
    ['↓ / ↑', 'Next / previous story in the list'],
    ['Enter', 'Focus the selected discussion'],
    ...commentBindings,
    ['Esc', 'Close the discussion pane and return to the story list'],
    ['[ / ]', 'Previous / next story page'],
    ['H', 'Return to the front page'],
    ['?', 'Show keyboard shortcuts'],
  ]);
  help.classList.add('shortcut-help');
  root.append(help);
  const discussionControls = discussionShortcutControls(shortcutTrigger(help));

  function handle(event: KeyboardEvent) {
    if (!host.isConnected || !settings.inboxKeys || help.open) return;
    const target = shortcutTarget(event, event.currentTarget !== document);
    if (!target) return;
    const doc = target.ownerDocument;
    const inFrame = doc !== document;
    const row = target.closest?.('.story-row') ?? null;
    const onList = !!target.closest?.('.story-list');
    const key = event.key.toLowerCase();

    if (key === '?') {
      help.showModal();
    } else if (key === '/' && settings.layout === 'explorer') {
      actions.search();
    } else if (inFrame && navigateComment(key, target, event.repeat)) {
      event.preventDefault();
      return;
    } else if (key === 'j' || key === 'k' || (onList && (key === 'arrowdown' || key === 'arrowup'))) {
      if (!event.repeat) actions.move(key === 'j' || key === 'arrowdown' ? 1 : -1, inFrame);
    } else if (key === 'h' || key === '[' || key === ']') {
      if (!event.repeat) actions.page(key === 'h' ? 'home' : key === '[' ? 'previous' : 'next');
    } else if (key === 'enter' && !inFrame && (row || target === doc.body)) {
      actions.read(row);
    } else if (key === 'escape' && (inFrame || root.contains(target) || target === doc.body)) {
      actions.returnToList();
    } else {
      return;
    }
    event.preventDefault();
  }

  document.addEventListener('keydown', handle, { signal });
  return {
    trigger,
    discussionControls,
    listenIn(doc: Document) { doc.addEventListener('keydown', handle, { signal }); },
    refresh() {
      trigger.hidden = !settings.inboxKeys;
      discussionControls.hidden = !settings.inboxKeys;
      if (help.open && (!settings.inboxKeys || settings.layout === 'classic')) help.close();
    },
  };
}

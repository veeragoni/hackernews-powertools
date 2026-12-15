import type { setupCommentPeek } from './hover-reader.js';
import { settings } from './settings.js';
import { shortcutHelp, shortcutTarget } from './shortcuts.js';
import type { StoryListing } from './story-listing.js';

export function setupClassicShortcuts({ table, paging }: StoryListing, peek: ReturnType<typeof setupCommentPeek>, signal: AbortSignal) {
  const bindings = [
    ['J / K', 'Next / previous story'],
    ['↓ / ↑', 'Next / previous story with a title focused'],
    ['Enter', 'Open the focused link'],
    ['C', 'Open the focused story’s discussion'],
    ['[ / ]', 'Previous / next story page'],
    ['H', 'Return to the front page'],
    ['?', 'Show keyboard shortcuts'],
  ];
  if (peek) bindings.splice(4, 0, ['P', 'Preview comments when available'], ['Esc', 'Close the comment preview']);
  const { trigger, help } = shortcutHelp('Classic', bindings);
  trigger.id = 'hnt-classic-shortcuts';
  document.querySelector('#hnmain .pagetop')?.append(trigger);
  document.body.append(help);

  document.addEventListener('keydown', event => {
    if (settings.layout !== 'classic' || !settings.classicKeys) return;
    const target = shortcutTarget(event);
    if (!target) return;
    const key = event.key.toLowerCase();
    if (key !== 'h' && target.closest('#hnt-comment-peek')) return;
    const stories = [...table.querySelectorAll<HTMLTableRowElement>('tr.athing[id]')].flatMap(row => {
      const title = row.querySelector<HTMLAnchorElement>('.titleline > a[href]');
      return title && !row.hidden && /^\d+$/.test(row.id) ? [{ row, title }] : [];
    });
    if (!stories.length) return;
    const row = target.closest('tr');
    const index = row ? stories.findIndex(story => story.row === row || story.row.nextElementSibling === row) : -1;
    const story = stories[index];
    const onTitle = target === story?.title;
    if (key === 'j' || key === 'k' || (onTitle && (key === 'arrowdown' || key === 'arrowup'))) {
      const step = key === 'j' || key === 'arrowdown' ? 1 : -1;
      const next = stories[Math.max(0, Math.min(stories.length - 1, index + step))];
      peek?.close();
      next.title.focus({ preventScroll: true });
      next.row.scrollIntoView({ block: 'nearest' });
    } else if (key === 'c' && story) {
      if (!event.repeat) location.assign('/item?id=' + story.row.id);
    } else if (key === 'p' && story && peek && settings.commentPeek) {
      if (!event.repeat) peek.preview(story.row.id, story.title.textContent.trim());
    } else if (key === '[' || key === ']' || key === 'h') {
      if (!event.repeat) paging.go(key === '[' ? 'previous' : key === ']' ? 'next' : 'home');
    } else if (key === '?') {
      peek?.close();
      help.showModal();
    } else {
      return;
    }
    event.preventDefault();
  }, { signal });
  signal.addEventListener('abort', () => { trigger.remove(); help.remove(); }, { once: true });

  return () => {
    const enabled = settings.layout === 'classic' && settings.classicKeys;
    trigger.hidden = !enabled;
    table.classList.toggle('hnt-classic-keys', enabled);
    if (!enabled && help.open) help.close();
  };
}

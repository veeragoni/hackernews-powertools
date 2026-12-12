import { applyAppearance } from './appearance.js';
import { setupSettings } from './settings-dialog.js';
import { renderDiscussion } from './discussion.js';
import { renderFavicons } from './favicons.js';
import { storyListing } from './story-listing.js';
import { setupClassicShortcuts } from './classic-shortcuts.js';
import { setupDiscussionShortcuts } from './shortcuts.js';
import { setupInbox } from './inbox.js';
import { setupCommentPeek } from './hover-reader.js';
import { setSettings, readSettings, storageKey } from './settings.js';

let refreshInbox: ReturnType<typeof setupInbox>;
let refreshDiscussionShortcuts: ReturnType<typeof setupDiscussionShortcuts>;
let refreshClassic: ReturnType<typeof setupClassicShortcuts> | undefined;
let peek: ReturnType<typeof setupCommentPeek>;
function refreshPage() {
  applyAppearance();
  peek?.refresh();
  refreshClassic?.();
  refreshInbox?.();
  refreshDiscussionShortcuts?.();
  renderFavicons();
  renderDiscussion();
}

function setupPage() {
  if (window.self !== window.top && window.name === 'hnt-inbox-discussion') {
    document.documentElement.classList.add('hnt-inbox-frame');
  }
  setupSettings(refreshPage);
  refreshDiscussionShortcuts = setupDiscussionShortcuts();
  peek = setupCommentPeek();
  const listing = storyListing();
  if (listing) {
    refreshInbox = setupInbox(listing);
    refreshClassic = setupClassicShortcuts(listing, peek);
  }
  refreshPage();

  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    setSettings(readSettings());
    refreshPage();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupPage, { once: true });
} else {
  setupPage();
}

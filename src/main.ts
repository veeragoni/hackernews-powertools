import { applyAppearance } from './appearance.js';
import { setupSettings } from './settings-dialog.js';
import { renderDiscussion } from './discussion.js';
import { renderFavicons } from './favicons.js';
import { setupInbox } from './inbox.js';
import { setupCommentPeek } from './hover-reader.js';
import { setSettings, readSettings, storageKey } from './settings.js';

let refreshInbox: ReturnType<typeof setupInbox>;
let refreshPeek: ReturnType<typeof setupCommentPeek>;
function refreshPage() {
  applyAppearance();
  refreshPeek?.();
  refreshInbox?.();
  renderFavicons();
  renderDiscussion();
}

function setupPage() {
  if (window.self !== window.top && window.name === 'hnt-inbox-discussion') {
    document.documentElement.classList.add('hnt-inbox-frame');
  }
  setupSettings(refreshPage);
  refreshInbox = setupInbox();
  refreshPeek = setupCommentPeek();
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

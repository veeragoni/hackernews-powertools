import { applyAppearance } from './appearance.js';
import { setupSettings } from './settings-dialog.js';
import { renderDiscussion } from './discussion.js';
import { renderFavicons } from './favicons.js';
import { storyListing } from './story-listing.js';
import { setupClassicShortcuts } from './classic-shortcuts.js';
import { setupDiscussionShortcuts } from './shortcuts.js';
import { setupInbox } from './inbox.js';
import { setupCommentPeek } from './hover-reader.js';
import { type Settings, settings, setSettings, readSettings, normalizeSettings, storageKey } from './settings.js';

let refreshInbox: ReturnType<typeof setupInbox>;
let refreshDiscussionShortcuts: ReturnType<typeof setupDiscussionShortcuts>;
let refreshClassic: ReturnType<typeof setupClassicShortcuts> | undefined;
let peek: ReturnType<typeof setupCommentPeek>;
let lastRender: Settings | undefined;
let previewActive = false;
function refreshPage(preview = false) {
  const endingPreview = previewActive && !preview;
  previewActive = preview;
  const previous = lastRender;
  lastRender = settings;
  const changed = (...keys: (keyof Settings)[]) => !previous || keys.some(key => settings[key] !== previous[key]);
  if (changed('theme', 'accent', 'focus', 'touch', 'muteGreenNames') ||
      JSON.stringify(previous?.themePalettes) !== JSON.stringify(settings.themePalettes)) applyAppearance();
  if (changed('commentPeek', 'layout')) peek?.refresh();
  if (changed('classicKeys', 'layout')) refreshClassic?.();
  const icons = changed('favicons', 'faviconSize', 'faviconSource', 'faviconBackdrop', 'faviconFallback');
  if (icons || (endingPreview && settings.layout === 'classic') ||
      changed('layout', 'explorerView', 'explorerSort', 'graphRelation', 'inboxKeys', 'inboxWidth', 'inboxDensity', 'inboxCSS')) {
    refreshInbox?.(preview);
  }
  if (changed('layout', 'classicKeys', 'inboxKeys')) refreshDiscussionShortcuts?.();
  if (icons) renderFavicons();
  renderDiscussion(preview);
  const reader = document.querySelector('#hnt-inbox')?.shadowRoot?.querySelector('iframe');
  if (reader) updateReader(reader);
}

function updateReader(frame: HTMLIFrameElement) {
  frame.contentWindow?.postMessage({ type: 'hnt-reader-settings', values: settings, preview: previewActive }, location.origin);
}

function setupPage() {
  if (window.self !== window.top && window.name === 'hnt-inbox-discussion') {
    document.documentElement.classList.add('hnt-inbox-frame');
    window.addEventListener('message', event => {
      if (event.origin !== location.origin || event.source !== window.parent ||
          event.data?.type !== 'hnt-reader-settings') return;
      setSettings(normalizeSettings(event.data.values));
      refreshPage(event.data.preview === true);
    });
  }
  const syncSettings = setupSettings(refreshPage);
  refreshDiscussionShortcuts = setupDiscussionShortcuts();
  peek = setupCommentPeek();
  const listing = storyListing();
  if (listing) {
    refreshInbox = setupInbox(listing, updateReader);
    refreshClassic = setupClassicShortcuts(listing, peek);
  }
  refreshPage();

  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    if (syncSettings) syncSettings(readSettings());
    else { setSettings(readSettings()); refreshPage(); }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupPage, { once: true });
} else {
  setupPage();
}

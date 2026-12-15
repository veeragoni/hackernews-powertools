import { type ViewChoice, setupLists } from './hn-lists.js';
import { setupCommentList } from './comment-list.js';
import { setupFeedNavigation } from './feed-navigation.js';
import { explorerSection } from './explorer-sections.js';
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

let refreshLists: ReturnType<typeof setupLists>;
let refreshCommentList: ReturnType<typeof setupCommentList>;
let inbox: ReturnType<typeof setupInbox>;
let feedNavigation: ReturnType<typeof setupFeedNavigation> | undefined;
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
  refreshLists?.();
  const changed = (...keys: (keyof Settings)[]) => !previous || keys.some(key => settings[key] !== previous[key]);
  if (changed('theme', 'accent', 'focus', 'touch', 'muteGreenNames') ||
      JSON.stringify(previous?.themePalettes) !== JSON.stringify(settings.themePalettes)) applyAppearance();
  if (changed('commentInsights')) refreshCommentList?.();
  if (changed('commentPeek', 'layout')) peek?.refresh();
  if (changed('classicKeys', 'layout')) refreshClassic?.();
  const icons = changed('favicons', 'faviconSize', 'faviconSource', 'faviconBackdrop', 'faviconFallback');
  const countKey = explorerSection(location.pathname)?.key;
  if ((countKey && changed('explorerCount', countKey, 'explorerAskCount', 'explorerShowCount', 'explorerJobsCount')) || icons || (endingPreview && settings.layout === 'classic') ||
      changed('layout', 'classicGuide', 'classicGuideCount', 'storyInsights', 'explorerView', 'explorerSort', 'graphRelation', 'inboxKeys', 'inboxWidth', 'inboxDensity', 'inboxCSS')) {
    if (settings.layout !== 'explorer') feedNavigation?.cancel();
    inbox?.refresh(preview);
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
  const listing = storyListing();
  refreshLists = setupLists(Boolean(listing));
  const syncSettings = setupSettings(refreshPage);
  refreshDiscussionShortcuts = setupDiscussionShortcuts();
  let lifetime = new AbortController();
  function mountListing(listing: NonNullable<ReturnType<typeof storyListing>>) {
    const { signal } = lifetime;
    peek = setupCommentPeek(signal);
    inbox = setupInbox(listing, updateReader, signal, path => void feedNavigation?.navigate(path), rows => peek?.bindRows(rows));
    refreshClassic = setupClassicShortcuts(listing, peek, signal);
  }
  if (listing) {
    feedNavigation = setupFeedNavigation(() => {
      lifetime.abort();
      lifetime = new AbortController();
      mountListing(storyListing()!);
      lastRender = undefined;
      refreshPage(previewActive);
      window.scrollTo(0, 0);
    }, url => inbox?.pending(url));
    mountListing(listing);
  } else {
    peek = setupCommentPeek(lifetime.signal);
    refreshCommentList = setupCommentList();
  }
  refreshPage();

  document.addEventListener('hnt-choose-view', event => {
    const { layout, explorerView } = (event as CustomEvent<ViewChoice>).detail;
    setSettings({ ...settings, layout, explorerView: explorerView || settings.explorerView });
    try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* The view still changes for this page. */ }
    refreshPage();
  });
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

import { countDefaults } from './explorer-sections.js';
import { defaultGateway, gatewayURL } from './gateway-url.js';
import { type Palette, type Palettes, validPalette, readPalettes } from './palette.js';

export const storageKey = 'hn-tools-settings';

export const inboxWidthRange = { min: 20, max: 65 };

export const defaults = {
  layout: 'classic',
  explorerCount: '30',
  ...countDefaults,
  explorerView: 'cards',
  graphRelation: 'source',
  explorerSort: 'rank',
  inboxWidth: '34',
  classicKeys: true,
  classicGuide: true,
  classicGuideCount: '5',
  storyInsights: true,
  commentInsights: true,
  inboxKeys: true,
  inboxDensity: 'comfortable',
  inboxCSS: '',
  theme: 'dark',
  accent: 'orange',
  focus: false,
  touch: true,
  favicons: true,
  faviconSize: '16',
  faviconBackdrop: 'auto',
  faviconFallback: true,
  faviconSource: 'duckduckgo',
  commentPeek: true,
  peekDelay: '100',
  peekCount: '4',
  peekOrder: 'replies',
  peekLength: 'full',
  readerWidth: '1040',
  readerSize: '16',
  peekAutoClose: false,
  highlightOP: true,
  muteGreenNames: true,
  discussion: true,
  threadSummary: true,
  threadChat: true,
  streamChat: true,
  chatEnterToSend: true,
  rememberThreadChat: true,
  threadChatLayout: 'split',
  summaryLength: 'medium',
  summaryMode: 'auto',
  chatPanelGateway: defaultGateway,
  chatPanelModel: '',
  sharedLinks: true,
  sharedLinksNewTab: true,
  participantCount: true,
  discussionOpen: false,
  threadInsights: true,
  users: true,
  userSort: 'most',
  userLimit: '5',
  threads: true,
  threadSort: 'most',
  threadLimit: '5',
  timeline: true,
  timelineSort: 'oldest',
  timelineOpen: false,
};

export type SettingKey = keyof typeof defaults;
export type Settings = typeof defaults & {
  themePalettes: Palettes;
  savedThemes: Record<string, Palette>;
  profileName?: string;
};

export const choices: Record<string, [string, string][]> = {
  layout: [['classic', 'Classic with hover reader'], ['inbox', 'Story inbox'], ['explorer', 'Story explorer']],
  explorerView: [['cards', 'Cards'], ['graph', 'Graph']],
  graphRelation: [['source', 'Source'], ['author', 'Submitter'], ['kind', 'Story type']],
  explorerSort: [['rank', 'HN rank'], ['points', 'Most points'], ['comments', 'Most comments']],
  inboxDensity: [['compact', 'Compact'], ['comfortable', 'Comfortable']],
  theme: [['dark', 'Dark'], ['light', 'Light'], ['system', 'Match system']],
  faviconBackdrop: [['auto', 'Automatic contrast'], ['light', 'Light'], ['dark', 'Dark'], ['none', 'Transparent']],
  faviconSize: [['12', '12 px'], ['16', '16 px'], ['20', '20 px']],
  faviconSource: [['duckduckgo', 'DuckDuckGo (domain lookup)'], ['google', 'Google (domain lookup)']],
  peekDelay: [['0', 'Immediate'], ['100', '100 ms'], ['250', '250 ms'], ['500', '500 ms']],
  peekOrder: [['replies', 'Most replies first'], ['native', 'Hacker News order']],
  peekCount: [['2', '2'], ['4', '4'], ['8', '8']],
  readerWidth: [['800', '800 px'], ['1040', '1040 px'], ['1360', '1360 px']],
  readerSize: [['14', '14 px'], ['16', '16 px'], ['18', '18 px'], ['20', '20 px']],
  peekLength: [['full', 'Full text'], ['180', '180 characters'], ['420', '420 characters'], ['800', '800 characters']],
  threadChatLayout: [['split', 'Chat on the right'], ['inline', 'Chat below tools']],
  summaryMode: [['auto', 'Automatic'], ['browser', 'Browser AI only'], ['chatpanel', 'ChatPanel']],
  summaryLength: [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']],
  userSort: [
    ['most', 'Most comments first'],
    ['least', 'Fewest comments first'],
    ['name', 'Username A–Z'],
    ['nameDesc', 'Username Z–A'],
  ],
  threadSort: [
    ['most', 'Most replies first'],
    ['least', 'Fewest replies first'],
    ['oldest', 'Oldest first'],
    ['newest', 'Newest first'],
    ['native', 'Hacker News order'],
  ],
  timelineSort: [['oldest', 'Oldest first'], ['newest', 'Newest first']],
  limit: [['5', '5'], ['10', '10'], ['20', '20'], ['all', 'All']],
};

export function readSettings() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
  } catch {
    // Use defaults when storage is unavailable or contains invalid JSON.
  }

  const values = normalizeSettings(saved);
  if (typeof saved?.profileName === 'string') values.profileName = saved.profileName;
  return values;
}

export function normalizeSettings(saved?: Partial<Settings> | null): Settings {
  const result: Record<string, string | boolean> = {};
  for (const [key, fallback] of Object.entries(defaults)) {
    result[key] = fallback;
    const value = saved?.[key as SettingKey];
    if (key === 'explorerCount' || key === 'classicGuideCount' || Object.hasOwn(countDefaults, key)) {
      const count = Number(value);
      if (typeof value === 'string' && Number.isSafeInteger(count) && count >= 1) result[key] = String(count);
      continue;
    }
    if (key === 'accent') {
      if (value === 'orange' || value === 'blue' || (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value))) result[key] = value;
      continue;
    }
    if (key === 'inboxWidth') {
      const width = Number(value);
      if (typeof value === 'string' && Number.isInteger(width) && width >= inboxWidthRange.min && width <= inboxWidthRange.max) {
        result[key] = String(width);
      }
      continue;
    }
    if (key === 'chatPanelGateway') {
      if (typeof value === 'string') {
        try { result[key] = gatewayURL(value); } catch { /* Use the local default for invalid stored settings. */ }
      }
      continue;
    }
    if (key === 'chatPanelModel') {
      if (typeof value === 'string' && value.length <= 256) result[key] = value.trim();
      continue;
    }
    if (key === 'inboxCSS') {
      if (typeof value === 'string') result[key] = value;
      continue;
    }
    if (typeof fallback === 'boolean') {
      if (typeof value === 'boolean') result[key] = value;
    } else {
      const options = key.endsWith('Limit') ? choices.limit : choices[key];
      if (typeof value === 'string' && options.some(([option]) => option === value)) result[key] = value;
    }
  }
  const savedThemes = Object.fromEntries(
    Object.entries(saved?.savedThemes || {}).filter(([name, palette]) =>
      name.trim() && name.length <= 40 && validPalette(palette)),
  );
  return { ...defaults, ...result, themePalettes: readPalettes(saved?.themePalettes), savedThemes };
}

export let settings = readSettings();

export function setSettings(values: Settings) {
  settings = values;
}

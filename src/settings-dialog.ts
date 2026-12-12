import { element, link } from './hn.js';
import { type SettingKey, type Settings, normalizeSettings, inboxWidthRange, choices, defaults, settings, setSettings, storageKey } from './settings.js';
import { setupProfiles } from './profiles.js';
import { chatPanelSettings } from './chatpanel-settings.js';
import { themeStudio } from './theme-studio.js';

export function setupSettings(refreshPage: () => void) {
  const header = document.querySelector('#hnmain .pagetop');
  if (!header) return;

  const opener = element('button', 'HN settings');
  opener.id = 'hnt-settings-button';
  opener.type = 'button';
  opener.setAttribute('aria-haspopup', 'dialog');
  opener.setAttribute('aria-controls', 'hnt-settings');
  header.append(opener);

  const dialog = element('dialog');
  dialog.id = 'hnt-settings';
  dialog.setAttribute('aria-labelledby', 'hnt-settings-title');
  const form = element('form');
  const heading = element('h2', 'HN settings');
  heading.id = 'hnt-settings-title';
  const intro = element('header');
  const contribute = link('Contribute on GitHub ↗', 'https://github.com/veeragoni/hackernews-powertools');
  contribute.target = '_blank';
  contribute.rel = 'noopener';
  intro.append(heading, contribute);
  form.append(intro);

  const fields = new Map<SettingKey, HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement>();

  function group(parent: HTMLElement, title: string) {
    const fieldset = element('fieldset');
    fieldset.append(element('legend', title));
    parent.append(fieldset);
    return fieldset;
  }

  function addField(parent: HTMLElement, key: SettingKey, label: string, options?: [string, string][]) {
    const control = element(options ? 'select' : 'input');
    if (control instanceof HTMLSelectElement) {
      for (const [value, text] of options!) control.add(new Option(text, value));
    } else {
      control.type = 'checkbox';
    }
    const row = element('label', label);
    row.append(control);
    parent.append(row);
    fields.set(key, control);
  }

  const profiles = group(form, 'Profiles');
  const appearance = group(form, 'Appearance and reading');
  addField(appearance, 'theme', 'Theme', choices.theme);
  addField(appearance, 'accent', 'Default header accent', choices.accent);
  addField(appearance, 'focus', 'Focus Reading');
  addField(appearance, 'touch', 'Larger vote and collapse targets on touch screens');

  const layout = group(form, 'Story layout');
  addField(layout, 'layout', 'Story list view', choices.layout);
  addField(layout, 'classicKeys', 'Enable classic keyboard shortcuts');
  addField(layout, 'explorerView', 'Explorer default view', choices.explorerView);
  addField(layout, 'graphRelation', 'Default graph grouping', choices.graphRelation);
  addField(layout, 'explorerSort', 'Explorer default sort', choices.explorerSort);
  const width = element('input');
  width.type = 'number';
  width.min = String(inboxWidthRange.min);
  width.max = String(inboxWidthRange.max);
  width.required = true;
  const widthLabel = element('label', 'Inbox list width (%)');
  widthLabel.append(width);
  layout.append(widthLabel);
  fields.set('inboxWidth', width);
  addField(layout, 'inboxDensity', 'Inbox row spacing', choices.inboxDensity);
  addField(layout, 'inboxKeys', 'Enable inbox keyboard shortcuts');
  const css = element('textarea');
  css.rows = 4;
  css.spellcheck = false;
  css.placeholder = '.story-title { font-family: Georgia, serif; }';
  const cssLabel = element('label', 'Custom inbox CSS');
  cssLabel.append(css);
  layout.append(cssLabel);
  fields.set('inboxCSS', css);

  const stories = group(form, 'Story links');
  addField(stories, 'favicons', 'Show website favicons beside story titles');
  addField(stories, 'faviconSize', 'Favicon size', choices.faviconSize);
  addField(stories, 'faviconBackdrop', 'Favicon backdrop', choices.faviconBackdrop);
  addField(stories, 'faviconSource', 'Load favicons from', choices.faviconSource);
  addField(stories, 'faviconFallback', 'Try the other provider for missing favicons');
  addField(stories, 'commentPeek', 'Preview comments on front-page links');
  addField(stories, 'peekDelay', 'Hover delay', choices.peekDelay);
  addField(stories, 'peekOrder', 'Preview thread order', choices.peekOrder);
  addField(stories, 'peekCount', 'Threads shown initially', choices.peekCount);
  addField(stories, 'peekLength', 'Comment length', choices.peekLength);
  addField(stories, 'readerWidth', 'Maximum reader width', choices.readerWidth);
  addField(stories, 'readerSize', 'Reader text size', choices.readerSize);
  addField(stories, 'peekAutoClose', 'Close when the pointer leaves the preview');

  const studio = themeStudio(group(form, 'Theme Studio'), fields.get('theme')!, fields.get('accent')!);

  const authors = group(form, 'Authors');
  addField(authors, 'highlightOP', 'Highlight the original poster');
  addField(authors, 'muteGreenNames', 'Use the normal link color for green usernames');

  const tools = group(form, 'Hacker News tools');
  addField(tools, 'discussion', 'Show the Discussion Tools panel');
  addField(tools, 'threadSummary', 'Show thread summary');
  addField(tools, 'threadChat', 'Show discussion chat');
  addField(tools, 'rememberThreadChat', 'Remember chat for each discussion');
  addField(tools, 'chatEnterToSend', 'Press Enter to send chat messages');
  addField(tools, 'streamChat', 'Stream discussion chat replies');
  addField(tools, 'threadChatLayout', 'Discussion chat layout', choices.threadChatLayout);
  addField(tools, 'summaryMode', 'AI provider', choices.summaryMode);
  const chatPanel = chatPanelSettings(tools, dialog);
  fields.set('chatPanelGateway', chatPanel.gateway);
  fields.set('chatPanelModel', chatPanel.model);
  addField(tools, 'summaryLength', 'AI summary length', choices.summaryLength);
  addField(tools, 'sharedLinks', 'Show shared links');
  addField(tools, 'sharedLinksNewTab', 'Open shared links and mentions in a new tab');
  addField(tools, 'participantCount', 'Show the distinct participant count');

  const toolOptions = group(tools, 'Panel options');
  addField(toolOptions, 'discussionOpen', 'Start with the panel expanded');
  addField(toolOptions, 'users', 'Show commenter rankings');
  addField(toolOptions, 'threads', 'Show thread rankings');
  addField(toolOptions, 'timeline', 'Show the timeline');

  const userOptions = group(toolOptions, 'Commenter ranking');
  addField(userOptions, 'userSort', 'Sort by', choices.userSort);
  addField(userOptions, 'userLimit', 'Show up to', choices.limit);

  const threadOptions = group(toolOptions, 'Thread ranking');
  addField(threadOptions, 'threadSort', 'Sort by', choices.threadSort);
  addField(threadOptions, 'threadLimit', 'Show up to', choices.limit);

  const timelineOptions = group(toolOptions, 'Timeline');
  addField(timelineOptions, 'timelineSort', 'Sort by', choices.timelineSort);
  addField(timelineOptions, 'timelineOpen', 'Start with the timeline expanded');

  const status = element('p');
  status.setAttribute('role', 'status');
  status.hidden = true;

  const footer = element('footer');
  const reset = element('button', 'Reset to defaults');
  const cancel = element('button', 'Cancel');
  const save = element('button', 'Save changes');
  reset.type = cancel.type = 'button';
  save.type = 'submit';
  footer.append(reset, cancel, save);
  form.append(status, footer);
  dialog.append(form);
  document.body.append(dialog);

  function updateDisabledFields() {
    const summaryEnabled = (fields.get('threadSummary') as HTMLInputElement).checked;
    const chatEnabled = (fields.get('threadChat') as HTMLInputElement).checked;
    fields.get('chatEnterToSend')!.disabled = !chatEnabled;
    fields.get('rememberThreadChat')!.disabled = !chatEnabled;
    fields.get('streamChat')!.disabled = fields.get('threadChatLayout')!.disabled = !chatEnabled;
    const aiEnabled = summaryEnabled || chatEnabled;
    fields.get('summaryLength')!.disabled = !summaryEnabled;
    fields.get('summaryMode')!.disabled = !aiEnabled;
    chatPanel.group.disabled = !aiEnabled || fields.get('summaryMode')!.value === 'browser';
    fields.get('sharedLinksNewTab')!.disabled = !(fields.get('sharedLinks') as HTMLInputElement).checked;
    for (const key of ['explorerView', 'graphRelation', 'explorerSort'] as const) {
      fields.get(key)!.disabled = fields.get('layout')!.value !== 'explorer';
    }
    fields.get('classicKeys')!.disabled = fields.get('layout')!.value !== 'classic';
    for (const key of ['inboxWidth', 'inboxDensity', 'inboxKeys', 'inboxCSS'] as const) {
      fields.get(key)!.disabled = fields.get('layout')!.value === 'classic';
    }
    for (const key of ['faviconSize', 'faviconSource', 'faviconFallback', 'faviconBackdrop'] as const) fields.get(key)!.disabled = !(fields.get('favicons') as HTMLInputElement).checked;
    for (const key of ['peekDelay', 'peekOrder', 'peekCount', 'peekLength', 'readerWidth', 'readerSize', 'peekAutoClose'] as const) fields.get(key)!.disabled = !(fields.get('commentPeek') as HTMLInputElement).checked;
    toolOptions.disabled = !(fields.get('discussion') as HTMLInputElement).checked;
    userOptions.disabled = !(fields.get('users') as HTMLInputElement).checked;
    threadOptions.disabled = !(fields.get('threads') as HTMLInputElement).checked;
    timelineOptions.disabled = !(fields.get('timeline') as HTMLInputElement).checked;
  }

  function fill(values: Settings) {
    chatPanel.fill(values.chatPanelGateway, values.chatPanelModel);
    for (const [key, control] of fields) {
      if (control instanceof HTMLInputElement && control.type === 'checkbox') control.checked = Boolean(values[key]);
      else control.value = String(values[key]);
    }
    status.hidden = true;
    updateDisabledFields();
    studio.fill(values);
  }

  function readDraft() {
    const draft: Record<string, string | boolean> = {};
    for (const [key, control] of fields) {
      draft[key] = control instanceof HTMLInputElement && control.type === 'checkbox' ? control.checked : control.value;
    }
    return normalizeSettings({ ...draft, ...studio.read() });
  }

  const refreshProfiles = setupProfiles(profiles, readDraft, (values, key) => {
    fill(values);
    saveSettings(values, key);
  });

  opener.addEventListener('click', () => {
    fill(settings);
    refreshProfiles(settings);
    dialog.showModal();
    profiles.querySelector('select')?.focus();
  });

  form.addEventListener('change', updateDisabledFields);
  cancel.addEventListener('click', () => dialog.close());
  reset.addEventListener('click', () => fill(normalizeSettings(defaults)));

  form.addEventListener('submit', event => {
    event.preventDefault();
    saveSettings(readDraft());
  });

  function saveSettings(draft: Settings, profileName = settings.profileName) {
    setSettings({ ...draft, profileName });
    refreshPage();

    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
      dialog.close();
    } catch {
      status.textContent = 'Applied to this page. Browser storage was unavailable, so the changes could not be saved.';
      status.hidden = false;
    }
  }
}

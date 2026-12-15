import { accentColor } from './palette.js';
import { explorerSections } from './explorer-sections.js';
import { element, link } from './hn.js';
import { type SettingKey, type Settings, normalizeSettings, inboxWidthRange, choices, defaults, settings, setSettings, storageKey } from './settings.js';
import { setupProfiles } from './profiles.js';
import { chatPanelSettings } from './chatpanel-settings.js';
import { themeStudio } from './theme-studio.js';

export function setupSettings(refreshPage: (preview: boolean) => void) {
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
  dialog.setAttribute('closedby', 'any');
  // Older browsers support Escape on modal dialogs but lack native backdrop dismissal.
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    function outside(event: MouseEvent) {
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < left || event.clientX >= right ||
        event.clientY < top || event.clientY >= bottom);
    }
    let startedOutside = false;
    dialog.addEventListener('pointerdown', event => { startedOutside = outside(event); });
    dialog.addEventListener('click', event => {
      if (startedOutside && outside(event)) dialog.close();
      startedOutside = false;
    });
  }
  const form = element('form');
  const heading = element('h2', 'HN settings');
  heading.id = 'hnt-settings-title';
  const intro = element('header');
  const contribute = link('Contribute on GitHub ↗', 'https://github.com/veeragoni/hackernews-powertools');
  contribute.target = '_blank';
  contribute.rel = 'noopener';
  const viewPage = element('button', 'View page');
  viewPage.type = 'button';
  function showControls(visible: boolean) {
    dialog.classList.toggle('hnt-view-page', !visible);
    viewPage.textContent = visible ? 'View page' : 'Back to settings';
    viewPage.setAttribute('aria-expanded', String(visible));
  }
  viewPage.addEventListener('click', () => showControls(dialog.classList.contains('hnt-view-page')));
  intro.append(heading, contribute, viewPage);
  const workspace = element('div');
  workspace.className = 'hnt-settings-workspace';
  workspace.id = 'hnt-settings-workspace';
  viewPage.setAttribute('aria-controls', workspace.id);
  const navigation = element('nav');
  navigation.setAttribute('aria-label', 'Settings sections');
  const picker = element('select');
  picker.className = 'hnt-section-picker';
  picker.setAttribute('aria-label', 'Settings section');
  const pages = element('div');
  pages.className = 'hnt-settings-pages';
  workspace.append(navigation, picker, pages);
  form.append(intro, workspace);

  function selectSection(id: string) {
    for (const page of pages.children) (page as HTMLElement).hidden = page.id !== id;
    for (const button of navigation.querySelectorAll('button')) {
      if (button.getAttribute('aria-controls') === id) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
    picker.value = id;
    pages.scrollTop = 0;
  }
  picker.addEventListener('change', () => selectSection(picker.value));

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

  function section(title: string) {
    const page = element('section');
    page.id = 'hnt-section-' + title.toLowerCase().replaceAll(' ', '-');
    const label = element('h3', title);
    label.id = page.id + '-title';
    page.setAttribute('aria-labelledby', label.id);
    page.append(label);
    pages.append(page);
    const button = element('button', title);
    button.type = 'button';
    button.setAttribute('aria-controls', page.id);
    button.addEventListener('click', () => selectSection(page.id));
    navigation.append(button);
    picker.add(new Option(title, page.id));
    return page;
  }

  const appearance = section('Appearance and reading');
  addField(appearance, 'theme', 'Theme', choices.theme);
  const accent = element('input');
  accent.type = 'color';
  const accentLabel = element('label', 'Default header accent');
  accentLabel.append(accent);
  appearance.append(accentLabel);
  fields.set('accent', accent);
  addField(appearance, 'focus', 'Focus Reading');
  addField(appearance, 'touch', 'Larger vote and collapse targets on touch screens');

  const layout = section('Story layout');
  const listOptions = group(layout, 'Story list');
  addField(listOptions, 'layout', 'Story list view', choices.layout);
  addField(listOptions, 'classicKeys', 'Enable classic keyboard shortcuts');
  addField(listOptions, 'classicGuide', 'Show discussion and jobs guides in wide Classic view');
  addField(listOptions, 'storyInsights', 'Show story insights in the discussion guide');
  addField(listOptions, 'commentInsights', 'Show insights beside comment lists on wide screens');
  storyCount(listOptions, 'classicGuideCount', 'Threads in the discussion guide', true);
  const explorerOptions = group(layout, 'Story explorer');
  explorerOptions.append(element('p', 'These apply when the story list view is Story explorer.'));
  addField(explorerOptions, 'explorerView', 'Explorer default view', choices.explorerView);
  addField(explorerOptions, 'graphRelation', 'Default graph grouping', choices.graphRelation);
  addField(explorerOptions, 'explorerSort', 'Explorer default sort', choices.explorerSort);
  function storyCount(parent: HTMLElement, key: SettingKey, label: string, required: boolean) {
    const input = element('input');
    input.type = 'number';
    input.min = '1';
    input.max = String(Number.MAX_SAFE_INTEGER);
    input.required = required;
    if (!required) input.placeholder = 'Use default';
    const row = element('label', label);
    row.append(input);
    parent.append(row);
    fields.set(key, input);
  }
  storyCount(listOptions, 'explorerCount', 'Default stories per section', true);
  const overrides = element('details');
  overrides.append(element('summary', 'Story counts by section'));
  for (const { key, label } of explorerSections) storyCount(overrides, key, label, false);
  listOptions.append(overrides);
  const inboxOptions = group(layout, 'Story inbox');
  const width = element('input');
  width.type = 'number';
  width.min = String(inboxWidthRange.min);
  width.max = String(inboxWidthRange.max);
  width.required = true;
  const widthLabel = element('label', 'Inbox list width (%)');
  widthLabel.append(width);
  inboxOptions.append(widthLabel);
  fields.set('inboxWidth', width);
  addField(inboxOptions, 'inboxDensity', 'Inbox row spacing', choices.inboxDensity);
  addField(inboxOptions, 'inboxKeys', 'Enable inbox keyboard shortcuts');
  const css = element('textarea');
  css.rows = 4;
  css.spellcheck = false;
  css.placeholder = '.story-title { font-family: Georgia, serif; }';
  const cssLabel = element('label', 'Custom inbox CSS');
  cssLabel.append(css);
  inboxOptions.append(cssLabel);
  fields.set('inboxCSS', css);

  const stories = section('Story links');
  const iconOptions = group(stories, 'Website icons');
  addField(iconOptions, 'favicons', 'Show website favicons beside story titles');
  addField(iconOptions, 'faviconSize', 'Favicon size', choices.faviconSize);
  addField(iconOptions, 'faviconBackdrop', 'Favicon backdrop', choices.faviconBackdrop);
  addField(iconOptions, 'faviconSource', 'Load favicons from', choices.faviconSource);
  addField(iconOptions, 'faviconFallback', 'Try the other provider for missing favicons');
  const peekOptions = group(stories, 'Comment preview');
  addField(peekOptions, 'commentPeek', 'Preview comments on front-page links');
  addField(peekOptions, 'peekDelay', 'Hover delay', choices.peekDelay);
  addField(peekOptions, 'peekOrder', 'Preview thread order', choices.peekOrder);
  addField(peekOptions, 'peekCount', 'Threads shown initially', choices.peekCount);
  addField(peekOptions, 'peekLength', 'Comment length', choices.peekLength);
  addField(peekOptions, 'readerWidth', 'Maximum reader width', choices.readerWidth);
  addField(peekOptions, 'readerSize', 'Reader text size', choices.readerSize);
  addField(peekOptions, 'peekAutoClose', 'Close when the pointer leaves the preview');

  const studio = themeStudio(section('Theme Studio'), fields.get('theme')!, fields.get('accent')!, previewChanges);

  const authors = section('Authors');
  addField(authors, 'highlightOP', 'Highlight the original poster');
  addField(authors, 'muteGreenNames', 'Use the normal link color for green usernames');

  const tools = section('Hacker News tools');
  const panelOptions = group(tools, 'Panels');
  addField(panelOptions, 'discussion', 'Show the Discussion Tools panel');
  addField(panelOptions, 'threadSummary', 'Show thread summary');
  addField(panelOptions, 'threadChat', 'Show discussion chat');
  const aiOptions = group(tools, 'Summary and chat');
  addField(aiOptions, 'rememberThreadChat', 'Remember chat for each discussion');
  addField(aiOptions, 'chatEnterToSend', 'Press Enter to send chat messages');
  addField(aiOptions, 'streamChat', 'Stream discussion chat replies');
  addField(aiOptions, 'threadChatLayout', 'Summary and chat position', choices.threadChatLayout);
  addField(aiOptions, 'summaryMode', 'AI provider', choices.summaryMode);
  const chatPanel = chatPanelSettings(tools, dialog);
  fields.set('chatPanelGateway', chatPanel.gateway);
  fields.set('chatPanelModel', chatPanel.model);
  addField(aiOptions, 'summaryLength', 'AI summary length', choices.summaryLength);
  addField(panelOptions, 'sharedLinks', 'Show shared links');
  addField(panelOptions, 'sharedLinksNewTab', 'Open shared links and mentions in a new tab');
  addField(panelOptions, 'participantCount', 'Show the distinct participant count');

  addField(panelOptions, 'discussionOpen', 'Start with Hacker News tools expanded');
  const toolOptions = group(tools, 'Rankings and timeline');
  addField(toolOptions, 'threadInsights', 'Show discussion insights');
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

  const profiles = section('Profiles');
  selectSection(appearance.id);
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
    fields.get('streamChat')!.disabled = !chatEnabled;
    const aiEnabled = summaryEnabled || chatEnabled;
    fields.get('threadChatLayout')!.disabled = !aiEnabled;
    fields.get('summaryLength')!.disabled = !summaryEnabled;
    fields.get('summaryMode')!.disabled = !aiEnabled;
    chatPanel.group.disabled = !aiEnabled || fields.get('summaryMode')!.value === 'browser';
    fields.get('sharedLinksNewTab')!.disabled = !(fields.get('sharedLinks') as HTMLInputElement).checked;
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
      else control.value = key === 'accent' ? accentColor(values.accent) : String(values[key]);
    }
    status.hidden = true;
    updateDisabledFields();
    studio.fill(values);
  }

  function readDraft(preview = false) {
    const draft: Record<string, string | boolean> = {};
    for (const [key, control] of fields) {
      if (preview && !control.validity.valid) {
        draft[key] = settings[key];
        continue;
      }
      if (key === 'accent' && control.value === accentColor(settings.accent).toLowerCase()) {
        draft[key] = settings.accent;
        continue;
      }
      draft[key] = control instanceof HTMLInputElement && control.type === 'checkbox' ? control.checked : control.value;
    }
    return normalizeSettings({ ...draft, ...studio.read() });
  }

  let baseline: Settings | undefined;
  let previewing = false;
  function apply(values: Settings, preview = false) {
    if (JSON.stringify(values) === JSON.stringify(settings) && (!previewing || preview)) return;
    previewing = preview;
    setSettings(values);
    refreshPage(preview);
  }

  function previewChanges() {
    if (dialog.open && baseline) apply({ ...readDraft(true), profileName: baseline.profileName }, true);
  }

  const refreshProfiles = setupProfiles(profiles, readDraft, (values, key) => {
    fill(values);
    saveSettings(values, key);
  });

  function openSettings() {
    if (dialog.open) return;
    // close events are queued; finish any prior dismissal before a synchronous reopen.
    if (baseline) apply(baseline);
    baseline = settings;
    showControls(true);
    fill(settings);
    refreshProfiles(settings);
    dialog.showModal();
    if (picker.getClientRects().length) picker.focus();
    else navigation.querySelector<HTMLButtonElement>('[aria-current]')?.focus();
  }
  opener.addEventListener('click', openSettings);
  document.addEventListener('hnt-open-guide-settings', event => {
    openSettings();
    selectSection(layout.id);
    const field = fields.get((event as CustomEvent<SettingKey>).detail)!;
    const details = field.closest('details');
    if (details) details.open = true;
    field.focus();
  });

  form.addEventListener('invalid', event => {
    if (event.target !== form.querySelector('input:invalid, select:invalid, textarea:invalid')) return;
    const section = (event.target as HTMLElement).closest('section');
    if (section?.hidden) selectSection(section.id);
    const details = (event.target as HTMLElement).closest('details');
    if (details) details.open = true;
  }, true);
  form.addEventListener('input', previewChanges);
  form.addEventListener('change', () => { updateDisabledFields(); previewChanges(); });
  dialog.addEventListener('close', () => {
    if (dialog.open || !baseline) return;
    apply(baseline);
    baseline = undefined;
  });
  cancel.addEventListener('click', () => dialog.close());
  reset.addEventListener('click', () => {
    fill(normalizeSettings(defaults));
    previewChanges();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    saveSettings(readDraft());
  });

  function saveSettings(draft: Settings, profileName = settings.profileName) {
    const values = { ...draft, profileName };
    try {
      localStorage.setItem(storageKey, JSON.stringify(values));
    } catch {
      apply(values, true);
      status.textContent = 'Browser storage is unavailable. Your changes are still in preview.';
      status.hidden = false;
      return;
    }
    apply(values);
    baseline = undefined;
    dialog.close();
  }

  return (latest: Settings) => {
    if (!dialog.open || !baseline) { baseline = undefined; apply(latest); return; }
    // Retain local edits while adopting untouched values saved by another tab.
    const edits = Object.entries(readDraft(true)).filter(([key, value]) =>
      JSON.stringify(value) !== JSON.stringify(baseline![key as keyof Settings]));
    baseline = latest;
    fill({ ...latest, ...Object.fromEntries(edits) });
    previewChanges();
  };
}

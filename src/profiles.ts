import { element, link } from './hn.js';
import { type Settings, type SettingKey, defaults, normalizeSettings } from './settings.js';

export function setupProfiles(container: HTMLElement, readDraft: () => Settings, apply: (values: Settings, name: string) => void) {
  const prefix = 'hn-tools-profile:';
  const builtIn = 'Thread reader';
  const builtinSettings = normalizeSettings(defaults);
  const picker = element('select');
  const name = element('input');
  name.maxLength = 40;
  const file = element('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.hidden = true;
  const message = element('p');
  message.setAttribute('role', 'status');
  const actions = element('div');
  actions.className = 'hnt-theme-actions';
  const selectLabel = element('label', 'Saved profile');
  const nameLabel = element('label', 'Profile name');
  selectLabel.append(picker);
  nameLabel.append(name);
  container.append(selectLabel, nameLabel, actions, file, message);

  function button(label: string, action: () => void) {
    const control = element('button', label);
    control.type = 'button';
    control.addEventListener('click', action);
    actions.append(control);
  }

  function getProfile(key: string) {
    if (key === builtIn) return builtinSettings;
    const value = localStorage.getItem(prefix + key);
    if (!value) throw new Error('Missing profile');
    return normalizeSettings(JSON.parse(value));
  }

  function list(selected: string, values?: Settings) {
    picker.replaceChildren(new Option('Choose a profile', ''), new Option(builtIn, builtIn));
    let matched = '';
    try {
      const names = Object.keys(localStorage).filter(key => key.startsWith(prefix))
        .map(key => key.slice(prefix.length)).sort((a, b) => a.localeCompare(b));
      for (const key of names) picker.add(new Option(key, key));
      if (values) {
        const snapshot = JSON.stringify(normalizeSettings(values));
        const candidates = [...names, builtIn];
        if (values.profileName && candidates.includes(values.profileName)) candidates.unshift(values.profileName);
        matched = candidates.find(key => JSON.stringify(getProfile(key)) === snapshot) || '';
      }
    } catch {
      message.textContent = 'Saved profiles could not be read in this browser.';
    }
    picker.value = selected || matched;
    name.value = picker.value === builtIn ? '' : picker.value;
  }

  picker.addEventListener('change', () => {
    name.value = picker.value === builtIn ? '' : picker.value;
    message.textContent = '';
  });

  button('Save profile', () => {
    if (name.form && !name.form.reportValidity()) return;
    const key = name.value.trim();
    if (!key || key === builtIn) {
      message.textContent = 'Enter a name for your profile. Thread reader is built in.';
      name.focus();
      return;
    }
    try {
      if (localStorage.getItem(prefix + key) && picker.value !== key) {
        message.textContent = 'That name is in use. Select the existing profile to update it, or choose a new name.';
        return;
      }
      localStorage.setItem(prefix + key, JSON.stringify(normalizeSettings(readDraft())));
      list(key);
      message.textContent = 'Saved “' + key + '” with the settings shown below.';
    } catch {
      message.textContent = 'Browser storage could not save this profile.';
    }
  });

  button('Apply profile', () => {
    if (!picker.value) { message.textContent = 'Choose a saved profile first.'; return; }
    try {
      apply(getProfile(picker.value), picker.value);
    } catch {
      message.textContent = 'This profile could not be applied.';
    }
  });

  button('Export JSON', () => {
    if (!picker.value) { message.textContent = 'Choose a saved profile to export.'; return; }
    try {
      const data = { format: 'hackernews-powertools-profile', version: 1, name: picker.value, settings: getProfile(picker.value) };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const download = link('Download', url);
      download.download = (data.name.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 40) || 'hn-profile') + '.json';
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      message.textContent = 'This profile could not be exported.';
    }
  });

  button('Import JSON', () => file.click());
  file.addEventListener('change', async () => {
    const upload = file.files?.[0];
    if (!upload) return;
    try {
      const data = JSON.parse(await upload.text());
      if (data?.format !== 'hackernews-powertools-profile' || data.version !== 1 ||
          typeof data.name !== 'string' || !data.name.trim() || data.name.length > 40 ||
          !data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) throw new Error();
      const values = normalizeSettings(data.settings);
      if (!Object.keys(defaults).some(key => Object.hasOwn(data.settings, key)) ||
          Object.keys(defaults).some(key => Object.hasOwn(data.settings, key) && data.settings[key] !== values[key as SettingKey])) throw new Error();
      let key = data.name.trim();
      for (let n = 2; key === builtIn || localStorage.getItem(prefix + key) !== null; n++) {
        const suffix = ' (' + n + ')';
        key = data.name.trim().slice(0, 40 - suffix.length) + suffix;
      }
      localStorage.setItem(prefix + key, JSON.stringify(values));
      list(key);
      message.textContent = 'Imported “' + key + '”. Select Apply profile to use it.';
    } catch {
      message.textContent = 'Import failed. Choose a version 1 Power Tools profile and check browser storage.';
    } finally {
      file.value = '';
    }
  });
  return (values: Settings) => {
    message.textContent = '';
    list('', values);
  };
}

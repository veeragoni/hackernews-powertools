import { element } from './hn.js';
import type { Settings } from './settings.js';
import { type Palette, type ColorRole, type Palettes, roles, colorRoles, presets, presetPalette, autoMatch, readPalettes, setPalette, contrast, systemTheme } from './palette.js';

export function themeStudio(container: HTMLElement, theme: { value: string }, accent: HTMLElement & { value: string }, onPaletteChange: () => void) {
  const slot = element('select');
  slot.add(new Option('Light', 'light'));
  slot.add(new Option('Dark', 'dark'));
  const selector = element('select');

  function labelControl(text: string, control: HTMLElement) {
    const label = element('label', text);
    label.append(control);
    container.append(label);
  }

  labelControl('Edit palette for', slot);
  labelControl('Palette', selector);

  const preview = element('div');
  preview.className = 'hnt-theme-preview';
  const story = element('p', 'A sample Hacker News story');
  story.append(element('br'), element('small', '42 points · 18 comments'));
  const links = element('p');
  const unvisited = element('span', 'Comment link');
  unvisited.className = 'hnt-preview-link';
  const visited = element('span', 'Visited link');
  visited.className = 'hnt-preview-visited';
  links.append(unvisited, ' · ', visited);
  const reply = element('p');
  reply.className = 'hnt-preview-op';
  reply.append(element('span', 'OP'), 'Thanks for reading.');
  preview.append(element('strong', 'Hacker News'), story, links, reply);

  const contrastStatus = element('p');
  container.append(preview, contrastStatus);
  const auto = element('button', 'Auto-match colors');
  auto.type = 'button';
  container.append(auto);

  const inputs = new Map<ColorRole, { hex: HTMLInputElement; swatch: HTMLInputElement }>();
  const colors = element('div');
  colors.className = 'hnt-palette-colors';
  container.append(colors);
  for (const key of roles) {
    const text = colorRoles[key];
    const hex = element('input');
    hex.type = 'text';
    hex.maxLength = 7;
    hex.className = 'hnt-theme-hex';
    hex.setAttribute('aria-label', `${text} hex value`);
    const swatch = element('input');
    swatch.type = 'color';
    swatch.setAttribute('aria-label', `${text} color picker`);
    const row = element('div');
    row.className = 'hnt-theme-color-row';
    const label = element('label', text);
    label.append(hex);
    row.append(label, swatch);
    colors.append(row);
    inputs.set(key, { hex, swatch });

    hex.addEventListener('input', () => {
      const value = hex.value.trim();
      const valid = /^#[\da-f]{6}$/i.test(value);
      hex.setCustomValidity(valid ? '' : 'Enter a color like #ff6600.');
      if (valid) {
        swatch.value = value.toLowerCase();
        saveColor(key, swatch.value);
      }
    });
    swatch.addEventListener('input', () => {
      hex.value = swatch.value;
      hex.setCustomValidity('');
      saveColor(key, swatch.value);
    });
  }

  const actions = element('div');
  actions.className = 'hnt-theme-actions';
  const name = element('input');
  name.type = 'text';
  name.placeholder = 'Theme name';
  name.maxLength = 40;
  name.setAttribute('aria-label', 'Theme name');
  const saveNamed = element('button', 'Add named theme');
  saveNamed.type = 'button';
  actions.append(name, saveNamed);
  const message = element('p');
  message.setAttribute('role', 'status');
  container.append(actions, message);

  let palettes: Palettes;
  let savedThemes: Map<string, Palette>;

  function currentPalette() {
    const custom = palettes[slot.value === 'dark' ? 'dark' : 'light'];
    if (custom) return custom;
    const base = presetPalette(slot.value === 'light' ? 'Classic HN' : 'Warm Dark');
    if (accent.value === 'blue') base.header = '#79b8f6';
    return base;
  }

  function refreshPreview(palette: Palette) {
    setPalette(preview, palette);
    const checks = (['text', 'muted', 'link', 'visited', 'op'] as const).map(key => contrast(palette[key], palette.surface));
    checks.push(contrast(palette.text, palette.reply), contrast(palette.op, palette.reply));
    const minimum = Math.min(...checks);
    contrastStatus.textContent = minimum >= 4.5
      ? `Lowest text contrast: ${minimum.toFixed(1)}:1 (meets 4.5:1).`
      : `Lowest text contrast: ${minimum.toFixed(1)}:1. Aim for at least 4.5:1.`;
  }

  function showPalette() {
    const palette = currentPalette();
    for (const [key, { hex, swatch }] of inputs) {
      hex.value = palette[key];
      hex.setCustomValidity('');
      swatch.value = palette[key].toLowerCase();
    }
    refreshPreview(palette);
  }

  function updateSelector(value: string) {
    selector.replaceChildren(new Option('Default appearance', 'default'));
    if (palettes[slot.value === 'dark' ? 'dark' : 'light']) selector.add(new Option('Assigned palette', 'assigned'));
    for (const preset of Object.keys(presets)) selector.add(new Option(preset, `preset:${preset}`));
    for (const saved of savedThemes.keys()) selector.add(new Option(saved, `saved:${saved}`));
    selector.value = value;
  }

  function showSlot() {
    updateSelector(palettes[slot.value === 'dark' ? 'dark' : 'light'] ? 'assigned' : 'default');
    showPalette();
    message.textContent = '';
  }

  function saveColor(key: ColorRole, color: string) {
    const palette = { ...currentPalette(), [key]: color };
    palettes[slot.value === 'dark' ? 'dark' : 'light'] = palette;
    updateSelector('assigned');
    refreshPreview(palette);
  }

  slot.addEventListener('change', showSlot);
  accent.addEventListener('change', () => {
    if (!palettes[slot.value === 'dark' ? 'dark' : 'light']) showPalette();
  });
  selector.addEventListener('change', () => {
    const value = selector.value;
    if (value === 'default') {
      palettes[slot.value === 'dark' ? 'dark' : 'light'] = null;
      showSlot();
    } else if (value !== 'assigned') {
      const [kind, ...parts] = value.split(':');
      const key = parts.join(':');
      palettes[slot.value === 'dark' ? 'dark' : 'light'] = kind === 'preset' ? presetPalette(key) : { ...savedThemes.get(key)! };
      showPalette();
    }
  });
  auto.addEventListener('click', () => {
    palettes[slot.value === 'dark' ? 'dark' : 'light'] = autoMatch(currentPalette());
    updateSelector('assigned');
    showPalette();
    onPaletteChange();
  });
  saveNamed.addEventListener('click', () => {
    const key = name.value.trim();
    if (!key || savedThemes.has(key) || Object.hasOwn(presets, key)) {
      message.textContent = 'Enter a new, unique theme name.';
      name.focus();
      return;
    }
    if ([...inputs.values()].some(({ hex }) => !hex.reportValidity())) return;
    const palette = { ...currentPalette() };
    savedThemes.set(key, palette);
    palettes[slot.value === 'dark' ? 'dark' : 'light'] = palette;
    updateSelector(`saved:${key}`);
    name.value = '';
    onPaletteChange();
    message.textContent = 'Theme added. Select Save changes to keep it.';
  });

  return {
    fill(values: Settings) {
      palettes = readPalettes(values.themePalettes);
      savedThemes = new Map(Object.entries(values.savedThemes || {}));
      slot.value = theme.value === 'system' ? (systemTheme.matches ? 'dark' : 'light') : theme.value;
      name.value = '';
      showSlot();
    },
    read() {
      return { themePalettes: palettes, savedThemes: Object.fromEntries(savedThemes) };
    },
  };
}

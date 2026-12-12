import { element } from './hn.js';
import { systemTheme, setPalette } from './palette.js';
import { settings } from './settings.js';
import css from './base.css';
import shortcutHelpCSS from './shortcut-help.css';
import faviconCSS from './favicon.css';

const style = element('style');
style.id = 'hn-tools-v17-style';
style.textContent = css + faviconCSS + shortcutHelpCSS;

export function applyAppearance() {
  const root = document.documentElement;
  if (!root) return;

  const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemTheme.matches);
  const palette = settings.themePalettes[dark ? 'dark' : 'light'];
  root.classList.toggle('hnt-dark', dark);
  root.classList.toggle('hnt-custom', Boolean(palette));
  setPalette(root, palette);
  root.classList.toggle('hnt-blue', settings.accent === 'blue');
  root.classList.toggle('hnt-focus', settings.focus);
  root.classList.toggle('hnt-touch', settings.touch);
  root.classList.toggle('hnt-mute-green', settings.muteGreenNames);
  if (!style.isConnected) root.append(style);
}

if (document.documentElement) {
  applyAppearance();
} else {
  const observer = new MutationObserver(() => {
    if (!document.documentElement) return;
    observer.disconnect();
    applyAppearance();
  });
  observer.observe(document, { childList: true });
}

systemTheme.addEventListener('change', applyAppearance);

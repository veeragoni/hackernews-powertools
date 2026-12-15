import { element } from './hn.js';
import type { SettingKey } from './settings.js';

// The frame shared by the guides that sit beside the Classic list on wide screens.
export function guidePanel(table: HTMLTableElement, name: string, setting: SettingKey) {
  const wide = matchMedia('(min-width: 1100px)');
  const grid = element('div');
  grid.className = 'hnt-guide-layout';
  const panel = element('aside');
  panel.className = 'hnt-guide';
  panel.setAttribute('aria-label', name);
  const heading = element('div');
  heading.className = 'hnt-guide-heading';
  const configure = element('button', 'Settings');
  configure.type = 'button';
  configure.setAttribute('aria-label', name + ' settings');
  configure.setAttribute('aria-haspopup', 'dialog');
  configure.setAttribute('aria-controls', 'hnt-settings');
  configure.addEventListener('click', () =>
    document.dispatchEvent(new CustomEvent('hnt-open-guide-settings', { detail: setting })));
  heading.append(element('h2', name), configure);
  const scope = element('p');
  panel.append(heading, scope);
  return {
    wide, grid, panel, scope,
    attach() {
      table.before(grid);
      grid.append(table, panel);
    },
    detach() {
      if (grid.parentNode) grid.replaceWith(table);
    },
  };
}

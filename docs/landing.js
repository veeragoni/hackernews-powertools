const themeKey = 'hn-power-tools-site-theme';
const root = document.documentElement;

function applyTheme(value) {
  root.dataset.theme = value === 'light' || value === 'dark' ? value : 'system';
}

try {
  applyTheme(localStorage.getItem(themeKey));
} catch {
  applyTheme('system');
}

document.addEventListener('DOMContentLoaded', () => {
  const theme = document.getElementById('theme');
  function syncThemeSwitch() {
    theme.querySelector(`input[value="${root.dataset.theme}"]`).checked = true;
  }
  syncThemeSwitch();
  theme.hidden = false;
  theme.addEventListener('change', event => {
    applyTheme(event.target.value);
    try {
      localStorage.setItem(themeKey, root.dataset.theme);
    } catch { /* The choice still applies to this page. */ }
  });
  window.addEventListener('storage', event => {
    if (event.key === themeKey || event.key === null) {
      applyTheme(event.newValue);
      syncThemeSwitch();
    }
  });

  const nav = document.getElementById('examples-nav');
  const links = Array.from(nav.querySelectorAll('a'));
  const screens = document.querySelector('.screens');
  const viewer = document.getElementById('screenshot-viewer');
  if (typeof viewer.showModal === 'function') {
    const preview = viewer.querySelector('img');
    let opener;
    for (const link of screens.querySelectorAll('a[href^="screenshots/"]')) {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        preview.alt = link.querySelector('img')?.alt || link.textContent.trim();
        preview.src = link.href;
        viewer.showModal();
      });
    }
    let pressedBackdrop = false;
    viewer.addEventListener('pointerdown', event => { pressedBackdrop = event.target === viewer; });
    viewer.addEventListener('click', event => {
      if (pressedBackdrop && event.target === viewer) viewer.close();
    });
    viewer.addEventListener('close', () => {
      opener?.focus({ preventScroll: true });
      opener = undefined;
    });
  }
  const picker = document.createElement('select');
  picker.setAttribute('aria-labelledby', 'features');
  for (const group of nav.querySelectorAll('.feature-group')) {
    const options = document.createElement('optgroup');
    options.label = group.querySelector('h3').textContent;
    for (const link of group.querySelectorAll('a')) {
      options.append(new Option(link.textContent, link.hash));
    }
    picker.append(options);
  }
  nav.before(picker);

  function show(hash) {
    const active = links.find(link => link.hash === hash) || links[0];
    for (const link of links) {
      const current = link === active;
      document.getElementById(link.hash.slice(1)).hidden = !current;
      if (current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    picker.value = active.hash;
  }

  function choose(hash) {
    if (location.hash !== hash) history.pushState(null, '', hash);
    show(hash);
  }

  nav.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    choose(link.hash);
  });
  picker.addEventListener('change', () => choose(picker.value));
  window.addEventListener('hashchange', () => show(location.hash));
  screens.dataset.enhanced = '';
  show(location.hash);
});

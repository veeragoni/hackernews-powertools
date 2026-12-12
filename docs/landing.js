for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const choices = gallery.querySelectorAll('[data-caption]');
  const frame = gallery.querySelector('figure a');
  const image = frame.querySelector('img');
  const caption = gallery.querySelector('figcaption');
  for (const choice of choices) {
    choice.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      frame.href = choice.href;
      image.src = choice.href;
      image.alt = choice.dataset.alt;
      frame.setAttribute('aria-label', image.alt + ' — open full size');
      caption.textContent = choice.dataset.caption;
      for (const item of choices) {
        if (item === choice) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
      }
    });
  }
}

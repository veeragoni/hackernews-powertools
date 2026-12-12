import { element } from './hn.js';

export function summaryButton(text: string) {
  const button = element('button');
  button.type = 'button';
  button.className = 'hnt-ai-action';
  const label = element('span', text);
  const ns = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(ns, 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('width', '18');
  icon.setAttribute('height', '18');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  const stars = document.createElementNS(ns, 'path');
  stars.setAttribute('fill', 'currentColor');
  stars.setAttribute('d', 'M10 3c1.3 5.5 2.8 7.2 8 8.5-5.2 1.3-6.7 3-8 8.5-1.3-5.5-2.8-7.2-8-8.5C7.2 10.2 8.7 8.5 10 3ZM19 1l1.1 3.2L23 5.3l-2.9 1.1L19 9.5l-1.1-3.1L15 5.3l2.9-1.1L19 1Z');
  icon.append(stars);
  button.append(icon, label);
  return { button, label };
}

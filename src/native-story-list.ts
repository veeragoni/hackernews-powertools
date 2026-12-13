import { element } from './hn.js';

export function nativeStoryRows(row: HTMLTableRowElement) {
  const group = [row];
  const meta = row.nextElementSibling;
  if (meta instanceof HTMLTableRowElement && meta.querySelector('.subtext')) group.push(meta);
  const spacer = group.at(-1)!.nextElementSibling;
  if (spacer instanceof HTMLTableRowElement && spacer.classList.contains('spacer')) group.push(spacer);
  return group;
}

export function nativeStoryList<T extends { nativeRows: HTMLTableRowElement[] }>(first: T[]) {
  const end = document.createComment('end of story list');
  first.at(-1)!.nativeRows.at(-1)!.after(end);
  let current = new Set(first);
  return (batch: T[]) => {
    const next = new Set(batch);
    for (const story of current) {
      if (!next.has(story)) for (const row of story.nativeRows) row.remove();
    }
    // A batch always extends or trims the same ranked list.
    for (const story of batch) {
      if (!current.has(story)) end.before(...story.nativeRows);
    }
    current = next;
  };
}

export function nativeMoreLink(table: HTMLTableElement) {
  const existing = table.querySelector<HTMLAnchorElement>('a.morelink[href]');
  if (existing) return existing;
  const row = table.insertRow();
  row.insertCell().colSpan = 2;
  const cell = row.insertCell();
  cell.className = 'title';
  const more = element('a', 'More');
  more.className = 'morelink';
  cell.append(more);
  return more;
}

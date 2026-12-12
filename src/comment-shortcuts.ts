export const commentBindings = [
  ['N / P', 'Next / previous visible comment'],
  ['. / ,', 'Next / previous top-level thread'],
  ['U', 'Focus the parent comment'],
  ['X', 'Collapse or expand the focused comment'],
];

export function navigateComment(key: string, target: HTMLElement, repeat: boolean) {
  if (!['n', 'p', '.', ',', 'u', 'x'].includes(key)) return false;
  const tree = target.ownerDocument.querySelector('.comment-tree');
  if (!tree) return false;
  const selector = 'tr.comtr[id]';
  const current = target.closest<HTMLTableRowElement>(selector);
  if (key === 'x') {
    const toggle = current?.querySelector<HTMLAnchorElement>('.comhead a.togg');
    if (!toggle) return false;
    if (!repeat) toggle.click();
    return true;
  }
  if (key === 'u' && !current) return false;

  const backward = key === 'p' || key === ',' || key === 'u';
  const step = backward ? 'previousElementSibling' : 'nextElementSibling';
  const depth = (row: Element) => Number(row.querySelector('.ind')?.getAttribute('indent'));
  const parentDepth = key === 'u' && current ? depth(current) - 1 : null;
  let row: Element | null;
  if (current) row = current[step];
  else if (backward) {
    const rows = tree.querySelectorAll(selector);
    row = rows.item(rows.length - 1);
  } else row = tree.querySelector(selector);
  for (; row; row = row[step]) {
    if (!row.matches(selector) || !row.getClientRects().length) continue;
    if (parentDepth !== null && depth(row) !== parentDepth) continue;
    if ((key === '.' || key === ',') && depth(row) !== 0) continue;
    const comment = row as HTMLTableRowElement;
    comment.tabIndex = -1;
    comment.focus({ preventScroll: true });
    (comment.querySelector('.comhead') || comment).scrollIntoView({ block: 'nearest' });
    return true;
  }
  return false;
}

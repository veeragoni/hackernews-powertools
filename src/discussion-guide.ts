import { guidePanel } from './guide-panel.js';
import { element, link } from './hn.js';
import { showRows } from './insights.js';
import type { StoryDetails } from './story-facts.js';
import { storyInsights } from './story-insights.js';
import { settings } from './settings.js';

interface GuideStory extends StoryDetails {
  id: string;
  nativeTitle: HTMLAnchorElement;
  nativeRows: HTMLTableRowElement[];
}

export function postingTime(title: string | null) {
  const iso = title?.split(' ')[0];
  if (!iso || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ?$/.test(iso)) return NaN;
  return Date.parse(iso.endsWith('Z') ? iso : iso + 'Z');
}

export function rankedDiscussions<T extends { comments: number; postedAt: number }>(stories: T[], recent: boolean, now: number, limit: number) {
  return stories.flatMap((story, index) => {
    if (story.comments <= 0) return [];
    const hours = (now - story.postedAt) / 3_600_000;
    if (recent && !(hours >= 0 && hours <= 24)) return [];
    const value = recent ? story.comments / Math.max(hours, 1) : story.comments;
    return [{ story, index, value }];
  }).sort((a, b) => b.value - a.value || a.index - b.index).slice(0, limit);
}

export function discussionGuide(table: HTMLTableElement, signal: AbortSignal) {
  const { wide, grid, panel, scope, attach, detach: unmount } = guidePanel(table, 'Discussion guide', 'classicGuideCount');
  const modes = element('div');
  modes.className = 'hnt-guide-modes';
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Rank discussions');
  const most = element('button', 'Most discussed');
  const active = element('button', 'New and active');
  most.type = active.type = 'button';
  modes.append(most, active);
  const method = element('p');
  method.className = 'hnt-guide-method';
  const picks = element('ol');
  const note = element('p');
  note.className = 'hnt-guide-note';
  const charts = storyInsights(paint);
  scope.setAttribute('role', 'status');
  panel.append(modes, method, picks, note, charts.root);

  const ns = 'http://www.w3.org/2000/svg';
  const connector = document.createElementNS(ns, 'svg');
  connector.classList.add('hnt-guide-connector');
  connector.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('r', '3');
  connector.append(path, dot);

  let batch: GuideStory[] = [];
  let recent = false;
  let limit = Number(settings.classicGuideCount);
  let withInsights = settings.storyInsights;
  let target: { story: GuideStory; pick: HTMLElement } | undefined;
  let frame = 0;
  function draw() {
    frame = 0;
    connector.style.display = 'none';
    if (!target) return;
    const { story, pick } = target;
    const origin = grid.getBoundingClientRect();
    const row = (story.nativeTitle.closest('.titleline') || story.nativeTitle).getBoundingClientRect();
    const item = pick.getBoundingClientRect();
    const rail = panel.getBoundingClientRect();
    const y = (row.top + row.bottom) / 2;
    const headline = pick.querySelector('a')!.getBoundingClientRect();
    const endY = (headline.top + headline.bottom) / 2;
    if (y < 0 || y > innerHeight || endY < rail.top || endY > Math.min(rail.bottom, innerHeight)) return;
    const start = Math.min(row.right + 5, table.getBoundingClientRect().right + 2) - origin.left;
    const end = item.left - origin.left - 5;
    const elbow = rail.left - origin.left - 12;
    path.setAttribute('d', `M ${start} ${y - origin.top} H ${elbow} V ${endY - origin.top} H ${end}`);
    dot.setAttribute('cx', String(start));
    dot.setAttribute('cy', String(y - origin.top));
    connector.style.display = 'block';
  }
  function scheduleDraw() {
    if (target && !frame) frame = requestAnimationFrame(draw);
  }
  function mark(story?: GuideStory, pick?: HTMLElement) {
    target?.story.nativeRows[0].classList.remove('hnt-guide-target');
    target = story && pick ? { story, pick } : undefined;
    if (target) {
      target.story.nativeRows[0].classList.add('hnt-guide-target');
      scheduleDraw();
    } else connector.style.display = 'none';
  }
  table.addEventListener('focusout', event => {
    if (event.target === target?.story.nativeTitle) mark();
  }, { signal });
  window.addEventListener('scroll', scheduleDraw, { passive: true, signal });
  panel.addEventListener('scroll', scheduleDraw, { passive: true, signal });
  window.addEventListener('resize', scheduleDraw, { passive: true, signal });

  function paint() {
    mark();
    charts.root.hidden = !settings.storyInsights;
    const matches = settings.storyInsights ? charts.paint(batch) : undefined;
    showRows(batch, index => !matches || matches[index]);
    const shown = batch.filter((_, index) => !matches || matches[index]);
    const filtered = matches && charts.filters.size > 0;
    const ranked = rankedDiscussions(shown, recent, Date.now(), limit);
    const total = shown.reduce((sum, story) => sum + story.comments, 0);
    scope.textContent = (filtered ? 'Showing ' + shown.length + ' of ' : '') + batch.length.toLocaleString() +
      (filtered ? ' stories: ' + charts.chosen() : ' loaded stories') + ' · ' + total.toLocaleString() + ' comments';
    most.setAttribute('aria-pressed', String(!recent));
    active.setAttribute('aria-pressed', String(recent));
    method.hidden = !recent;
    method.textContent = 'Comments per hour for stories posted in the last 24 hours. The first hour counts as one.';
    const items = document.createDocumentFragment();
    for (const { story, value } of ranked) {
      const pick = element('li');
      const discussion = link(story.title, '/item?id=' + story.id);
      const rank = story.nativeRows[0].querySelector('.rank')?.textContent?.match(/\d+/)?.[0] || String(batch.indexOf(story) + 1);
      const locate = element('button', '← #' + rank);
      locate.type = 'button';
      locate.className = 'hnt-guide-locate';
      locate.title = 'Locate story #' + rank + ' in the list';
      locate.setAttribute('aria-label', locate.title + ': ' + story.title);
      locate.addEventListener('click', () => {
        story.nativeTitle.focus({ preventScroll: true });
        story.nativeTitle.scrollIntoView({ block: 'center' });
        mark(story, pick);
      });
      const metric = element('div');
      metric.className = 'hnt-guide-metric';
      const track = element('span');
      track.className = 'hnt-guide-track';
      track.setAttribute('aria-hidden', 'true');
      const bar = element('span');
      bar.style.width = (100 * value / ranked[0].value) + '%';
      track.append(bar);
      const rate = value < 0.1 ? '<0.1' : value.toLocaleString(undefined, { maximumFractionDigits: 1 });
      metric.append(track, element('span', recent ? rate + ' comments/h' :
        story.comments.toLocaleString() + (story.comments === 1 ? ' comment' : ' comments')));
      pick.append(discussion, locate, metric);
      pick.addEventListener('pointerenter', () => mark(story, pick));
      pick.addEventListener('focusin', () => mark(story, pick));
      pick.addEventListener('pointerleave', () => {
        if (target?.pick === pick && !pick.matches(':focus-within') && document.activeElement !== story.nativeTitle) mark();
      });
      pick.addEventListener('focusout', event => { if (!pick.contains(event.relatedTarget as Node | null)) mark(); });
      items.append(pick);
    }
    picks.replaceChildren(items);
    note.textContent = '';
    if (!ranked.length) {
      note.textContent = recent ? 'No stories posted in the last 24 hours have comments.' : 'These stories have no comments yet.';
    } else if (!recent) {
      const leaders = ranked.slice(0, 3);
      const share = Math.round(100 * leaders.reduce((sum, { story }) => sum + story.comments, 0) / total);
      const subject = leaders.length === 1 ? 'The top thread has' : 'The top ' + leaders.length + ' threads have';
      note.textContent = subject + ' ' + share + '% of ' + (filtered ? 'comments on these stories.' : 'loaded comments.');
    }
    note.hidden = !note.textContent;
  }

  function mode(value: boolean) {
    if (recent === value) return;
    recent = value;
    paint();
  }
  most.addEventListener('click', () => mode(false));
  active.addEventListener('click', () => mode(true));
  function detach() {
    mark();
    showRows(batch);
    unmount();
  }
  function refresh(next = batch) {
    const nextLimit = Number(settings.classicGuideCount);
    const changed = batch !== next || limit !== nextLimit || withInsights !== settings.storyInsights;
    withInsights = settings.storyInsights;
    limit = nextLimit;
    batch = next;
    if (settings.layout !== 'classic' || !settings.classicGuide || !wide.matches ||
        !(settings.storyInsights ? batch.length : batch.some(story => story.comments > 0))) {
      detach();
    } else if (!grid.isConnected) {
      attach();
      grid.append(connector);
      paint();
    } else if (changed) paint();
  }
  wide.addEventListener('change', () => refresh(), { signal });
  signal.addEventListener('abort', () => { detach(); cancelAnimationFrame(frame); }, { once: true });
  return refresh;
}

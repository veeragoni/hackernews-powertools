import type { Facts } from './facets.js';
import { guidePanel } from './guide-panel.js';
import { element } from './hn.js';
import { insights, plural, showRows } from './insights.js';
import { ageBuckets, batchName, batchOrder, batchYear, jobFacts, jobsPerWeek, unstatedRole } from './job-facts.js';
import { settings } from './settings.js';

interface Job {
  title: string;
  url: URL;
  postedAt: number;
  nativeRows: HTMLTableRowElement[];
}

export function jobsGuide(table: HTMLTableElement, signal: AbortSignal) {
  const { wide, grid, panel, scope, attach, detach: unmount } = guidePanel(table, 'Jobs guide', 'explorerJobsCount');
  scope.setAttribute('role', 'status');
  const hint = element('p', 'Select a role, batch or any other bar to filter the list.');
  const charts = insights('job', 'jobs', paint);
  panel.append(hint, charts.root);
  let batch: Job[] = [];

  function batchNote(facts: Facts[], now: number) {
    const companies = new Map(facts.flatMap(job => job.company.length && job.batch.length ? [[job.company[0], job.batch[0]]] : []));
    const since = new Date(now).getFullYear() - 1;
    const young = [...companies.values()].filter(name => batchYear(name) >= since).length;
    return young + ' of ' + plural(companies.size, 'YC company', 'YC companies') + ' joined YC in ' + since + ' or later.';
  }

  function paint() {
    const now = Date.now();
    const facts = batch.map(job => jobFacts(job, now));
    charts.update(facts);
    const { counts, group, bars, columns, chips, filters } = charts;
    showRows(batch, index => charts.matches(facts[index]));
    const shown = facts.filter(charts.matches).length;
    scope.textContent = filters.size ? 'Showing ' + shown + ' of ' + plural(batch.length, 'job') + ': ' + charts.chosen() :
      plural(batch.length, 'loaded job') + ' from ' + plural(counts('company').length, 'company', 'companies');
    hint.hidden = Boolean(filters.size);

    const unstatedLast = (entry: { value: string }) => Number(entry.value === unstatedRole);
    const sections = [group('Roles', bars('role', counts('role').sort((a, b) => unstatedLast(a) - unstatedLast(b))),
      'A job that names several roles counts in each.')];
    const batches = counts('batch').sort((a, b) => batchOrder(b.value) - batchOrder(a.value));
    if (batches.length) sections.push(group('YC batch', chips('batch', batches, batchName), batchNote(facts, now)));
    if (counts('age').length) {
      const rate = jobsPerWeek(batch.map(job => job.postedAt));
      sections.push(group('Time since posting', columns('age', ageBuckets, value => 'Posted ' + value + ' ago'),
        rate === undefined ? undefined : 'About ' + plural(Math.max(1, Math.round(rate)), 'new job') + ' a week.'));
    }
    if (counts('level').length) sections.push(group('Level', bars('level')));
    if (counts('place').length) {
      const unstated = facts.filter(job => !job.place.length).length;
      sections.push(group('Location', bars('place'),
        unstated ? plural(unstated, 'job title') + (unstated === 1 ? ' does' : ' do') + ' not give a location.' : undefined));
    }
    const repeats = counts('company').filter(({ total }) => total > 1);
    if (repeats.length) sections.push(group('Companies with several posts', bars('company', repeats)));
    charts.show(sections);
  }

  function detach() {
    showRows(batch);
    unmount();
  }
  function refresh(next = batch) {
    const changed = batch !== next;
    batch = next;
    if (settings.layout !== 'classic' || !settings.classicGuide || !wide.matches || !batch.length) {
      detach();
    } else if (!grid.isConnected) {
      attach();
      paint();
    } else if (changed) paint();
  }
  wide.addEventListener('change', () => refresh(), { signal });
  signal.addEventListener('abort', detach, { once: true });
  return refresh;
}

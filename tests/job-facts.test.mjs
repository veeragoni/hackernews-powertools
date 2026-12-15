import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  stdin: { contents: "export * from './src/job-facts.ts'; export * from './src/facets.ts';", resolveDir: process.cwd() },
  bundle: true, write: false, format: 'esm',
});
const { ageBucket, batchName, batchOrder, facetCounts, jobFacts, jobsPerWeek, matchesFilters } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const now = Date.UTC(2026, 11, 15);
const day = 86_400_000;
const facts = (title, href = 'https://example.com/', days = 2) => jobFacts({ title, url: new URL(href), postedAt: now - days * day }, now);

test('a title gives its company, batch, roles, level and location', () => {
  assert.deepEqual(facts('Artie (YC S23) Is Hiring Senior/Staff Engineers and Enterprise AES in NYC'), {
    company: ['Artie'], batch: ['S23'], age: ['1–3d'], role: ['Engineering', 'Sales and GTM'], level: ['Senior or staff'], place: ['New York'],
  });
});

test('company names do not count as roles and product engineers are engineers', () => {
  assert.deepEqual(facts('Sales AI, Design (YC W25) Is Hiring Founding Product Engineers').role, ['Engineering']);
  assert.deepEqual(facts('Great Question (YC W21) Is Hiring').role, ['Role not stated']);
});

test('a career link supplies the role that a short title leaves out', () => {
  const job = facts('Evidence (YC S21) Is Hiring', 'https://www.ycombinator.com/companies/evidence/jobs/1xb9PpP-founding-gtm-lead');
  assert.deepEqual([job.role, job.level], [['Sales and GTM'], ['Founding', 'Lead or manager']]);
});

test('posts that are not job ads have no level or batch', () => {
  const job = facts('YC wrote software to run our internship expo – and an 8-bit SIM to show it off');
  assert.deepEqual([job.role, job.level, job.batch, job.company], [['Role not stated'], [], [], []]);
});

test('age buckets start at their lower limit and ignore unknown dates', () => {
  assert.deepEqual([0, 1, 3, 7, 14, 28].map(days => ageBucket(now - days * day, now)), ['<1d', '1–3d', '3–7d', '1–2w', '2–4w', '4w+']);
  assert.equal(ageBucket(NaN, now), undefined);
});

test('batches sort by season within a year', () => {
  assert.deepEqual(['F25', 'W26', 'S25', 'X25', 'P26', 'W25'].sort((a, b) => batchOrder(a) - batchOrder(b)), ['W25', 'X25', 'S25', 'F25', 'W26', 'P26']);
  assert.equal(batchName('P26'), 'Spring 2026');
});

test('each group counts jobs under the filters chosen in the other groups', () => {
  const jobs = [facts('A (YC W25) is hiring engineers'), facts('B (YC S24) is hiring engineers'), facts('C (YC W25) is hiring designers')];
  const filters = new Map([['batch', 'W25']]);
  const counts = facet => facetCounts(jobs, facet, filters).map(({ value, count, total }) => [value, count, total]);
  assert.deepEqual(counts('role'), [['Engineering', 1, 2], ['Design', 1, 1]]);
  assert.deepEqual(counts('batch'), [['W25', 2, 2], ['S24', 1, 1]]);
  assert.deepEqual(jobs.map(job => matchesFilters(job, filters)), [true, false, true]);
});

test('the weekly rate needs at least two dated jobs', () => {
  assert.equal(jobsPerWeek([now, now - 7 * day, now - 14 * day, NaN]), 1);
  assert.equal(jobsPerWeek([now]), undefined);
});

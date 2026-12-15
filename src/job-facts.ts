import { type Facts, matching } from './facets.js';

export const unstatedRole = 'Role not stated';
export const ageBuckets = ['<1d', '1–3d', '3–7d', '1–2w', '2–4w', '4w+'];
const ageLimits = [1, 3, 7, 14, 28];

// A title can name several roles, so a job can match more than one of these.
const roles: [string, RegExp][] = [
  ['Engineering', /\b(engineers?|engineering|eng|EMs?|developers?(?! relations)|SWEs?|MTS|full.?stack|back.?end|front.?end)\b/i],
  ['AI, ML and research', /\b(ML|machine learning|data scientists?|research(ers?)?|applied AI|AI engineers?|robotics?)\b|\bAI(?=[,/])/i],
  ['Infrastructure and security', /\b(infra|infrastructure|platform|devops|SRE|reliability|security|database|hypervisor)\b/i],
  ['Product', /\b(product (managers?|leads?|owners?)|PMs?|head of product)\b|\bproduct(?=,| and GTM)/i],
  ['Design', /\bdesign(ers?)?\b/i],
  ['Sales and GTM', /\b(sales|AEs?|account executives?|SDRs?|BDRs?|GTM|go.to.market)\b/i],
  ['Marketing and content', /\b(marketing|growth|devrel|developer relations|content|community)\b/i],
  ['Customer and deployment', /\b(customer (success|support)|support engineers?|solutions|FDEs?|forward.deployed)\b/i],
  ['Operations and people', /\b(operations|ops|recruit(er|ers|ing)|talent|finance|legal|chief of staff|head of people)\b/i],
];

const levels: [string, RegExp][] = [
  ['Founding', /\bfounding\b/i],
  ['Senior or staff', /\b(senior|staff|principal)\b/i],
  ['Lead or manager', /\b(head|leads?|leader|EMs?|engineering managers?|director|VP)\b/i],
  ['Intern or graduate', /\b(interns?|internships?|graduates?|junior)\b/i],
  ['Contract', /\b(contract|contractors?)\b/i],
];

const places: [string, RegExp][] = [
  ['Remote', /\bremote\b/i],
  ['San Francisco', /\bSan Francisco\b|\bSF\b|\bBay Area\b/],
  ['New York', /\bNew York\b|\bNYC\b/],
  ['Los Angeles', /\bLos Angeles\b/],
  ['Seattle', /\bSeattle\b/],
  ['Boston', /\bBoston\b/],
  ['Austin', /\bAustin\b/],
  ['Denver', /\bDenver\b/],
  ['Chicago', /\bChicago\b/],
  ['Canada', /\bCanada\b|\bToronto\b|\bVancouver\b|\bMontreal\b/],
  ['London', /\bLondon\b/],
  ['Berlin', /\bBerlin\b/],
  ['Paris', /\bParis\b/],
  ['Europe', /\bEurope\b|\bEU\b/],
  ['India', /\bIndia\b|\bBangalore\b|\bBengaluru\b/],
  ['Singapore', /\bSingapore\b/],
];

const batchPattern = /\(YC ([WXPSF])(\d\d)\)/i;

// Career links often name the role when the title only says "Is Hiring".
function linkWords(url: URL) {
  return url.pathname.match(/\/(?:jobs|careers)\/(.+)/)?.[1].replace(/[^a-z\d]+/gi, ' ') || '';
}

export function ageBucket(postedAt: number, now: number) {
  if (!Number.isFinite(postedAt)) return;
  const days = (now - postedAt) / 86_400_000;
  const index = ageLimits.findIndex(limit => days < limit);
  return ageBuckets[index < 0 ? ageLimits.length : index];
}

export function jobFacts(job: { title: string; url: URL; postedAt: number }, now: number): Facts {
  const { title } = job;
  const batch = title.match(batchPattern);
  const company = (batch ? title.slice(0, batch.index) : title.match(/^(.+?) is hiring\b/i)?.[1] || '').trim();
  // Company names such as "Bild AI" must not count as roles.
  const pitch = company ? title.slice(company.length).replace(batchPattern, '') : title;
  const words = pitch + ' ' + linkWords(job.url);
  const role = matching(roles, words);
  const hiring = role.length > 0 || /\bhiring\b/i.test(title);
  const age = ageBucket(job.postedAt, now);
  return {
    role: role.length ? role : [unstatedRole],
    batch: batch ? [batch[1].toUpperCase() + batch[2]] : [],
    age: age ? [age] : [],
    level: hiring ? matching(levels, words) : [],
    place: matching(places, pitch),
    company: company ? [company] : [],
  };
}

// Spring is X in 2025 and P from 2026.
const seasons: Record<string, [order: number, name: string]> = {
  W: [0, 'Winter'], X: [1, 'Spring'], P: [1, 'Spring'], S: [2, 'Summer'], F: [3, 'Fall'],
};
export const batchYear = (batch: string) => {
  const year = Number(batch.slice(1));
  return year >= 70 ? 1900 + year : 2000 + year;
};
export const batchOrder = (batch: string) => batchYear(batch) * 4 + seasons[batch[0]][0];
export const batchName = (batch: string) => seasons[batch[0]][1] + ' ' + batchYear(batch);

export function jobsPerWeek(times: number[]) {
  const known = times.filter(Number.isFinite);
  const days = (Math.max(...known) - Math.min(...known)) / 86_400_000;
  return known.length > 1 && days >= 1 ? (known.length - 1) / days * 7 : undefined;
}

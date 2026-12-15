import { type Facts, type Rules, matching } from './facets.js';
import { hourBucket } from './story-facts.js';

export const commentLengths = ['<25', '25–74', '75–199', '200+'];
const commonWords = new Set(`about above absolutely actual actually after again against agree all almost already also although always amount and another any anyone anything anyway
are aren around article back bad based basically because become been before being believe best better between big bit both but came can cannot care case cases cause certain
certainly change clear clearly come comes comment comments common company completely consider could couldn course days did didn different difference does doesn doing don done down
each easily easy either else end enough entire especially etc even ever every everyone everything exactly example except exist experience fact fair far feel few find fine first
for from full fun general get gets getting give given goes going good got great guess had happen happened hard has hasn have haven having hear help her here high him his hope how however huge idea
imagine important instead interesting into isn issue issues its itself job just keep kind knew know known large last later least less let like likely line little live long longer look looking looks lot lots
love low made main make makes making many matter may maybe mean means might mind money months more most much must myself name need needed needs never new next nice non nothing nor not now number congrats glad ago able day
obvious obviously off often okay old once one ones only open opinion other others our out over own part particular parts pay people per perhaps person place point points possible post pretty probably problem
problems put question quite rather read reading real really reason reasons recent recently remember right run running said same saw say saying says second see seem seems seen sense set several she should shouldn
show similar simple simply since single small some someone something sometimes soon sort sound sounds start started state still stop stuff such support sure take taken takes talking tell than thank thanks that the
their them themselves then there these they thing things think thinking this those though thought three through time times today together too took top totally tried true try trying two type under understand
unless until use used useful user users uses using usually very via want wanted wants was wasn way ways week well went were what whatever when where whether which while who whole whom whose why will wish with within without won wonder
word words work worked working works world worse worst worth would wouldn write wrong year years yes yet you your yourself http https www com org`.split(/\s+/));

// Phrases people use when they speak from experience, recommend something or take a side.
const statements: Rules = [
  ['First-hand experience', /\b(I|we)( have|'ve)?( also)? (work(ed)? (at|on|for|in)|built|maintain(ed)?|founded|used to|been (using|running|working|building))\b|\bI( have|'ve)?( also| just| recently)? (tried|switched|spent|moved to|bought|owned?|run|ran|use|went through)\b|\b(as|I'm|I am|I was) an? ([\w-]+ ){0,2}(engineer|developer|doctor|physician|nurse|teacher|lawyer|scientist|researcher|physicist|author|maintainer|founder)\b|\bauthor here\b|\bfull disclosure\b|\bin my experience\b|\b(at|for) my (job|company|employer|team|work)\b|\b(my|our) (team|company|clients|customers) (use|run|built|switched|moved|had)/i],
  ['Recommendations', /\bI('d| would| can)? (highly |strongly )?recommend\b|\b(check out|take a look at|have a look at|worth (reading|watching|checking out|a look|a read)|(good|great|better) alternative|alternatives? to|try using|switched to|(I've|I have) had (good|great) (luck|results|experience))\b/i],
  ['Disagreement', /\b(disagree|not true|(that's|that is|this is|it's|you're|you are|is) (just |simply |plain )?(not (right|correct|the case)|wrong|false|incorrect|nonsense|misleading)|citation needed|I don't (think|buy|believe) (that|this|it|so)|on the contrary|I doubt)\b/i],
  ['Agreement', /\b(I|totally|completely|fully|strongly|couldn't) agree\b|(^|[.!?]\s+|\n)(agreed|exactly|this|seconded|same here)[.!,]|\b(good|great|excellent) point\b|\b(well said|you're right|spot on)\b|(^|\s)\+1\b/i],
];

export interface CommentText {
  text: string;
  hasLink: boolean;
  hasCode: boolean;
  isOP: boolean;
  isNew: boolean;
  postedAt: number;
}
export interface ThreadComment extends CommentText {
  id: string;
  name: string;
  parentId?: string;
}

const ownWords = (text: string) => text.replace(/^\s*>.*$/gm, '').trim();
export function excerpt(text: string, length = 120) {
  const words = (ownWords(text) || text).replace(/\s+/g, ' ').trim();
  return words.length > length ? words.slice(0, length).trimEnd() + '…' : words;
}

// The terms named in the most comments. Names and acronyms outrank ordinary words.
export function commonTerms(texts: string[], limit: number) {
  const terms = new Map<string, { comments: Set<number>; forms: Map<string, number> }>();
  texts.forEach((text, index) => {
    for (const [word] of text.replace(/https?:\/\/\S+/g, ' ').replaceAll('’', "'").matchAll(/[a-z][a-z\d]*(?:[.+#-]+[a-z\d]+|\+\+|#)*(?:'[a-z]+)?/gi)) {
      const form = word.replace(/'.*/, '');
      const key = form.toLowerCase();
      if (commonWords.has(key) || word.toLowerCase().endsWith("n't") || (key.length < 3 && !/^([A-Z]{2}|C\+\+|C#)$/.test(form))) continue;
      // Singular and plural count as one term.
      const stem = key.length > 4 ? key.replace(/(?<=[^s])s$/, '') : key;
      const term = terms.get(stem) || { comments: new Set(), forms: new Map() };
      term.comments.add(index);
      term.forms.set(form, (term.forms.get(form) || 0) + 1);
      terms.set(stem, term);
    }
  });
  return [...terms.values()].filter(({ comments }) => comments.size >= 3).map(({ comments, forms }) => {
    const ranked = [...forms].sort((a, b) => b[1] - a[1]);
    const total = ranked.reduce((sum, [, count]) => sum + count, 0);
    const named = ranked.filter(([form]) => /[A-Z\d]/.test(form)).reduce((sum, [, count]) => sum + count, 0);
    return { name: ranked[0][0], comments, score: comments.size * (1 + named / total) };
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
}

const minute = 60_000;
const steps: [size: number, label: (count: number) => string][] = [
  [10 * minute, n => n * 10 + 'm'], [30 * minute, n => n % 2 ? n * 30 + 'm' : n / 2 + 'h'],
  ...[1, 2, 3, 6, 12].map(hours => [hours * 60 * minute, (n: number) => n * hours + 'h'] as [number, (count: number) => string]),
  ...[1, 2, 7, 30, 90, 365].map(days => [days * 1440 * minute, (n: number) => n * days + 'd'] as [number, (count: number) => string]),
];

// Splits the discussion into at most eight equal periods, named by how long after the first comment they start.
export function activityPeriods(times: number[]) {
  const known = times.filter(Number.isFinite);
  if (known.length < 2) return;
  const first = Math.min(...known);
  const span = Math.max(...known) - first;
  const [size, label] = steps.find(([step]) => span < step * 8) || [Math.ceil((span + 1) / 8), (n: number) => 'Part ' + (n + 1)];
  const names = Array.from({ length: Math.floor(span / size) + 1 }, (_, index) => label(index));
  if (names.length < 2) return;
  return { names, end: label(names.length), at: (time: number) => Number.isFinite(time) ? names[Math.floor((time - first) / size)] : undefined };
}

// What can be read from the text alone, in a thread or in a list of comments from many threads.
function textFacts(comments: CommentText[], termLimit: number) {
  const terms = commonTerms(comments.map(comment => comment.text), termLimit);
  return comments.map((comment, index): Facts => {
    const own = ownWords(comment.text).replaceAll('’', "'");
    const words = comment.text.split(/\s+/).filter(Boolean).length;
    const contains = [];
    if (comment.hasLink) contains.push('Links');
    if (comment.hasCode) contains.push('Code');
    if (/^\s*>/m.test(comment.text)) contains.push('Quotes');
    if (/\?(\s|$)/.test(own)) contains.push('Questions');
    const who = [];
    if (comment.isOP) who.push('Original poster');
    if (comment.isNew) who.push('New accounts');
    return {
      term: terms.filter(term => term.comments.has(index)).map(term => term.name),
      length: [commentLengths[words < 25 ? 0 : words < 75 ? 1 : words < 200 ? 2 : 3]],
      says: matching(statements, own), contains, who,
    };
  });
}

export function threadFacts(comments: ThreadComment[]) {
  const periods = activityPeriods(comments.map(comment => comment.postedAt));
  const answered = new Set(comments.map(comment => comment.parentId));
  const facts = textFacts(comments, 18);
  facts.forEach((fact, index) => {
    const { id, postedAt } = comments[index];
    const period = periods?.at(postedAt);
    fact.period = period ? [period] : [];
    if (fact.contains.includes('Questions') && !answered.has(id)) fact.contains.push('Unanswered questions');
  });
  return { facts, periods };
}

export interface ListedComment extends CommentText { name: string; story: string }
export function listedFacts(comments: ListedComment[], now: number) {
  const facts = textFacts(comments, 12);
  facts.forEach((fact, index) => {
    const { name, story, postedAt } = comments[index];
    const age = hourBucket(postedAt, now);
    Object.assign(fact, { age: age ? [age] : [], story: story ? [story] : [], author: name ? [name] : [] });
  });
  return facts;
}

// Comments ranked by how many other people replied to them directly.
export function mostReplies<T extends ThreadComment>(all: T[], shown: T[], limit: number) {
  const names = new Map(all.map(comment => [comment.id, comment.name]));
  const people = new Map<string, Set<string>>();
  for (const { parentId, name } of all) {
    if (!parentId || !name || name === names.get(parentId)) continue;
    people.set(parentId, (people.get(parentId) || new Set()).add(name));
  }
  return shown.flatMap(comment => {
    const count = people.get(comment.id)?.size || 0;
    return count > 1 ? [{ comment, count }] : [];
  }).sort((a, b) => b.count - a.count).slice(0, limit);
}

// Unbroken runs of replies between the same two people, longest first.
export function exchanges<T extends ThreadComment>(all: T[], limit: number) {
  const byId = new Map(all.map(comment => [comment.id, comment]));
  const runs = new Map<T, { start: T; length: number }>();
  const longest = new Map<string, { start: T; length: number; names: [string, string] }>();
  for (const comment of all) {
    const parent = byId.get(comment.parentId || '');
    if (!parent || !comment.name || !parent.name || comment.name === parent.name) continue;
    const run = runs.get(parent);
    const grandparent = byId.get(parent.parentId || '');
    const next = run && grandparent?.name === comment.name ? { start: run.start, length: run.length + 1 } : { start: parent, length: 2 };
    runs.set(comment, next);
    const names: [string, string] = [next.start.name, next.start.name === comment.name ? parent.name : comment.name];
    const key = next.start.id + ' ' + names[1];
    if (next.length >= 4 && next.length > (longest.get(key)?.length || 0)) longest.set(key, { ...next, names });
  }
  return [...longest.values()].sort((a, b) => b.length - a.length).slice(0, limit);
}

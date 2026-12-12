export interface CollectedComment {
  id: string;
  author: string;
  text: string;
  depth: number;
  page: number;
  parent?: string;
}

export interface SharedLink { firstComment: string; comments: Set<string> }
export interface DiscussionData {
  title: string;
  submitter: string;
  storyText: string;
  storyURL: string;
  comments: CollectedComment[];
  shared: Map<string, SharedLink>;
  participants: number;
  partial: boolean;
}
export type ReadThread = () => Promise<DiscussionData>;

export function summaryLines(comments: CollectedComment[]) {
  return comments.filter(c => c.text).map(c => (c.author || 'Commenter') + ': ' + c.text);
}

// Rank evidence against the current question across every collected page, before clipping excerpts.
export function discussionEvidence(data: DiscussionData, question: string, compact: boolean) {
  const words = [...new Set(question.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}._-]*/gu) || [])]
    .filter(w => w.length > 1 && !['what','which','that','this','with','from','were','the','and','for','did','say'].includes(w)).slice(0, 40);
  const score = (value: string) => {
    const lower = value.toLowerCase();
    return words.reduce((total, word) => total + Number(lower.includes(word)), 0);
  };
  const comments = [...data.comments].sort((a, b) => a.page - b.page);
  const byId = new Map(comments.map(c => [c.id, c]));
  const parents = new Map<string, string>();
  const roots = new Map<string, string>();
  const replies = new Map<string, number>();
  const authors = new Map<string, number>();
  const ancestry: string[] = [];
  for (const c of comments) {
    ancestry.length = c.depth;
    const parent = c.parent || ancestry[c.depth - 1];
    if (parent) parents.set(c.id, parent);
    const root = c.depth === 0 ? c.id : roots.get(parent) || ancestry[0];
    if (root) {
      roots.set(c.id, root);
      if (c.depth === 0) replies.set(c.id, 0);
      else if (c.text) replies.set(root, (replies.get(root) || 0) + 1);
    }
    ancestry.push(c.id);
    if (c.author && c.text) authors.set(c.author, (authors.get(c.author) || 0) + 1);
  }
  const top = [...replies].sort((a, b) => b[1] - a[1]).slice(0, compact ? 4 : 10);
  const links = [...data.shared].sort(([a, x], [b, y]) => score(b) - score(a) || y.comments.size - x.comments.size)
    .slice(0, compact ? 6 : 24).map(([url, link]) => ({ url: url.length <= 600 ? url : undefined, domain: new URL(url).hostname, mentions: link.comments.size, comment: link.firstComment, examples: [...link.comments].slice(0, 3) }));
  const priority = new Set<string>();
  const add = (id?: string) => { if (id && byId.get(id)?.text) priority.add(id); };
  const ranked = comments.filter(c => c.text).map(c => ({ c, relevance: score(c.author + ' ' + c.text) }))
    .sort((a, b) => b.relevance - a.relevance);
  for (const { c, relevance } of ranked.slice(0, 4)) if (relevance) { add(c.id); add(parents.get(c.id)); }
  for (const c of comments.filter(c => c.author && c.author === data.submitter).slice(0, 3)) add(c.id);
  for (const [id] of top) add(id);
  for (const link of links.slice(0, 4)) add(link.comment);
  for (const [id] of top.slice(0, 3)) {
    const replies = ranked.filter(({ c }) => c.id !== id && roots.get(c.id) === id);
    for (const { c } of replies.slice(0, 2)) add(c.id);
  }
  for (const { c } of ranked) add(c.id);
  const excerpts = [];
  let remaining = compact ? 4800 : 26000;
  for (const id of priority) {
    if (remaining <= 0) break;
    const c = byId.get(id)!;
    const length = Math.min(compact ? 550 : 1500, remaining);
    let start = 0;
    if (c.text.length > length) {
      const lower = c.text.toLowerCase();
      const hits = words.map(word => lower.indexOf(word)).filter(index => index >= 0);
      if (hits.length) start = Math.max(0, Math.min(c.text.length - length, Math.min(...hits) - Math.floor(length / 3)));
    }
    const text = (start ? '…' : '') + c.text.slice(start, start + length) + (start + length < c.text.length ? '…' : '');
    excerpts.push({ id, author: c.author, parent: parents.get(id), root: roots.get(id), text });
    remaining -= text.length + 80;
  }
  return {
    title: data.title, storyURL: data.storyURL, submitter: data.submitter, submission: data.storyText.slice(0, compact ? 400 : 2000),
    partial: data.partial, commentsCollected: ranked.length, participants: data.participants, distinctLinks: data.shared.size,
    links, topThreads: top.map(([id, replies]) => ({ id, replies, author: byId.get(id)?.author })),
    topCommenters: [...authors].sort((a, b) => b[1] - a[1]).slice(0, compact ? 4 : 10),
    excerpts,
  };
}

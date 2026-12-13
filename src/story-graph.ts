import { element } from './hn.js';

interface GraphStory {
  anchor: HTMLAnchorElement;
  url: URL;
  author: string;
  kind: string;
}

export function storyGroupName(story: GraphStory, relation: string) {
  return relation === 'author' ? story.author || 'Submitter unlisted' :
    relation === 'kind' ? story.kind : story.url.hostname.replace(/^www\./, '');
}

export function storyGraph<T extends GraphStory>(
  matches: T[], relation: string, focused: string, choose: (name: string) => void,
) {
  const groups = new Map<string, T[]>();
  for (const story of matches) {
    const name = storyGroupName(story, relation);
    const group = groups.get(name);
    if (group) group.push(story);
    else groups.set(name, [story]);
  }

  const graph = element('div');
  graph.className = 'graph-network';
  const ordered: T[] = [];
  for (const [name, stories] of groups) {
    if (focused && name !== focused) continue;
    const cluster = element('section');
    cluster.className = 'graph-cluster';
    cluster.setAttribute('aria-label', name);
    const hub = element('button');
    hub.type = 'button';
    hub.className = 'graph-hub';
    hub.dataset.group = name;
    hub.setAttribute('aria-pressed', String(name === focused));
    hub.title = focused ? 'Show all groups' : 'Focus this group';
    hub.append(element('strong', name), element('small', stories.length === 1 ? '1 story' : stories.length + ' stories'));
    hub.addEventListener('click', () => choose(focused ? '' : name));

    const branches = element('ul');
    branches.className = 'graph-branches';
    for (const story of stories) {
      const branch = element('li');
      branch.append(story.anchor);
      branches.append(branch);
      ordered.push(story);
    }
    cluster.append(hub, branches);
    graph.append(cluster);
  }
  return { graph, ordered };
}

// The inbox reader is a same-origin frame. Read only the selected story's visible group.
export function currentStoryGraph() {
  if (window.name !== 'hnt-inbox-discussion' || window.parent === window) return;
  let host: ShadowRoot | null | undefined;
  try { host = window.parent.document.getElementById('hnt-inbox')?.shadowRoot; }
  catch { return; }
  const id = new URL(location.href).searchParams.get('id');
  if (!host || !id || !/^\d+$/.test(id)) return;
  const cluster = host.querySelector(`.graph-cluster a[href="/item?id=${id}"]`)?.closest('.graph-cluster');
  if (!cluster) return;
  const rows = Array.from(cluster.querySelectorAll<HTMLAnchorElement>('a.story-row'));
  return {
    relation: host.querySelector<HTMLSelectElement>('.graph-tools select')?.value,
    group: cluster.getAttribute('aria-label'),
    visibleStories: rows.length,
    stories: rows.slice(0, 12).map(a => ({ title: a.querySelector('.story-title')?.textContent?.slice(0, 180), discussion: a.href })),
  };
}

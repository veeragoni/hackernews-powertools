import { element } from './hn.js';

interface GraphStory {
  anchor: HTMLAnchorElement;
  url: URL;
  author: string;
  kind: string;
}

export function storyGraph<T extends GraphStory>(
  matches: T[], relation: string, focused: string, choose: (name: string) => void,
) {
  const groups = new Map<string, T[]>();
  for (const story of matches) {
    const name = relation === 'author' ? story.author || 'Submitter unlisted' :
      relation === 'kind' ? story.kind : story.url.hostname.replace(/^www\./, '');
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

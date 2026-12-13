import { feedDocument } from './feed-document.js';
import { explorerSection } from './explorer-sections.js';

interface StoryPage<T> {
  url: URL;
  stories: T[];
  next?: string;
}

function continuation(page: URL, offset: number) {
  const url = new URL(page);
  url.searchParams.set('hnt_start', String(offset));
  return url.href;
}

export function explorerPages<T extends { id: string }>(
  firstStories: T[], nativeNext: string | undefined,
  parse: (rows: HTMLTableRowElement[], url: URL) => T[],
  display: (stories: T[], next: string | undefined, state: 'ready' | 'loading' | 'failed') => void,
  startURL = location.href,
) {
  const url = new URL(startURL);
  const offset = Number(url.searchParams.get('hnt_start'));
  url.searchParams.delete('hnt_start');
  url.hash = '';
  const pages: StoryPage<T>[] = [{ url, stories: firstStories, next: nativeNext }];
  let request: AbortController | undefined;
  let target = 0;

  async function load(count: number, signal: AbortSignal) {
    const matches: T[] = [];
    const seen = new Set<string>();
    let loading = false;
    for (let index = 0; ; index++) {
      const page = pages[index];
      const start = index === 0 && Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
      for (let row = start; row < page.stories.length; row++) {
        const story = page.stories[row];
        if (seen.has(story.id)) continue;
        if (matches.length === count) {
          display(matches, continuation(page.url, row), 'ready');
          return;
        }
        seen.add(story.id);
        matches.push(story);
      }
      const next = page.next;
      if (!next || matches.length === count) {
        display(matches, next, 'ready');
        return;
      }
      if (pages[index + 1]) continue;
      if (!loading) {
        display([...matches], undefined, 'loading');
        loading = true;
      }
      try {
        const doc = await feedDocument(next, signal);
        signal.throwIfAborted();
        const pageURL = new URL(next);
        const rows = [...doc.querySelectorAll<HTMLTableRowElement>('#hnmain tr.athing[id]')];
        const stories = parse(rows, pageURL);
        if (!stories.length && !doc.querySelector('#hnmain .pagetop')) throw new Error();
        const more = rows[0]?.closest('table')?.querySelector('a.morelink[href]')?.getAttribute('href');
        const nextURL = more ? new URL(more, pageURL) : undefined;
        if (nextURL && (nextURL.origin !== url.origin || explorerSection(nextURL.pathname) !== explorerSection(url.pathname) ||
            nextURL.href === next || pages.some(loaded => loaded.url.href === nextURL.href))) throw new Error();
        pages.push({ url: pageURL, stories, next: nextURL?.href });
      } catch {
        if (!signal.aborted) display(matches, next, 'failed');
        return;
      }
    }
  }

  return (count: number, retry = false) => {
    if (target === count && !retry) return;
    target = count;
    request?.abort();
    if (!count) return;
    request = new AbortController();
    void load(count, request.signal);
  };
}

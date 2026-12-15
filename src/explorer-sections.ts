export const explorerSections = [
  { path: '/news', label: 'Top (front page)', key: 'explorerTopCount' },
  { path: '/newest', label: 'New', key: 'explorerNewCount' },
  { path: '/front', label: 'Past', key: 'explorerPastCount' },
  { path: '/ask', label: 'Ask', key: 'explorerAskCount' },
  { path: '/show', label: 'Show', key: 'explorerShowCount' },
  { path: '/jobs', label: 'Jobs', key: 'explorerJobsCount' },
  { path: '/best', label: 'Best', key: 'explorerBestCount' },
  { path: '/shownew', label: 'Show new', key: 'explorerShowNewCount' },
  { path: '/active', label: 'Active', key: 'explorerActiveCount' },
  { path: '/launches', label: 'Launches', key: 'explorerLaunchesCount' },
  { path: '/asknew', label: 'Ask new', key: 'explorerAskNewCount' },
  { path: '/classic', label: 'Classic front page', key: 'explorerClassicCount' },
  { path: '/pool', label: 'Second-chance pool', key: 'explorerPoolCount' },
  { path: '/invited', label: 'Invited', key: 'explorerInvitedCount' },
  { path: '/noobstories', label: 'New accounts', key: 'explorerNoobCount' },
  { path: '/favorites', label: 'Favorites', key: 'explorerFavoritesCount' },
  { path: '/upvoted', label: 'Upvoted', key: 'explorerUpvotedCount' },
  { path: '/hidden', label: 'Hidden', key: 'explorerHiddenCount' },
  { path: '/submitted', label: 'Submissions', key: 'explorerSubmittedCount' },
] as const;

export function explorerSection(path: string) {
  return explorerSections.find(section => section.path === (path === '/' ? '/news' : path));
}

export const countDefaults = Object.fromEntries(explorerSections.map(({ key }) => [key, ''])) as
  Record<typeof explorerSections[number]['key'], string>;

export const storyTypeFeeds = new Map<string, typeof explorerSections[number]>([
  ['Ask HN', explorerSection('/ask')!],
  ['Show HN', explorerSection('/show')!],
  ['Job', explorerSection('/jobs')!],
]);

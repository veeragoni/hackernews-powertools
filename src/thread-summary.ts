import { element } from './hn.js';
import { settings } from './settings.js';

interface LocalSummarizer {
  summarize(text: string, options: { signal: AbortSignal }): Promise<string>;
  destroy(): void;
}

interface SummarizerAPI {
  availability(options: object): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
  create(options: {
    type: 'key-points'; format: 'plain-text'; length: string; sharedContext: string;
    signal: AbortSignal; monitor: (monitor: EventTarget) => void;
  }): Promise<LocalSummarizer>;
}

// Divide long discussions at comment boundaries and combine their summaries.
async function summarizeText(model: LocalSummarizer, text: string, signal: AbortSignal): Promise<string> {
  signal.throwIfAborted();
  if (text.length <= 16000) {
    try {
      const summary = (await model.summarize(text, { signal })).trim();
      if (!summary) throw new Error('Empty summary');
      return summary;
    } catch (error) {
      if ((error as Error).name !== 'QuotaExceededError' || text.length < 2) throw error;
    }
  }
  const middle = Math.floor(text.length / 2);
  const boundary = text.lastIndexOf('\n\n', middle);
  const split = boundary > middle / 2 ? boundary : middle;
  const first = await summarizeText(model, text.slice(0, split).trim(), signal);
  const second = await summarizeText(model, text.slice(split).trim(), signal);
  const combined = first + '\n\n' + second;
  // A model may quote short inputs verbatim. Keep both results if reduction stalls.
  return combined.length >= text.length ? combined : summarizeText(model, combined, signal);
}

export function addThreadSummary(tools: HTMLElement, readThread: () => Promise<{ comments: string[]; partial: boolean }>) {
  const api = (globalThis as typeof globalThis & { Summarizer?: SummarizerAPI }).Summarizer;
  const section = element('details');
  section.id = 'hnt-thread-summary';
  section.open = settings.discussionOpen;
  const generate = element('button', 'Generate summary');
  generate.type = 'button';
  generate.disabled = true;
  const status = element('p');
  status.setAttribute('role', 'status');
  const output = element('p');
  output.className = 'hnt-summary-output';
  section.append(element('summary', 'Thread summary'), status, generate, output);
  tools.append(section);
  const options = {
    type: 'key-points', format: 'plain-text', length: settings.summaryLength,
    sharedContext: 'A Hacker News discussion. Summarize the main points and disagreements among commenters.',
  } as const;
  const unavailable = 'Chrome’s on-device summarizer is unavailable in this browser or on this device.';
  let checked = false;
  async function checkAvailability() {
    if (!section.open || checked) return;
    checked = true;
    status.textContent = 'Checking Chrome’s on-device summarizer…';
    try {
      const state = await api?.availability(options);
      if (!state || state === 'unavailable') {
        status.textContent = unavailable;
        generate.hidden = true;
        return;
      }
      status.textContent = state === 'available' ? 'Generate key points on this device.' :
        'Chrome needs to download its AI model before generating a summary on this device.';
      if (state === 'downloadable') generate.textContent = 'Download model and summarize';
      generate.disabled = false;
    } catch {
      status.textContent = unavailable;
      generate.hidden = true;
    }
  }
  section.addEventListener('toggle', checkAvailability);
  void checkAvailability();

  let active: AbortController | undefined;
  function cancel() { active?.abort(); }
  generate.addEventListener('click', async () => {
    if (!api) return;
    if (active) { cancel(); return; }
    const controller = new AbortController();
    active = controller;
    const { signal } = controller;
    window.addEventListener('pagehide', cancel);
    generate.textContent = 'Cancel';
    status.textContent = 'Preparing Chrome’s on-device model…';
    output.textContent = '';
    let model: LocalSummarizer | undefined;
    try {
      // Request the session directly in the click handler for Chrome user activation.
      model = await api.create({ ...options, signal, monitor(m) {
        m.addEventListener('downloadprogress', event => {
          const percent = Math.round((event as ProgressEvent).loaded * 100);
          status.textContent = 'Downloading Chrome’s AI model… ' + percent + '%';
        });
      } });
      signal.throwIfAborted();
      status.textContent = 'Reading discussion pages…';
      // Cancel this request immediately while other tools finish their shared HN fetch.
      const canceled = new Promise<never>((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
      const { comments, partial } = await Promise.race([readThread(), canceled]);
      signal.throwIfAborted();
      if (!comments.length) {
        status.textContent = partial ? 'Could not load comments to summarize. Try again.' : 'No comments to summarize yet.';
        return;
      }
      const count = comments.length + (comments.length === 1 ? ' comment' : ' comments');
      status.textContent = 'Summarizing ' + count + ' on this device…';
      const result = await summarizeText(model, comments.join('\n\n'), signal);
      signal.throwIfAborted();
      output.textContent = result;
      status.textContent = 'AI summary of ' + count + '.' + (partial ? ' Some discussion pages could not be included.' : '');
    } catch {
      status.textContent = signal.aborted ? 'Summary canceled.' : 'Chrome could not generate this summary. Try again.';
    } finally {
      model?.destroy();
      window.removeEventListener('pagehide', cancel);
      active = undefined;
      generate.textContent = 'Generate summary';
    }
  });
  return cancel;
}

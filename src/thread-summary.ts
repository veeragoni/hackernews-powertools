import { renderMarkdown } from './ai-markdown.js';
import { summaryLines, type ReadThread } from './discussion-context.js';
import { untilAborted } from './abort.js';
import { element } from './hn.js';
import { settings } from './settings.js';
import { findNativeSummary, summarizeText, type LocalSummarizer } from './native-summary.js';
import { summaryButton } from './summary-button.js';
import { addChatPanel } from './chatpanel-view.js';


export function addThreadSummary(tools: HTMLElement, readThread: ReadThread, saveSummary: (text: string) => void) {
  let native: Awaited<ReturnType<typeof findNativeSummary>>;
  let disposeChat: (() => void) | undefined;
  let disposed = false;
  const section = element('details');
  section.id = 'hnt-thread-summary';
  section.open = settings.discussionOpen;
  const { button: generate, label } = summaryButton('Generate summary');
  generate.disabled = true;
  const status = element('p');
  status.setAttribute('role', 'status');
  const output = element('div');
  output.className = 'hnt-summary-output';
  section.append(element('summary', 'Thread summary'), status, generate, output);
  tools.append(section);
  let checked = false;
  async function checkAvailability() {
    if (!section.open || checked || disposed) return;
    checked = true;
    if (settings.summaryMode !== 'chatpanel') {
      status.textContent = 'Checking on-device AI…';
      native = await findNativeSummary(settings.summaryLength);
      if (disposed) return;
      if (native) {
        generate.disabled = false;
        status.textContent = native.state === 'available' ? 'Generate key points on this device.' :
          'Your browser needs its AI model before it can summarize on this device.';
        if (native.state === 'downloadable') label.textContent = 'Download model and summarize';
        return;
      }
    }
    generate.hidden = true;
    status.textContent = 'This browser has no available on-device summary model.';
    if (settings.summaryMode !== 'browser') {
      if (settings.summaryMode === 'chatpanel') status.hidden = true;
      disposeChat = addChatPanel(section, readThread, saveSummary);
    }
  }
  section.addEventListener('toggle', checkAvailability);
  void checkAvailability();

  let active: AbortController | undefined;
  function cancel() { active?.abort(); }
  generate.addEventListener('click', async event => {
    if (!event.isTrusted || !native) return;
    if (active) { cancel(); return; }
    const controller = new AbortController();
    active = controller;
    const { signal } = controller;
    window.addEventListener('pagehide', cancel);
    label.textContent = 'Cancel';
    status.textContent = 'Preparing the on-device model…';
    output.textContent = '';
    let model: LocalSummarizer | undefined;
    try {
      // Request the session directly in the click handler for browser user activation.
      model = await native.create(signal, m => {
        m.addEventListener('downloadprogress', event => {
          const percent = Math.round((event as ProgressEvent).loaded * 100);
          status.textContent = 'Downloading the browser’s AI model… ' + percent + '%';
        });
      });
      signal.throwIfAborted();
      status.textContent = 'Reading discussion pages…';
      const data = await untilAborted(readThread(), signal);
      const { partial } = data;
      const comments = summaryLines(data.comments);
      signal.throwIfAborted();
      if (!comments.length) {
        status.textContent = partial ? 'Could not load comments to summarize. Try again.' : 'No comments to summarize yet.';
        return;
      }
      const count = comments.length + (comments.length === 1 ? ' comment' : ' comments');
      status.textContent = 'Summarizing ' + count + ' on this device…';
      const result = await summarizeText(model, comments.join('\n\n'), signal);
      signal.throwIfAborted();
      renderMarkdown(output, result);
      saveSummary(result);
      status.textContent = 'AI summary of ' + count + '.' + (partial ? ' Some discussion pages could not be included.' : '');
    } catch {
      status.textContent = signal.aborted ? 'Summary canceled.' : 'The browser could not generate this summary. Try again.';
      if (!disposed && !signal.aborted && !disposeChat && settings.summaryMode === 'auto') {
        disposeChat = addChatPanel(section, readThread, saveSummary);
      }
    } finally {
      model?.destroy();
      window.removeEventListener('pagehide', cancel);
      active = undefined;
      label.textContent = 'Generate summary';
    }
  });
  return () => { disposed = true; cancel(); disposeChat?.(); };
}

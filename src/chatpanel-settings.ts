import { element } from './hn.js';
import { forgetPairing, listModels, pair, pairedToken } from './chatpanel.js';

export function chatPanelSettings(parent: HTMLElement, dialog: HTMLDialogElement) {
  const group = element('fieldset');
  group.append(element('legend', 'ChatPanel'));
  const model = element('select');
  model.id = 'hnt-chatpanel-model';
  const placeholder = new Option('Choose a model or agent', '');
  model.add(placeholder);
  const label = element('label', 'Summary model or agent');
  label.append(model);
  const controls = element('div');
  controls.className = 'hnt-chat-controls';
  const status = element('p');
  status.setAttribute('role', 'status');
  group.append(label, controls, status);
  parent.append(group);

  let active: AbortController | undefined;
  let agents = new Set<string>();
  function action(text: string, task: (signal: AbortSignal) => Promise<void>) {
    const button = element('button', text);
    button.type = 'button';
    controls.append(button);
    button.addEventListener('click', async event => {
      if (!event.isTrusted || active) return;
      const controller = new AbortController();
      active = controller;
      for (const control of controls.children) (control as HTMLButtonElement).disabled = true;
      try { await task(controller.signal); }
      catch (error) {
        if (!controller.signal.aborted) status.textContent = error instanceof Error ? error.message : 'ChatPanel request failed.';
      } finally {
        for (const control of controls.children) (control as HTMLButtonElement).disabled = false;
        active = undefined;
      }
    });
    return button;
  }
  function select(value: string) {
    if (value && !Array.from(model.options).some(option => option.value === value)) {
      model.add(new Option(value + ' (saved)', value));
    }
    model.value = value;
  }
  function hint() {
    status.textContent = agents.has(model.value) && forget.hidden
      ? 'To use this agent, run chatpanel-gateway pair and select Pair browser.'
      : '';
  }
  action('Load models', async signal => {
    status.textContent = 'Loading ChatPanel models…';
    const available = await listModels(signal);
    signal.throwIfAborted();
    const previous = model.value;
    model.replaceChildren(placeholder);
    agents = new Set(available.filter(m => m.provider_type === 'agent').map(m => m.id));
    for (const m of available) model.add(new Option(m.id + (agents.has(m.id) ? ' (agent)' : ''), m.id));
    select(previous);
    status.textContent = available.length ? 'Choose a model or agent, then save changes.' : 'No chat models are available in the gateway.';
  });
  action('Pair browser', async signal => {
    const code = window.prompt('Paste the code from chatpanel-gateway pair. You can include the hyphen.')?.trim();
    if (!code) return;
    status.textContent = 'Verifying pairing with ChatPanel…';
    await pair(code, signal);
    forget.hidden = false;
    status.textContent = 'This browser is paired with ChatPanel.';
  });
  const forget = action('Forget pairing', async () => {
    await forgetPairing();
    forget.hidden = true;
    status.textContent = 'Pairing removed from this browser.';
  });
  forget.hidden = true;
  model.addEventListener('change', hint);
  dialog.addEventListener('close', () => active?.abort());
  return { group, model, fill(value: string) {
    select(value);
    hint();
    if (typeof GM !== 'undefined' && typeof GM.getValue === 'function') {
      void pairedToken().then(token => { forget.hidden = !token; }).catch(() => {});
    }
  } };
}

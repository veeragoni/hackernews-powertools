import { defaultGateway, gatewayURL } from './gateway-url.js';
import { element } from './hn.js';
import { forgetPairing, listModels, pair, pairedToken } from './chatpanel.js';

export function openAISettings() {
  document.querySelector<HTMLButtonElement>('#hnt-settings-button')?.click();
  const model = document.querySelector<HTMLSelectElement>('#hnt-chatpanel-model');
  const section = model?.closest('section');
  if (!section || !model) return;
  document.querySelector<HTMLButtonElement>(`#hnt-settings button[aria-controls="${section.id}"]`)?.click();
  if (model.matches(':enabled')) model.focus();
  else section.querySelector<HTMLSelectElement>('select:not(:disabled)')?.focus();
}

export function chatPanelSettings(parent: HTMLElement, dialog: HTMLDialogElement) {
  const group = element('fieldset');
  group.append(element('legend', 'ChatPanel'));
  const gateway = element('input');
  gateway.type = 'url';
  gateway.required = true;
  gateway.spellcheck = false;
  gateway.placeholder = defaultGateway;
  const gatewayLabel = element('label', 'Gateway URL');
  gatewayLabel.append(gateway);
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
  group.append(gatewayLabel, label, controls, status);
  parent.append(group);

  let active: AbortController | undefined;
  let agents = new Set<string>();
  function action(text: string, task: (signal: AbortSignal, base: string) => Promise<void>) {
    const button = element('button', text);
    button.type = 'button';
    controls.append(button);
    button.addEventListener('click', async event => {
      if (!event.isTrusted || active || !gateway.reportValidity()) return;
      const controller = new AbortController();
      active = controller;
      for (const control of controls.children) (control as HTMLButtonElement).disabled = true;
      try { await task(controller.signal, gatewayURL(gateway.value)); }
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
      ? 'To use this agent, select Pair browser: a code from chatpanel-gateway pair, or an app key from a remote gateway\'s Your apps.'
      : '';
  }
  action('Load models', async (signal, base) => {
    status.textContent = 'Loading ChatPanel models…';
    const available = await listModels(base, signal);
    signal.throwIfAborted();
    const previous = model.value;
    model.replaceChildren(placeholder);
    agents = new Set(available.filter(m => m.provider_type === 'agent').map(m => m.id));
    for (const m of available) model.add(new Option(m.id + (agents.has(m.id) ? ' (agent)' : ''), m.id));
    select(previous);
    status.textContent = available.length ? 'Choose a model or agent, then save changes.' : 'No chat models are available in the gateway.';
  });
  action('Pair browser', async (signal, base) => {
    const code = window.prompt('Pair with ' + base + ': paste the code from chatpanel-gateway pair (you can include the hyphen), ' +
      'or for a remote gateway an app key (cpk_…) from its Your apps page.')?.trim();
    if (!code) return;
    status.textContent = 'Verifying pairing with ChatPanel…';
    const kind = await pair(base, code, signal);
    signal.throwIfAborted();
    forget.hidden = false;
    status.textContent = kind === 'key' ? 'This browser uses the app key for ChatPanel.' : 'This browser is paired with ChatPanel.';
  });
  const forget = action('Forget pairing', async (signal, base) => {
    await forgetPairing(base);
    signal.throwIfAborted();
    forget.hidden = true;
    status.textContent = 'Pairing removed from this browser.';
  });
  forget.hidden = true;
  model.addEventListener('change', hint);
  dialog.addEventListener('close', () => active?.abort());
  let revision = 0;
  function changeGateway(savedModel: string) {
    const current = ++revision;
    active?.abort();
    model.replaceChildren(placeholder);
    agents.clear();
    select(savedModel);
    forget.hidden = true;
    status.textContent = '';
    try {
      const base = gatewayURL(gateway.value);
      gateway.setCustomValidity('');
      if (typeof GM !== 'undefined' && typeof GM.getValue === 'function') {
        void pairedToken(base).then(token => {
          if (current === revision) forget.hidden = !token;
        }).catch(() => {});
      }
    } catch (error) {
      gateway.setCustomValidity(error instanceof Error ? error.message : 'Enter a valid gateway URL.');
    }
  }
  gateway.addEventListener('input', () => changeGateway(''));
  return { group, model, gateway, fill(base: string, savedModel: string) {
    gateway.value = base;
    changeGateway(savedModel);
  } };
}

import MarkdownIt from 'markdown-it';

// Only create elements for Markdown syntax. Model output cannot supply HTML attributes.
let parser: InstanceType<typeof MarkdownIt> | undefined;
const blockTags = new Set(['p', 'blockquote', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'em', 's', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a']);

export function renderMarkdown(container: HTMLElement, source: string) {
  const markdown = parser ??= new MarkdownIt({ html: false });
  const fragment = document.createDocumentFragment();
  function append(tokens: ReturnType<typeof markdown.parse>, root: HTMLElement | DocumentFragment) {
    const stack = [root];
    for (const token of tokens) {
      const parent = stack[stack.length - 1];
      if (token.hidden) continue;
      if (token.nesting === -1 && blockTags.has(token.tag)) { stack.pop(); continue; }
      if (token.nesting === 1 && blockTags.has(token.tag)) {
        const node = document.createElement(token.tag);
        if (node instanceof HTMLAnchorElement) {
          const url = URL.parse(String(token.attrGet('href') || ''), location.href);
          if (url && ['https:', 'http:'].includes(url.protocol)) {
            node.href = url.href;
            node.target = '_blank';
            node.rel = 'noopener noreferrer';
          }
        }
        if (node instanceof HTMLOListElement && token.attrGet('start')) node.start = Number(token.attrGet('start'));
        parent.append(node);
        stack.push(node);
      } else if (token.type === 'inline') {
        append(token.children || [], parent);
      } else if (token.type === 'fence' || token.type === 'code_block' || token.type === 'code_inline') {
        const code = document.createElement('code');
        code.textContent = token.content;
        if (token.type === 'code_inline') parent.append(code);
        else { const pre = document.createElement('pre'); pre.append(code); parent.append(pre); }
      } else if (token.type === 'hardbreak' || token.type === 'hr') {
        parent.append(document.createElement(token.type === 'hr' ? 'hr' : 'br'));
      } else {
        parent.append(token.type === 'softbreak' ? '\n' : token.content);
      }
    }
  }
  append(markdown.parse(source, {}), fragment);
  container.replaceChildren(fragment);
}

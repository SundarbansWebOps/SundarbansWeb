// Zero-dependency XSS-safe Markdown subset renderer for problem descriptions & editorials.
// Escapes all raw HTML first before applying formatting tags.

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inlineFormat(line) {
  return line
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

export function renderSafeMarkdown(md) {
  if (!md) return '';
  const escaped = escapeHtml(md).replace(/\r\n/g, '\n');
  const lines = escaped.split('\n');
  const out = [];
  let inCode = false;
  let codeLines = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  for (const raw of lines) {
    if (raw.startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(raw);
      continue;
    }

    const line = raw.trimEnd();
    if (!line.trim()) {
      closeList();
      continue;
    }

    if (line.startsWith('### ')) {
      closeList();
      out.push(`<h4>${inlineFormat(line.slice(4))}</h4>`);
    } else if (line.startsWith('## ')) {
      closeList();
      out.push(`<h3>${inlineFormat(line.slice(3))}</h3>`);
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineFormat(line.slice(2))}</li>`);
    } else {
      closeList();
      out.push(`<p>${inlineFormat(line)}</p>`);
    }
  }

  closeList();
  if (inCode && codeLines.length) {
    out.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
  }
  return out.join('\n');
}

const SAFE_TAGS = new Set([
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'CODE',
  'PRE',
  'UL',
  'OL',
  'LI',
  'SUP',
  'SUB',
  'BLOCKQUOTE',
  'DIV',
  'SPAN',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TH',
  'TD',
  'HR',
  'H3',
  'H4',
]);

export function sanitizeProblemHtml(rawHtml) {
  if (!rawHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return `<p>${escapeHtml(String(rawHtml).replace(/<[^>]+>/g, ' '))}</p>`;
  }
  const doc = new DOMParser().parseFromString(String(rawHtml), 'text/html');
  const cleanNode = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 1) {
        if (!SAFE_TAGS.has(child.tagName)) {
          if (
            child.tagName === 'SCRIPT' ||
            child.tagName === 'STYLE' ||
            child.tagName === 'IFRAME'
          ) {
            child.remove();
            continue;
          }
          // Replace unsupported container tag (e.g. <a> or <img> or <font>) with safe text/span
          const span = doc.createElement('span');
          span.textContent = child.textContent || '';
          child.replaceWith(span);
          continue;
        }
        for (const attr of [...child.attributes]) {
          if (attr.name !== 'class') child.removeAttribute(attr.name);
        }
        cleanNode(child);
      }
    }
  };
  cleanNode(doc.body);
  return doc.body.innerHTML;
}

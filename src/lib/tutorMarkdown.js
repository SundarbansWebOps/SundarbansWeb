// Zero-dependency, CSP-clean, XSS-safe Markdown + code + math formatter for Sundarbans AI Tutor.
// Escapes all raw HTML first before transforming blocks and inline spans.

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHref(raw) {
  const href = String(raw ?? '').trim();
  if (/^https?:\/\//i.test(href) || href.startsWith('#/') || href.startsWith('/#/')) {
    return href;
  }
  return '';
}

function formatMathTokens(expr) {
  return expr
    .replace(
      /\\frac\{([^}]+)\}\{([^}]+)\}/g,
      '<span class="tm-frac"><span>$1</span><span>$2</span></span>'
    )
    .replace(/\\sqrt\{([^}]+)\}/g, '&radic;($1)')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\left|\\right/g, '')
    .replace(/\\quad/g, ' &nbsp; ')
    .replace(/\\,/g, ' ')
    .replace(/\\!/g, '')
    .replace(/\\sum/g, '&sum;')
    .replace(/\\prod/g, '&prod;')
    .replace(/\\int/g, '&int;')
    .replace(/\\infty/g, '&infin;')
    .replace(/\\alpha/g, '&alpha;')
    .replace(/\\beta/g, '&beta;')
    .replace(/\\gamma/g, '&gamma;')
    .replace(/\\delta/g, '&delta;')
    .replace(/\\theta/g, '&theta;')
    .replace(/\\lambda/g, '&lambda;')
    .replace(/\\mu/g, '&mu;')
    .replace(/\\sigma/g, '&sigma;')
    .replace(/\\pi/g, '&pi;')
    .replace(/\\in\b/g, '&isin;')
    .replace(/\\notin\b/g, '&notin;')
    .replace(/\\supseteq\b/g, '&supe;')
    .replace(/\\subseteq\b/g, '&sube;')
    .replace(/\\deg\b/g, 'deg')
    .replace(/\\min\b/g, 'min')
    .replace(/\\mid\b/g, '|')
    .replace(/\\implies\b/g, '&rArr;')
    .replace(/\\iff\b/g, '&hArr;')
    .replace(/\\pm\b/g, '&plusmn;')
    .replace(/\\le\b/g, '&le;')
    .replace(/\\ge\b/g, '&ge;')
    .replace(/\\ne\b/g, '&ne;')
    .replace(/\\approx\b/g, '&approx;')
    .replace(/\\times\b/g, '&times;')
    .replace(/\\cdot\b/g, '&middot;')
    .replace(/\\to\b|\\rightarrow\b/g, '&rarr;')
    .replace(/\\Rightarrow\b/g, '&rArr;')
    .replace(/\\\|/g, '&Vert;')
    .replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>')
    .replace(/\^([A-Za-z0-9])/g, '<sup>$1</sup>')
    .replace(/_\{([^}]+)\}/g, '<sub>$1</sub>')
    .replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');
}

function highlightCode(escapedCode, lang) {
  const language = String(lang || '').toLowerCase();
  if (!language) return escapedCode;

  const placeholders = [];
  const stash = (cls, text) => {
    const id = `\u0000TOK${placeholders.length}\u0000`;
    placeholders.push(`<span class="${cls}">${text}</span>`);
    return id;
  };

  let out = escapedCode;
  // Comments (# ... or // ...)
  out = out.replace(/(#[^\n]*|\/\/[^\n]*)/g, (m) => stash('tok-c', m));
  // Quoted strings (already HTML escaped)
  out = out.replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g, (m) => stash('tok-s', m));
  // Numbers
  out = out.replace(/\b(\d+(?:\.\d+)?)\b/g, (m) => stash('tok-n', m));
  // Keywords
  out = out.replace(
    /\b(def|return|import|from|as|if|elif|else|for|while|in|not|and|or|class|try|except|with|yield|async|await|const|let|var|function|switch|case|break|continue|new|true|false|null|None|True|False|SELECT|FROM|WHERE|JOIN|GROUP BY|ORDER BY|INSERT|UPDATE|DELETE|CREATE|TABLE|int|float|void|public|static|struct|vector)\b/g,
    (m) => stash('tok-k', m)
  );

  return out.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)] ?? '');
}

function inlineFormat(line, { renderMath = true } = {}) {
  const codeSlots = [];
  let text = line.replace(/`([^`]+)`/g, (_, code) => {
    const id = `\u0000CODE${codeSlots.length}\u0000`;
    codeSlots.push(`<code>${code}</code>`);
    return id;
  });

  const mathSlots = [];
  if (renderMath) {
    text = text.replace(/\$([^$\n]+)\$/g, (_, expr) => {
      const id = `\u0000MATH${mathSlots.length}\u0000`;
      mathSlots.push(`<span class="tm-math">${formatMathTokens(expr)}</span>`);
      return id;
    });
  }

  text = text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      const safe = sanitizeHref(url);
      if (!safe) return label;
      const ext = /^https?:\/\//i.test(safe) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${safe}"${ext}>${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');

  text = text
    .replace(/\u0000MATH(\d+)\u0000/g, (_, i) => mathSlots[Number(i)] ?? '')
    .replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeSlots[Number(i)] ?? '');
  return text;
}

function isTableRow(line) {
  return /^\|.*\|$/.test(line.trim());
}

function isTableDivider(line) {
  return /^\|(?:\s*:?-+:?\s*\|)+$/.test(line.trim());
}

function splitTableCells(line) {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

export function renderTutorMarkdown(md, options = {}) {
  if (!md) return '';
  const { renderMath = true } = options;
  const escaped = escapeHtml(md).replace(/\r\n/g, '\n');
  const lines = escaped.split('\n');
  const out = [];

  let inCode = false;
  let codeLang = '';
  let codeLines = [];
  let listMode = null; // 'ul' | 'ol'
  let inMathBlock = false;
  let mathLines = [];

  const closeList = () => {
    if (listMode) {
      out.push(`</${listMode}>`);
      listMode = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];

    if (raw.trim().startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLang = raw.trim().slice(3).trim();
        codeLines = [];
      } else {
        const rawCode = codeLines.join('\n');
        const highlighted = highlightCode(rawCode, codeLang);
        const langLabel = codeLang ? escapeHtml(codeLang) : 'code';
        out.push(
          `<div class="tm-code"><div class="tm-code-head"><span class="mono">${langLabel}</span><button type="button" class="tm-code-copy" data-copy-code="1">Copy</button></div><pre><code>${highlighted}</code></pre></div>`
        );
        inCode = false;
        codeLang = '';
      }
      continue;
    }

    if (inCode) {
      codeLines.push(raw);
      continue;
    }

    if (renderMath && raw.trim() === '$$') {
      closeList();
      if (!inMathBlock) {
        inMathBlock = true;
        mathLines = [];
      } else {
        out.push(`<div class="tm-math-block">${formatMathTokens(mathLines.join(' '))}</div>`);
        inMathBlock = false;
      }
      continue;
    }

    if (inMathBlock) {
      mathLines.push(raw.trim());
      continue;
    }

    if (
      renderMath &&
      raw.trim().startsWith('$$') &&
      raw.trim().endsWith('$$') &&
      raw.trim().length > 4
    ) {
      closeList();
      const inner = raw.trim().slice(2, -2).trim();
      out.push(`<div class="tm-math-block">${formatMathTokens(inner)}</div>`);
      continue;
    }

    const line = raw.trimEnd();
    if (!line.trim()) {
      closeList();
      continue;
    }

    // Markdown table
    if (isTableRow(line) && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      closeList();
      const headers = splitTableCells(line);
      i += 1; // skip divider
      const rows = [];
      while (i + 1 < lines.length && isTableRow(lines[i + 1])) {
        rows.push(splitTableCells(lines[i + 1]));
        i += 1;
      }
      const headHtml = headers.map((h) => `<th>${inlineFormat(h, { renderMath })}</th>`).join('');
      const bodyHtml = rows
        .map(
          (row) =>
            `<tr>${headers
              .map((_, idx) => `<td>${inlineFormat(row[idx] ?? '', { renderMath })}</td>`)
              .join('')}</tr>`
        )
        .join('');
      out.push(
        `<div class="tm-table-wrap"><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`
      );
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      closeList();
      out.push('<hr />');
    } else if (line.startsWith('#### ')) {
      closeList();
      out.push(`<h5>${inlineFormat(line.slice(5), { renderMath })}</h5>`);
    } else if (line.startsWith('### ')) {
      closeList();
      out.push(`<h4>${inlineFormat(line.slice(4), { renderMath })}</h4>`);
    } else if (line.startsWith('## ')) {
      closeList();
      out.push(`<h3>${inlineFormat(line.slice(3), { renderMath })}</h3>`);
    } else if (line.startsWith('# ')) {
      closeList();
      out.push(`<h3>${inlineFormat(line.slice(2), { renderMath })}</h3>`);
    } else if (line.startsWith('&gt; ')) {
      closeList();
      out.push(`<blockquote>${inlineFormat(line.slice(5), { renderMath })}</blockquote>`);
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (listMode !== 'ul') {
        closeList();
        out.push('<ul>');
        listMode = 'ul';
      }
      out.push(`<li>${inlineFormat(line.slice(2), { renderMath })}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (listMode !== 'ol') {
        closeList();
        out.push('<ol>');
        listMode = 'ol';
      }
      out.push(`<li>${inlineFormat(line.replace(/^\d+\.\s+/, ''), { renderMath })}</li>`);
    } else {
      closeList();
      out.push(`<p>${inlineFormat(line, { renderMath })}</p>`);
    }
  }

  closeList();
  if (inCode && codeLines.length) {
    out.push(
      `<div class="tm-code"><div class="tm-code-head"><span class="mono">${escapeHtml(codeLang || 'code')}</span></div><pre><code>${highlightCode(codeLines.join('\n'), codeLang)}</code></pre></div>`
    );
  }
  if (inMathBlock && mathLines.length) {
    out.push(`<div class="tm-math-block">${formatMathTokens(mathLines.join(' '))}</div>`);
  }
  return out.join('\n');
}

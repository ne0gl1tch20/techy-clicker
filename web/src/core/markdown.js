const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

function renderInline(source) {
  const tokens = [];
  const hold = html => {
    const key = String.fromCharCode(0) + tokens.length + String.fromCharCode(0);
    tokens.push(html);
    return key;
  };
  let value = escapeHtml(source);
  value = value.replace(/`([^`]+)`/g, (_, code) => hold('<code>' + code + '</code>'));
  value = value.replace(/\[([^\]]+)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)/g, (_, label, rawUrl, title) => {
    const url = rawUrl.replace(/&amp;/g, '&');
    if (!/^(https?:\/\/|mailto:|#)/i.test(url)) return label;
    const attrs = ' href="' + escapeHtml(url) + '"';
    const titleAttr = title ? ' title="' + escapeHtml(title) + '"' : '';
    const external = /^https?:\/\//i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return hold('<a' + attrs + titleAttr + external + '>' + label + '</a>');
  });
  value = value.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  value = value.replace(/~~(.+?)~~/g, '<del>$1</del>');
  value = value.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return value.replace(/\u0000(\d+)\u0000/g, (_, index) => tokens[Number(index)]);
}

export function parseMarkdown(markdown) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const output = [];
  let paragraph = [];
  let listType = null;
  let listItems = [];
  let codeLines = [];
  let inCode = false;

  const flushParagraph = () => {
    if (paragraph.length) {
      output.push('<p>' + renderInline(paragraph.join(' ')) + '</p>');
      paragraph = [];
    }
  };
  const flushList = () => {
    if (!listType) return;
    const tag = listType === 'ordered' ? 'ol' : 'ul';
    output.push('<' + tag + '>' + listItems.map(item => '<li>' + renderInline(item) + '</li>').join('') + '</' + tag + '>');
    listType = null;
    listItems = [];
  };
  const flushCode = () => {
    output.push('<pre><code>' + escapeHtml(codeLines.join('\n')) + '</code></pre>');
    codeLines = [];
    inCode = false;
  };

  for (const line of lines) {
    if (inCode) {
      if (/^\s*```/.test(line)) flushCode();
      else codeLines.push(line);
      continue;
    }
    const fence = line.match(/^\s*```/);
    if (fence) { flushParagraph(); flushList(); inCode = true; continue; }

    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      flushParagraph(); flushList();
      const level = heading[1].length;
      output.push('<h' + level + '>' + renderInline(heading[2]) + '</h' + level + '>');
      continue;
    }
    if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
      flushParagraph(); flushList(); output.push('<hr>'); continue;
    }
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flushParagraph(); flushList();
      output.push('<blockquote><p>' + renderInline(quote[1]) + '</p></blockquote>');
      continue;
    }
    const item = line.match(/^\s*(?:([-*+])|(\d+)\.)\s+(.+)$/);
    if (item) {
      flushParagraph();
      const nextType = item[2] ? 'ordered' : 'unordered';
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      listItems.push(item[3]);
      continue;
    }
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    flushList();
    paragraph.push(line.trim());
  }
  if (inCode) flushCode();
  flushParagraph();
  flushList();
  return output.join('\n');
}

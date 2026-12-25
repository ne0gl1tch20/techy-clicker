import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkdown } from '../src/core/markdown.js';

test('renders common changelog Markdown blocks', () => {
  const html = parseMarkdown('# Release\n\n**New:** feature and `code`.\n\n- First item\n- [Source](https://example.com)\n\n> Notes\n\n---');
  assert.match(html, /<h1>Release<\/h1>/);
  assert.match(html, /<strong>New:<\/strong>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<ul>[\s\S]*<li>First item<\/li>/);
  assert.match(html, /href="https:\/\/example\.com"/);
  assert.match(html, /<blockquote>/);
  assert.match(html, /<hr>/);
});

test('escapes raw HTML and rejects unsafe link protocols', () => {
  const html = parseMarkdown('<img src=x onerror=alert(1)> [bad](javascript:alert(1))');
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /href="javascript:/);
});

test('renders Markdown tables as semantic HTML tables', () => {
  const html = parseMarkdown('| Name | Rule |\n| --- | --- |\n| Version | SemVer |\n| Build | CI number |');
  assert.match(html, /<table>[\s\S]*<thead>[\s\S]*<th>Name<\/th>/);
  assert.match(html, /<td>Version<\/td>/);
  assert.match(html, /<td>CI number<\/td>/);
});


test('wraps Markdown tables in a keyboard-focusable region scrollable on both axes', () => {
  const rows = Array.from({ length: 18 }, (_, index) => `| Row ${index + 1} | ${'A long value that may need horizontal scrolling '.repeat(3)} |`).join('\\n');
  const html = parseMarkdown(`| Name | Description |\\n| --- | --- |\\n${rows}`);
  assert.match(html, /<div class="markdown-table-scroll" role="region" aria-label="Scrollable table" tabindex="0">/);
  assert.match(html, /<table>[\\s\\S]*<thead>[\\s\\S]*<tbody>/);
  assert.match(html, /<td>Row 18<\\/td>/);
});

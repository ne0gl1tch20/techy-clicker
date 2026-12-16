import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('More menu restores the Worlds description and defaults to List layout', async () => {
  const html = await read('../index.html');
  const shell = await read('../src/interactions/shell.js');
  const styles = await read('../src/styles/06-content-progression.css');
  assert.match(html, /id="open-worlds"[^>]*>[\s\S]*?<b>Worlds<\/b><small(?:\\s[^>]*)?>Explore planets, unlock new worlds and travel between their independent economies<\/small>/);
  assert.match(html, /data-more-layout="list" aria-pressed="true">List/);
  assert.match(html, /data-more-layout="grid" aria-pressed="false">Grid/);
  assert.match(shell, /savedMoreLayout = 'list'/);
  assert.match(shell, /techy-clicker-more-layout/);
  assert.match(shell, /more-grid-mode/);
  assert.match(styles, /\.more-grid-mode \.more-menu-items\{display:grid/);
});

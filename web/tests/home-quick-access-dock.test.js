import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readStyles } from './helpers/styles.js';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const styles = readStyles();

test('Home quick bar and three purchase cards share one dock above bottom navigation', () => {
  const dock = html.match(/<section id="home-quick-access-dock"[\s\S]*?<\/section>/)?.[0] || '';
  assert.ok(dock, 'Home quick access dock exists');
  assert.ok(dock.indexOf('home-quick-bar-react-root') < dock.indexOf('home-generators'));
  assert.match(html, /<main id="screen" class="screen home-dock-active"(?:\\s[^>]*)?>/);
  assert.ok(html.indexOf('</main>') < html.indexOf('id="home-quick-access-dock"'));
  assert.ok(html.indexOf('id="home-quick-access-dock"') < html.indexOf('<nav class="bottom-nav"'));
});

test('Home dock stays pinned above the navigation and only appears on Home', () => {
  assert.match(styles, /\.home-quick-access-dock\{[^}]*position:absolute[^}]*bottom:calc\(68px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(styles, /#app\[data-page="home"\] \.home-quick-access-dock\{display:block\}/);
  assert.match(styles, /#screen\.home-dock-active\{padding-bottom:/);
  assert.match(main, /app\.dataset\.page = value/);
  assert.match(main, /screen\.classList\.toggle\('home-dock-active', value === 'home'\)/);
});

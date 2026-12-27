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
  assert.match(html, /<main id="screen" class="screen home-dock-active"(?:\s[^>]*)?>/);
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


test('Home dollar shortcut fills a real circular stroke over one second and bounces only at cycle completion', async () => {
  const screenViews = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  assert.match(screenViews, /home-compact-dollar-fill/);
  assert.match(screenViews, /h\('circle'.*cx:'17'.*cy:'17'.*r:'13'/);
  assert.match(styles, /\.home-compact-dollar-fill\{[^}]*stroke-dasharray:81\.68[^}]*stroke-dashoffset:81\.68[^}]*animation:home-dollar-progress 1s linear infinite/);
  assert.match(styles, /@keyframes home-dollar-progress\{0%\{stroke-dashoffset:81\.68\}90%,100%\{stroke-dashoffset:0\}\}/);
  assert.match(styles, /@keyframes home-dollar-bounce\{0%,88%,100%\{translate:0 0\}92%\{translate:0 -2px\}96%\{translate:0 0\}\}/);
  assert.doesNotMatch(styles, /\.home-compact-dollar\{[^}]*animation:home-dollar-bounce \.72s/);
});


test('Nimmy help temporarily takes over the quick-access dock and restores all three generator shortcuts', () => {
  assert.match(main, /generators\.hidden=nimmyHelpOpen/);
  assert.match(main, /classList\.toggle\('is-nimmy-help-open',nimmyHelpOpen\)/);
  assert.match(styles, /\.home-quick-access-dock\.is-nimmy-help-open #home-generators\{display:none!important\}/);
  assert.match(styles, /#screen\.nimmy-help-dock-active\{padding-bottom:/);
  assert.match(styles, /\.nimmy-help-scroll\{[^}]*overflow-y:auto/s);
});

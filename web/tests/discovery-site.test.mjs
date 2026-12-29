import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, writeFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assembleDiscoverySite } from '../scripts/assemble-discovery-site.mjs';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const localeNames = ['ar','bn','de','en','es','fil','fr','hi','id','it','ja','ko','ms','nl','pl','pt-BR','ru','th','tr','uk','vi','zh-CN','zh-TW'];

test('discovery hub has a clear full-game destination and companion positioning', async () => {
  const html = await read('../site/index.html');
  assert.match(html, /Play in your browser/);
  assert.match(html, /Get the Android app/);
  assert.match(html, /\.\/game\//);
  assert.match(html, /releases\/latest/);
  assert.match(html, /browser saves stay on this device/);
  assert.match(html, /wiki\.html/);
  assert.match(html, /id="try-me"/);
  assert.match(html, /id="systems"/);
});

test('wiki covers the current major game systems and can be searched locally', async () => {
  const html = await read('../site/wiki.html');
  const js = await read('../site/site.js');
  for (const topic of ['Getting started','Economy & production','Progression','Collection & teams','Activities & rewards','Player tools','Developer notes']) assert.ok(js.includes(topic), 'missing wiki category: '+topic);
  for (const topic of ['Supported browsers & Web Play','Wishes, rarity & pity','Save Rank','Worlds & unlock requirements','Events & seasonal celebrations','Arcade & minigames','Save slots, backups & exports','Languages & localization']) assert.ok(js.includes(topic), 'missing wiki article: '+topic);
  assert.match(html, /id="wiki-search"/);
  assert.match(js, /Chrome is on the supported-browser whitelist/);
  assert.match(html, /Play in your browser/);
  assert.match(js, /addEventListener\('input'/);
  assert.match(js, /toLowerCase\(\)/);
});

test('Try Me is a short, bounded sample and never touches player storage or network APIs', async () => {
  const html = await read('../site/index.html');
  const js = await read('../site/site.js');
  assert.match(html, /type="range" min="0" max="5"/);
  assert.match(js, /6\*Math\.pow\(1\.65,n\)/);
  assert.match(js, /This preview does not change a real save/);
  for (const forbidden of [/\blocalStorage\s*(?:\.|\[)/,/\bsessionStorage\s*(?:\.|\[)/,/\bindexedDB\s*(?:\.|\[)/,/\bfetch\s*\(/,/\bXMLHttpRequest\b/,/\bWebSocket\b/,/\bserviceWorker\b/,/\bdocument\.cookie\b/]) {
    assert.doesNotMatch(js, forbidden, 'website script must not access player storage or network APIs');
  }
});

test('static website has no remote font or backend dependency', async () => {
  const html = await read('../site/index.html');
  const css = await read('../site/styles.css');
  const js = await read('../site/site.js');
  assert.doesNotMatch(css, /@import|url\(\s*https?:/i);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/i);
  assert.doesNotMatch(js, /https?:\/\//i);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(html, /name="viewport"/);
  assert.match(html, /class="skip"/);
});

test('all 23 locale packs show the implemented ×1.65 generator upgrade factor', async () => {
  for (const locale of localeNames) {
    const pack = JSON.parse(await readFile(new URL('../src/locales/'+locale+'.json', import.meta.url), 'utf8'));
    const key = Object.keys(pack).find(value => value.startsWith('For each generator:'));
    assert.ok(key, locale+' is missing the generator formula translation key');
    assert.match(pack[key], /1[.,]65\^/, locale+' has an outdated generator upgrade factor');
  }
  const renderer = await read('../src/ui/shop-renderers.js');
  assert.match(renderer, /BOOST ×1\.65/);
  assert.doesNotMatch(renderer, /BOOST ×1\.5(?!\d)/);
});

test('Pages assembly replaces only the public entry page and preserves game resources', async () => {
  const root = await mkdtemp(join(tmpdir(), 'techy-site-'));
  const dist = join(root, 'dist'), game = join(dist, 'game'), site = join(root, 'site');
  try {
    await mkdir(join(game, 'assets'), { recursive: true });
    await mkdir(join(dist, 'updates'), { recursive: true });
    await mkdir(site, { recursive: true });
    await writeFile(join(game, 'index.html'), '<script src="./assets/game.js"></script>');
    await writeFile(join(game, 'assets/game.js'), 'game bundle');
    await writeFile(join(dist, 'updates/release-manifest.json'), '{}');
    for (const file of ['index.html','wiki.html','styles.css','site.js','favicon.svg','404.html','robots.txt','sitemap.xml']) {
      await writeFile(join(site, file), file === 'index.html' ? '<a href="./wiki.html"></a><script src="./site.js"></script><a href="https://github.com/ne0gl1tch20/techy-clicker/releases/latest">Get game</a>' : file);
    }
    const result = await assembleDiscoverySite({ distDir: dist, siteDir: site });
    assert.equal(result.files.length, 8);
    assert.match(await readFile(join(dist, 'index.html'), 'utf8'), /wiki\.html/);
    assert.equal(await readFile(join(game, 'index.html'), 'utf8'), '<script src="./assets/game.js"></script>');
    assert.equal(await readFile(join(game, 'assets/game.js'), 'utf8'), 'game bundle');
    assert.equal(await readFile(join(dist, 'updates/release-manifest.json'), 'utf8'), '{}');
    await access(join(dist, 'wiki.html'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});


test('wiki copy keeps the friendly README-style voice', async () => {
  const html = await read('../site/wiki.html');
  const js = await read('../site/site.js');
  assert.match(html, /Got questions about the game\?/);
  assert.match(html, /PICK A TOPIC/);
  assert.match(js, /Your little setup/);
  assert.match(js, /Pinky promise/);
  assert.match(js, /No guide found for that one/);
});


test('Chrome install promotion is mounted at the top of More and excluded from native hosts', async () => {
  const html = await read('../index.html');
  const main = await read('../src/main.js');
  const promo = await read('../src/ui/react/chrome-install-promo.js');
  const styles = await read('../src/styles/22-chrome-install-promo.css');
  const moreStart = html.indexOf('<section class="more-screen hidden">');
  const promoPosition = html.indexOf('id="chrome-install-promo-root"', moreStart);
  const extrasPosition = html.indexOf('>EXTRAS</span>', moreStart);
  assert.ok(moreStart >= 0 && promoPosition > moreStart && promoPosition < extrasPosition, 'promo host must appear before the EXTRAS heading inside More');
  assert.match(main, /!Capacitor\.isNativePlatform\(\)[\s\S]*!window\.__TAURI_INTERNALS__[\s\S]*isChromeBrowser\(\)/);
  assert.match(main, /getElementById\('chrome-install-promo-root'\)/);
  assert.match(promo, /Playing in Chrome\?/);
  assert.match(promo, /releases\/latest/);
  assert.match(styles, /position: relative/);
  assert.doesNotMatch(styles, /position: fixed/);
});

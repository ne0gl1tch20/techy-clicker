import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const siteDir = new URL('../site/', import.meta.url);
const read = name => readFile(new URL(name, siteDir), 'utf8');

test('static site scripts pass Node syntax checks and all local page links resolve', async () => {
  const home = await read('index.html');
  const wiki = await read('wiki.html');
  const js = await read('site.js');
  for (const file of ['index.html','wiki.html','styles.css','site.js','favicon.svg','404.html','robots.txt','sitemap.xml']) await access(new URL(file, siteDir));
  execFileSync(process.execPath, ['--check', fileURLToPath(new URL('site.js', siteDir))]);
  execFileSync(process.execPath, ['--check', fileURLToPath(new URL('../scripts/assemble-discovery-site.mjs', import.meta.url))]);
  for (const [,id] of home.matchAll(/href="#([^"]+)"/g)) assert.ok(home.includes('id="'+id+'"'), 'broken landing-page anchor #'+id);
  const groups = new Set([...js.matchAll(/id:'([^']+)',icon:/g)].map(match => match[1]));
  for (const [,id] of home.matchAll(/href="\.\/wiki\.html#([^"]+)"/g)) assert.ok(groups.has(id), 'broken wiki category link #'+id);
  assert.match(wiki, /href="\.\/styles\.css"/);
  assert.match(wiki, /src="\.\/site\.js"/);
});

test('service worker caches each static page at its own request URL', async () => {
  const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /cache\.put\(request, response\.clone\(\)\)/);
  assert.match(sw, /cache\.match\(request\).*cache\.match\(INDEX_URL\)/s);
});

test('wiki content has a broad searchable catalogue rather than placeholder cards', async () => {
  const js = await read('site.js');
  const articleTitles = ['What is Techy Clicker?','Your first minutes','Supported browsers & Web Play','Currencies at a glance','How production works','The 10 generator types','Upgrade systems','Prestige','Save Rank','Worlds & unlock requirements','Wishes, rarity & pity','Teams & character bonuses','Objectives & reward track','Daily rewards & achievements','Events & seasonal celebrations','Arcade & minigames','Save slots, backups & exports','Settings, profile & accessibility','Notifications','Music & audio','World visuals & animation','Architecture overview','Languages & localization','Tests & quality checks','About this website','FAQ & troubleshooting'];
  for (const title of articleTitles) assert.ok(js.includes(title), 'missing guide: '+title);
});

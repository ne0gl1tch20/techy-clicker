import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolveAmbientScene } from '../src/ui/ambient-world.js';

test('world identity selects a distinct 3D environment palette', () => {
  const techy = resolveAmbientScene('home', 'home');
  const candy = resolveAmbientScene('candy', 'home');
  const cosmic = resolveAmbientScene('cosmic', 'home');
  assert.equal(techy.mode, 'sky');
  assert.equal(candy.mode, 'sky');
  assert.equal(cosmic.mode, 'sky');
  assert.notEqual(techy.top, candy.top);
  assert.notEqual(candy.top, cosmic.top);
  assert.notEqual(techy.accent, cosmic.accent);
});

test('page identity selects the matching environment family', () => {
  assert.equal(resolveAmbientScene('home', 'home').mode, 'sky');
  assert.equal(resolveAmbientScene('candy', 'shop').mode, 'shop');
  assert.equal(resolveAmbientScene('cosmic', 'team').mode, 'team');
  assert.equal(resolveAmbientScene('cosmic', 'worlds').mode, 'worlds');
  assert.equal(resolveAmbientScene('home', 'achievements').mode, 'achievements');
  assert.equal(resolveAmbientScene('home', 'settings').mode, 'settings');
  assert.equal(resolveAmbientScene('home', 'music').mode, 'music');
});

test('unknown world and page values fall back safely', () => {
  const fallback = resolveAmbientScene('unknown-world', 'unknown-page');
  assert.equal(fallback.top, resolveAmbientScene('home', 'home').top);
  assert.equal(fallback.mode, 'dashboard');
});

test('each major game page has its own purpose-built environment', () => {
  const pages = ['home','shop','team','worlds','achievements','stats','save-rank','wishes','events','notifications','more','settings','profile','slots','music','minigames','changelog','about','licenses','developer'];
  const modes = pages.map(page => resolveAmbientScene('home', page).mode);
  assert.equal(new Set(modes).size, pages.length);
});

test('the 2D-to-3D middle overlay uses 65% opacity and stronger backdrop blur', async () => {
  const css = await readFile(new URL('../src/styles/11-winter-world.css', import.meta.url), 'utf8');
  assert.ok(css.includes('opacity:.65;backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px)'));
});

test('curated ambient meshes are locally bundled from verified Poly Haven CC0 models', async () => {
  const downloader = await readFile(new URL('../scripts/download-ambient-models.mjs', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  for (const id of ['potted_plant_01','wooden_display_shelves_01','portable_cassette_player','pocket_watch','postcard_set_01','wooden_lantern_01']) {
    assert.ok(downloader.includes(id), 'missing curated model '+id);
  }
  assert.ok(downloader.includes("API+'/files/'"));
  assert.ok(downloader.includes('CC0 1.0'));
  assert.ok(downloader.includes("gltf?.['1k']?.gltf"));
  assert.ok(renderer.includes('GLTFLoader'));
  assert.ok(renderer.includes('assets/ambient/manifest.json'));
  assert.ok(renderer.includes("asset.page===page"), 'meshes should load only for the active page');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ENCYCLOPEDIA_ARTICLES } from '../src/data/encyclopedia.js';
import { CHARACTERS } from '../src/core/wishes.js';

test('encyclopedia covers the main player-facing game systems and world lore', () => {
  const categories = new Set(ENCYCLOPEDIA_ARTICLES.map(article => article.category));
  const titles = ENCYCLOPEDIA_ARTICLES.map(article => article.title);
  assert.equal(ENCYCLOPEDIA_ARTICLES.length, 50);
  assert.equal(CHARACTERS.length, 230);
  assert.ok(ENCYCLOPEDIA_ARTICLES.some(article => article.title === 'Save integrity and recovery'));
  assert.ok(ENCYCLOPEDIA_ARTICLES.some(article => article.title === 'Music library and playlists'));
  assert.ok(ENCYCLOPEDIA_ARTICLES.some(article => article.title === 'Character worlds and Wish pools'));
  assert.equal(new Set(titles).size, titles.length);
  for (const category of ['Core gameplay','Production','Upgrades','Currencies','Team','Worlds and Prestige','Progression','Collection and wishes','Rewards and records','Systems and saves','World lore','Arcade and minigames']) {
    assert.ok(categories.has(category), 'missing category: '+category);
  }
  for (const article of ENCYCLOPEDIA_ARTICLES) {
    assert.ok(article.summary.length > 10, article.title+' needs a useful summary');
    assert.ok(article.body.length > 0, article.title+' needs article content');
  }
});

test('encyclopedia is searchable and compact on narrow screens', async () => {
  const renderer = await readFile(new URL('../src/ui/encyclopedia-renderer.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/styles/05-encyclopedia.css', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(renderer, /search\?\.addEventListener\('input'/);
  assert.match(renderer, /toLocaleLowerCase/);
  assert.match(renderer, /CHARACTERS\.filter/);
  assert.match(renderer, /character\.description/);
  assert.match(html, /id="encyclopedia-search"/);
  assert.match(html, /id="encyclopedia-articles"/);
  assert.match(css, /@media\(max-width:560px\)/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\)/);
});

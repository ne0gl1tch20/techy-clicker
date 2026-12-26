import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ENCYCLOPEDIA_ARTICLES } from '../src/data/encyclopedia.js';
import { CHARACTERS } from '../src/core/wishes.js';

test('encyclopedia covers the main player-facing game systems and world lore', () => {
  const categories = new Set(ENCYCLOPEDIA_ARTICLES.map(article => article.category));
  const titles = ENCYCLOPEDIA_ARTICLES.map(article => article.title);
  assert.equal(ENCYCLOPEDIA_ARTICLES.length, 50);
  assert.equal(CHARACTERS.length, 380);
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


test('encyclopedia formulas stay aligned with implemented game systems', async () => {
  const article = title => ENCYCLOPEDIA_ARTICLES.find(item => item.title === title);
  assert.match(article('Manual tapping').body.join(' '), /perClick.*2\.35/);
  assert.match(article('Passive production').body.join(' '), /1\.5\^generator upgrade level/);
  assert.match(article('Passive production').body.join(' '), /seasonal events boost production by ×2.*Christmas Day and New Year's Day.*×3/i);
  assert.match(article('Character copies and fragments').body.join(' '), /character level.*0\.10/i);
  assert.match(article('Arcade rewards and records').body.join(' '), /floor\(active seconds \/ 20\).*floor\(score \/ 80\)/);
  assert.match(article('Prestige').body.join(' '), /50 \+ \(current Prestige count × 25\)/);
  assert.match(article('Passive production').body.join(' '), /Core income is 1 \+ \(Core income level × 0\.20\)/);
  assert.match(article('Character worlds and Wish pools').body.join(' '), /5-star rarity at positions 1, 14, 27, 40 and 53/);
  const english = JSON.parse(await readFile(new URL('../src/locales/en.json', import.meta.url), 'utf8'));
  assert.match(english['Formula: max(1, floor(perClick × Prestige × (1 + Core tap level × 0.25) × (1 + Overclock Chip level × 0.10) × team tap multiplier × Save Rank tap multiplier)). The ordinary Tap Upgrade doubles perClick each time it is purchased; its next price is floor(current price × 2.35).'], /2\.25\^upgrade level.*economic stage multiplier/);
  assert.match(english['For each generator: owned count × base rate × 1.5^generator upgrade level × Prestige multiplier × Core income multiplier × Gem income multiplier × team income multiplier × Save Rank income multiplier. Core income is 1 + (Core income level × 0.20); Gem income is 1 + (Quantum Relay level × 0.08). Team automation is calculated separately as the fully boosted tap rate × the team’s automatic-tapping rate, then added to generator output.'], /1\.65\^generator upgrade level.*economic stage multiplier/);
  const [economy, wishes, progression, objectives, team, events, minigames, worldCharacters] = await Promise.all([
    readFile(new URL('../src/core/economy.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/core/wishes.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/core/progression.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/core/objectives.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/core/team.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/core/events.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/core/minigames.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/data/world-characters.js', import.meta.url), 'utf8')
  ]);
  assert.match(economy, /state\.perClick = currencyStateValue\(toCurrencyBigInt\(state\.perClick, 1n\) \* 2n\)/);
  assert.match(economy, /export function getTapUpgradeCost\(state\)/);
  assert.match(economy, /GENERATOR_UPGRADE_MULTIPLIER = 1\.65/);
  assert.match(economy, /getPrestigeRequirement\(state\)/);
  assert.match(wishes, /CHARACTER_UPGRADE_COST = 50/);
  assert.match(wishes, /level \* 0\.1/);
  assert.match(progression, /return 100 \+ \(safeRank - 1\) \* 50/);
  assert.match(objectives, /OBJECTIVE_SEASON_DAYS = 28/);
  assert.match(team, /member\.id==='daniel'\?0\.05:0\.08/);
  assert.match(events, /return getSeasonalEvent\(config, now\) \? 2 : 1/);
  assert.match(events, /month === 12 && day === 25.*return 3/);
  assert.match(events, /month === 1 && day === 1.*return 3/);
  assert.match(minigames, /calculateMinigameGemReward\(game\.score, active, testMode\)/);
  assert.match(minigames, /Math\.floor\(seconds \/ 20\) \+ Math\.floor\(points \/ 80\)/);
});

test('About links to the landing page and Encyclopedia links to the online Wiki', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const landingPage = 'https://ne0gl1tch20.github.io/techy-clicker/';
  const onlineWiki = 'https://ne0gl1tch20.github.io/techy-clicker/wiki.html';
  const about = html.slice(html.indexOf('<section class="about-screen'), html.indexOf('<section class="licenses-screen'));
  const encyclopedia = html.slice(html.indexOf('<section class="tutorials-screen'), html.indexOf('<section class="generator-encyclopedia-screen'));
  assert.match(about, new RegExp(landingPage.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(about, new RegExp(onlineWiki.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(about, /<b>Techy Clicker<\/b>/);
  assert.match(about, /<b>Encyclopedia<\/b>/);
  assert.match(encyclopedia, new RegExp(onlineWiki.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(encyclopedia, />Encyclopedia<\/a>/);
});

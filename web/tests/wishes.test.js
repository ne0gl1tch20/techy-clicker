import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE } from '../src/data/game-data.js';
import {
  WISH_COST, WISH_TEN_COST, WISH_RATES, FIVE_STAR_PITY, FOUR_STAR_PITY,
  performWishes, performCombinedWishes, normalizeCollection
} from '../src/core/wishes.js';

test('published rarity odds match the actual wish engine rates', () => {
  assert.deepEqual(WISH_RATES, { 5: 0.01, 4: 0.09, 3: 0.90 });
  assert.equal(WISH_COST, 160);
  assert.equal(WISH_TEN_COST, 1600);
});

test('Wish x1 and Wish x10 charge the exact displayed costs', () => {
  const one = { ...structuredClone(DEFAULT_SAVE), gems: WISH_COST };
  const ten = { ...structuredClone(DEFAULT_SAVE), gems: WISH_TEN_COST };
  assert.equal(performWishes(one, 1, { rng: () => 0.999 }).ok, true);
  assert.equal(one.gems, 0);
  assert.equal(performWishes(ten, 10, { rng: () => 0.999 }).ok, true);
  assert.equal(ten.gems, 0);
});

test('ten-pull guarantee awards a four-star-or-higher character by pull ten', () => {
  const state = { ...structuredClone(DEFAULT_SAVE), gems: WISH_TEN_COST };
  const result = performWishes(state, 10, { rng: () => 0.999 });
  assert.equal(result.ok, true);
  assert.equal(result.results.length, 10);
  assert.ok(result.results[9].character.rarity >= 4);
  assert.equal(result.pity.pity4, 0);
});

test('combined Wishes append durable chronological history entries and legacy saves normalize safely', () => {
  const state = { ...structuredClone(DEFAULT_SAVE), gems: WISH_COST };
  const now = Date.UTC(2026, 11, 30, 2, 15);
  const result = performCombinedWishes(state, 1, { rng: () => 0.1, now });
  assert.equal(result.ok, true);
  assert.equal(state.collection.wishHistory.length, 1);
  const [entry] = state.collection.wishHistory;
  assert.equal(entry.kind, 'character');
  assert.equal(typeof entry.name, 'string');
  assert.ok(entry.name.length > 0);
  assert.equal(entry.obtainedAt, now);
  assert.equal(entry.rarity, result.results[0].character.rarity);
  assert.equal(normalizeCollection({ wishHistory: [{ kind:'invalid', name:'bad' }, { kind:'pet', name:'Byte Bunny', rarity:4, worldId:'home', obtainedAt:now }] }).wishHistory.length, 1);
});

test('Wish History shortcut and overlay stay attached to the Wish screen', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const navigation = await readFile(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const styles = await readFile(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(html, /wish-history-launcher hidden/);
  assert.match(html, /id="wish-history-overlay"[^>]*role="dialog"/);
  assert.match(html, /data-icon="history"/);
  assert.match(main, /document\.body\.appendChild\(wishHistoryOverlay\)/);
  assert.match(navigation, /wish-history-launcher[\s\S]*?next !== 'wishes'/);
  assert.match(styles, /\.wish-history-launcher\{position:fixed/);
  assert.match(styles, /\.wish-history-overlay\{position:fixed/);
  assert.match(styles, /width:100vw!important/);
  assert.match(styles, /min-width:100vw!important/);
  assert.match(styles, /height:100dvh!important/);
  assert.match(styles, /z-index:2147483000!important/);
  assert.match(styles, /\.wish-history-panel\{box-sizing:border-box;min-height:0;max-height:calc\(100vh/);
  assert.match(styles, /height:100dvh/);
  assert.match(styles, /\.wish-history-list\{flex:1 1 auto;min-height:0/);
  assert.match(styles, /@media\(max-height:520px\)/);
});

test('wish engine rejects unaffordable or unsupported pull counts without spending Gems', () => {
  const state = { ...structuredClone(DEFAULT_SAVE), gems: WISH_COST - 1 };
  assert.equal(performWishes(state, 1).reason, 'insufficient-gems');
  assert.equal(performWishes(state, 2).reason, 'invalid-count');
  assert.equal(state.gems, WISH_COST - 1);
});

test('pity limits remain aligned with the Wish Shop guarantee copy', () => {
  assert.equal(FOUR_STAR_PITY, 10);
  assert.equal(FIVE_STAR_PITY, 50);
});

import { CHARACTERS, STARTER_CHARACTER_IDS, claimStarterCharacter, setActiveCharacter } from '../src/core/wishes.js';
import { filterCharacterCollection } from '../src/ui/page-renderers.js';

test('character collection contains 380 unique, valid entries and all starter choices', () => {
  assert.equal(CHARACTERS.length, 380);
  assert.equal(new Set(CHARACTERS.map(item => item.id)).size, 380);
  assert.ok(CHARACTERS.every(item => [3, 4, 5].includes(item.rarity)));
  assert.ok(CHARACTERS.every(item => ['tap', 'income', 'discount', 'auto'].includes(item.perk)));
  assert.deepEqual(STARTER_CHARACTER_IDS, ['nova', 'echo', 'orbit']);
  assert.ok(STARTER_CHARACTER_IDS.every(id => CHARACTERS.some(item => item.id === id)));
});

test('starter pack grants the three starter characters once and activates the selected choice', () => {
  const state = structuredClone(DEFAULT_SAVE);
  const result = claimStarterCharacter(state, 'echo');
  assert.equal(result.ok, true);
  assert.equal(result.characters.length, 3);
  assert.equal(state.collection.activeCharacterId, 'echo');
  assert.deepEqual(Object.keys(state.collection.characters).sort(), ['echo', 'nova', 'orbit']);
  assert.equal(claimStarterCharacter(state, 'nova').reason, 'already-claimed');
  assert.equal(Object.keys(state.collection.characters).length, 3);
});

test('starter pack rejects invalid choices without consuming the one-time claim', () => {
  const state = structuredClone(DEFAULT_SAVE);
  assert.equal(claimStarterCharacter(state, 'unknown').reason, 'invalid-character');
  assert.notEqual(state.collection?.starterPackClaimed, true);
  assert.equal(claimStarterCharacter(state, 'nova').ok, true);
});


test('character collection filters search, ownership, rarity and role without mutating saved collection data', () => {
  const collection = { characters: { nova:{level:0,fragments:0}, echo:{level:0,fragments:0} }, activeCharacterId:'nova' };
  const before = structuredClone(collection);
  assert.equal(filterCharacterCollection(CHARACTERS, collection).length, 380);
  assert.equal(filterCharacterCollection(CHARACTERS, collection, { ownership:'owned' }).length, 2);
  assert.equal(filterCharacterCollection(CHARACTERS, collection, { ownership:'unowned' }).length, 378);
  assert.ok(filterCharacterCollection(CHARACTERS, collection, { rarity:'5' }).every(item => item.rarity === 5));
  assert.ok(filterCharacterCollection(CHARACTERS, collection, { role:'Efficiency' }).every(item => item.role === 'Efficiency'));
  assert.ok(filterCharacterCollection(CHARACTERS, collection, { query:'nova' }).some(item => item.id === 'nova'));
  assert.equal(filterCharacterCollection(CHARACTERS, collection, { query:'no-match-character' }).length, 0);
  assert.deepEqual(collection, before);
});


test('final card removes both skip controls and leaves only the summary action', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/ui/wish-cinematic.js', import.meta.url), 'utf8');
  assert.ok(source.includes('const isFinalCard = activeReveal.index + 1 === activeReveal.results.length;'));
  assert.ok(source.includes("if (isFinalCard) overlay.querySelector('header [data-wish-reveal-skip]')?.remove();"));
  assert.ok(source.includes("(isFinalCard ? '' : '<button class=\"text-button\" data-wish-reveal-skip>SKIP REVEAL</button>')"));
  assert.ok(source.includes("(isFinalCard ? 'VIEW SUMMARY' : 'NEXT · TAP TO REVEAL')"));
});


test('each world has a 60+ exclusive character pool and wishes stay inside the active world', () => {
  assert.deepEqual(Object.fromEntries(['home','candy','cosmic'].map(world => [world, CHARACTERS.filter(item => item.world === world).length])), { home:150, candy:115, cosmic:115 });
  const state = structuredClone(DEFAULT_SAVE);
  state.worldState.activeWorldId = 'candy';
  state.worldState.unlocked = ['home','candy'];
  state.gems = WISH_COST;
  const result = performWishes(state, 1, { rng: () => 0.999 });
  assert.equal(result.ok, true);
  assert.equal(result.results[0].worldId, 'candy');
  assert.equal(result.results[0].character.world, 'candy');
  assert.equal(setActiveCharacter(state, 'nova'), false);
  assert.equal(setActiveCharacter(state, result.results[0].character.id), true);
  assert.equal(state.collection.wish.byWorld.candy.pity5, state.collection.wish.pity5);
  assert.equal(state.collection.wish.byWorld.home.pity5, 0);
});

test('orbital wish cutscene targets a planet and includes an impact burst', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/ui/wish-cinematic.js', import.meta.url), 'utf8');
  assert.ok(source.includes('const planet=new THREE.Group()'));
  assert.ok(source.includes('const flash=new THREE.Mesh'));
  assert.ok(source.includes('const shock=new THREE.Mesh'));
  assert.ok(source.includes('const count=rarity>=5?520:rarity===4?320:180'));
  assert.ok(source.includes('A SHOOTING STAR IS APPROACHING'));
});


test('orbital wish approach uses a cinematic camera dolly while retaining impact shake', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/ui/wish-cinematic.js', import.meta.url), 'utf8');
  assert.ok(source.includes('const approach=smooth(elapsed/3.9),retreat=smooth((elapsed-4.15)/1.05);'));
  assert.ok(source.includes('THREE.MathUtils.lerp(8.8,6.65,approach)'));
  assert.ok(source.includes('camera.lookAt(hit.x*.12,hit.y*.12,-3.6)'));
  assert.ok(source.includes('Math.sin(elapsed*65)*.07*shake'), 'impact retains a short camera shake');
});


test('wish cinematic uses reference-level planetary shading, denser starfields and rarity-scaled portal bursts', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/ui/wish-cinematic.js', import.meta.url), 'utf8');
  for (const token of ['new THREE.ShaderMaterial','const stars=new Float32Array(1100*3)','const outerOrbit=new THREE.Group()','[1.38,.006,-.72,.65,-.4]','const shockHalo=new THREE.Mesh','const count=rarity>=5?520:rarity===4?320:180','trailPoints.length>120']) {
    assert.ok(source.includes(token), 'missing cinematic refinement: '+token);
  }
});


test('premium Wish Shop keeps live guarantee hooks, real rates and both existing pull actions', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(source.includes('wish-panel-premium'));
  assert.ok(source.includes('class="wish-banner-stars"'));
  assert.ok(source.includes('class="wish-banner-bottomline"'), "the current premium banner keeps its compact footer treatment");
  assert.ok(source.includes('<span>160 Gems</span> · <span>1,600 Gems</span>'), "costs stay split into existing locale dictionary keys");
   assert.ok(source.includes("A 5-star resets both pity counters; a 4-star resets the 4-star counter."), "guarantee copy reuses the complete existing English dictionary key");
   assert.ok(!source.includes("A 4-star or higher is guaranteed no later than the 10th pull. Pity is tracked separately per world."), "avoid a shortened guarantee phrase that is missing from locale dictionaries");
  assert.ok(source.includes("A single Wish costs 160 Gems. Ten Wishes cost 1,600 Gems. Base rates are 1% for 5-star, 9% for 4-star and 90% for 3-star characters."), "Wish costs and base rates reuse the complete existing translated dictionary key");
  assert.ok(source.includes('class="wish-rate-details"'));
  assert.ok(source.includes('class="wish-guarantee-grid"'));
  assert.equal((source.match(/id="wishes-pity-five"/g) || []).length, 1);
  assert.equal((source.match(/id="wishes-pity-four"/g) || []).length, 1);
  assert.equal((source.match(/id="wishes-total"/g) || []).length, 1);
  assert.match(source, /wish-rate-five[\s\S]*?1%/);
  assert.match(source, /wish-rate-four[\s\S]*?9%/);
  assert.match(source, /wish-rate-three[\s\S]*?90%/);
  assert.match(source, /data-wish-count="1"/);
  assert.match(source, /data-wish-count="10"/);
  assert.match(source, /160 Gems/);
  assert.match(source, /1,600 Gems/);
  assert.ok(source.includes('@media(prefers-reduced-motion:reduce)'));
});


test('premium Wish guarantee bars reflect live pity progress without changing guarantee counters', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/ui/page-renderers.js', import.meta.url), 'utf8');
  assert.ok(source.includes('collection.wish.pity5/fiveStarPity*100'));
  assert.ok(source.includes('collection.wish.pity4/fourStarPity*100'));
  assert.ok(source.includes("pity5Track.style.width"));
  assert.ok(source.includes("pity4Track.style.width"));
  assert.ok(source.includes("petPity.pity5/fiveStarPity*100"));
  assert.ok(source.includes("petPity.pity4/fourStarPity*100"));
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/id="pets-wishes-pity-five"/);assert.match(html,/id="pets-wishes-pity-four"/);
});


test('unowned collection entries render only a question-mark card with no character details', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/ui/page-renderers.js', import.meta.url), 'utf8');
  assert.ok(source.includes("if (!owned) return '<article class=\"character-card is-locked\""));
  assert.ok(source.includes('class=\"character-locked-icon\" aria-hidden=\"true\">?</span></article>'));
  assert.ok(source.includes("t('Unowned character')"));
  const lockedBranch = source.slice(source.indexOf("if (!owned) return"), source.indexOf("return '<article class=\"character-card rarity-", source.indexOf("if (!owned) return")));
  for (const hiddenDetail of ['item.name','item.role','item.description','item.perk','renderCharacterPortrait(item)']) {
    assert.ok(!lockedBranch.includes(hiddenDetail), 'unowned cards must not expose '+hiddenDetail);
  }
});

test('Wish pull controls live outside the scroll container and stay viewport-fixed only on Wish', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const navigation = await readFile(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const styles = await readFile(new URL('../src/styles/05-home-gameplay.css', import.meta.url), 'utf8');
  const mainStart = source.indexOf('<main id="screen"');
  const mainEnd = source.indexOf('</main>', mainStart);
  const controls = source.indexOf('class="wish-actions wish-actions-premium hidden"');
  assert.ok(mainStart >= 0 && mainEnd > mainStart, 'the scrolling screen wrapper exists');
  assert.ok(controls > mainEnd, 'Wish controls are a sibling of the scrolling screen, not inside it');
  assert.ok(source.indexOf('data-wish-count="1"', controls) > mainEnd);
  assert.ok(source.indexOf('data-wish-count="10"', controls) > mainEnd);
  assert.match(source, /\.wish-actions-premium\{position:fixed;z-index:90/);
  assert.match(source, /bottom:calc\(72px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(source, /\.wish-actions-premium \.wish-pull-button\{min-height:36px/);
  assert.match(source, /\.wish-button-icon,\.wish-button-icon svg\{width:15px;height:15px\}/);
  assert.match(source, /\.wish-actions-premium \.wish-button-end\{display:none\}/);
  assert.match(navigation, /\.wish-actions-premium'\)\?\.classList\.toggle\('hidden', next !== 'wishes'\)/, 'navigation shows the bar only on Wish');
  const screenArrival = styles.match(/@keyframes screen-arrive\s*\{([\s\S]*?)\n\}/)?.[1] || '';
  assert.ok(screenArrival, 'screen arrival animation remains defined');
  assert.doesNotMatch(screenArrival, /transform\s*:/, 'screen animation must not create a fixed-position containing block');
  assert.match(styles, /\.screen:not\(\.hidden\)\s*\{\s*animation:\s*screen-arrive/);
});

test('Wish pull panel has no stray text between its heading and result copy', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const headingEnd = source.indexOf('class="wish-pull-note">160 Gems</span></div>');
  const footnoteStart = source.indexOf('<p class="wish-pull-footnote">', headingEnd);
  assert.ok(headingEnd >= 0 && footnoteStart > headingEnd, 'Wish heading and footnote remain in the expected order');
  const gap = source.slice(headingEnd + 'class="wish-pull-note">160 Gems</span></div>'.length, footnoteStart);
  assert.equal(gap.trim(), '', 'no stray text or markup may appear between the Wish heading and footnote');
});


test('Wish collection cards share grid sizing and locked cards do not force a square aspect ratio', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /\.character-collection\{align-items:stretch\}/);
  assert.match(html, /\.character-collection \.character-card\{box-sizing:border-box;min-height:112px\}/);
  assert.match(html, /\.character-collection \.character-card\.is-locked\{min-height:112px;aspect-ratio:auto;display:grid;place-items:center/);
  assert.doesNotMatch(html, /\.character-collection \.character-card\.is-locked\{[^}]*aspect-ratio:1\s*\/\s*1/);
});


import { getWishCardGoalsSummary, claimWishCardGoalReward } from '../src/core/wishes.js';

test('Cards tab goals select three unique tasks and persist the daily set', () => {
  const state = structuredClone(DEFAULT_SAVE);
  const day = new Date(2026,11,25,12).getTime();
  const first = getWishCardGoalsSummary(state, day);
  assert.equal(first.goals.length, 3);
  assert.equal(new Set(first.goals.map(goal => goal.id)).size, 3);
  assert.ok(first.goals.some(goal => goal.metric === 'owned'), 'the five-card collection goal is always present');
  const second = getWishCardGoalsSummary(state, new Date(2026,11,25,18).getTime());
  assert.deepEqual(second.goals.map(goal => goal.id), first.goals.map(goal => goal.id));
});

test('Cards daily goals grant Gems once and reset on the next local day', () => {
  const state = structuredClone(DEFAULT_SAVE);
  const day = new Date(2026,11,25,12).getTime();
  const first = getWishCardGoalsSummary(state, day);
  const goal = first.goals[0];
  if (goal.metric === 'owned') {
    state.collection.characters = Object.fromEntries(CHARACTERS.slice(0,5).map(item=>[item.id,{copies:1,level:0,fragments:0}]));
  } else {
    state.collection.cardGoals.progress[goal.metric] = goal.target;
  }
  const ready = getWishCardGoalsSummary(state, day).goals.find(item => item.id === goal.id);
  assert.equal(ready.claimable, true);
  const claim = claimWishCardGoalReward(state, goal.id, day);
  assert.equal(claim.ok, true);
  assert.equal(claim.gems, goal.gems);
  assert.equal(claimWishCardGoalReward(state, goal.id, day).reason, 'already-claimed');
  const tomorrow = getWishCardGoalsSummary(state, new Date(2026,11,26,12).getTime());
  assert.equal(tomorrow.dayKey, '2026-12-26');
  assert.equal(tomorrow.claimedCount, 0);
  assert.ok(tomorrow.goals.length === 3);
  assert.ok(tomorrow.goals.every(item => !item.claimed));
  assert.ok(tomorrow.goals.filter(item => item.metric !== 'owned').every(item => item.progress === 0));
});

import { normalizePetState } from '../src/core/pets.js';
test('Wish x1 grants exactly one randomized reward: character or pet',()=>{
  const characterState=structuredClone(DEFAULT_SAVE);characterState.saveRank.rank=5;characterState.gems=WISH_COST;normalizePetState(characterState);
  const character=performCombinedWishes(characterState,1,{rng:()=>0.1,now:Date.UTC(2026,11,28)});
  assert.equal(character.ok,true);assert.equal(character.results.length,1);assert.equal(character.results[0].kind,'character');
  assert.equal(characterState.gems,0);assert.equal(characterState.collection.wish.totalWishes,1);assert.equal(characterState.pets.pity.standard.total,0);
  const petState=structuredClone(DEFAULT_SAVE);petState.saveRank.rank=5;petState.gems=WISH_COST;normalizePetState(petState);
  const pet=performCombinedWishes(petState,1,{rng:()=>0.9,now:Date.UTC(2026,11,28)});
  assert.equal(pet.ok,true);assert.equal(pet.results.length,1);assert.equal(pet.results[0].kind,'pet');
  assert.equal(petState.gems,0);assert.equal(petState.collection.wish.totalWishes,1);assert.equal(petState.pets.pity.standard.total,1);
});
test('Wish x10 grants ten total independently randomized character or pet rewards for one charge',()=>{
  const state=structuredClone(DEFAULT_SAVE);state.saveRank.rank=5;state.gems=WISH_TEN_COST;normalizePetState(state);
  const sequence=Array.from({length:10},(_,index)=>[index%2===0?0.1:0.9,0.999,0.999]).flat();let cursor=0;
  const result=performCombinedWishes(state,10,{rng:()=>sequence[cursor++]??0.999,now:Date.UTC(2026,11,28)});
  assert.equal(result.ok,true);assert.equal(state.gems,0);assert.equal(result.results.length,10);
  assert.equal(result.characterResults.length,5);assert.equal(result.petResults.length,5);
  assert.deepEqual(result.results.map(item=>item.kind),['character','pet','character','pet','character','pet','character','pet','character','pet']);
  assert.equal(state.collection.wish.totalWishes,10);assert.equal(state.pets.pity.standard.total,5);
  assert.equal(result.rankAward?.awarded,10);
});
test('randomized Wish rejects insufficient Gems without partially granting either reward',()=>{
  const state=structuredClone(DEFAULT_SAVE);state.saveRank.rank=5;state.gems=WISH_COST-1;normalizePetState(state);
  const before=Object.keys(state.collection.characters||{}).length;
  assert.equal(performCombinedWishes(state,1,{rng:()=>0.9,now:Date.UTC(2026,11,28)}).reason,'insufficient-gems');
  assert.equal(Object.keys(state.collection.characters||{}).length,before);assert.equal(state.pets.pity.standard.total,0);assert.equal(state.gems,WISH_COST-1);
});

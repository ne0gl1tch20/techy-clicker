import { awardSaveRankExp } from './progression.js';

export const WISH_COST = 160;
export const WISH_TEN_COST = WISH_COST * 10;
export const WISH_RATES = Object.freeze({ 5: 0.02, 4: 0.13, 3: 0.85 });
export const FIVE_STAR_PITY = 50;
export const FOUR_STAR_PITY = 10;
export const DUPLICATE_FRAGMENTS = Object.freeze({ 3: 5, 4: 15, 5: 40 });
export const CHARACTER_UPGRADE_COST = 50;

export const CHARACTERS = Object.freeze([
  { id:'bitling', name:'Bitling', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.03, portrait:'◈' },
  { id:'pixel', name:'Pixel', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.03, portrait:'▦' },
  { id:'nova', name:'Nova', rarity:4, role:'Tap', description:'A focused signal that strengthens every tap.', perk:'tap', bonus:0.08, portrait:'✦' },
  { id:'echo', name:'Echo', rarity:4, role:'Production', description:'A resonant core that improves passive production.', perk:'income', bonus:0.08, portrait:'◎' },
  { id:'orbit', name:'Orbit', rarity:4, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.04, portrait:'◉' },
  { id:'astra', name:'Astra', rarity:5, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.12, portrait:'✧' },
  { id:'sol', name:'Sol', rarity:5, role:'Production', description:'A radiant core that greatly improves passive production.', perk:'income', bonus:0.15, portrait:'☼' }
]);
export const STARTER_CHARACTER_IDS = Object.freeze(['nova','echo','orbit']);

export function normalizeCollection(value = {}) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const raw = source.characters && typeof source.characters === 'object' && !Array.isArray(source.characters) ? source.characters : {};
  const characters = {};
  for (const item of CHARACTERS) {
    const entry = raw[item.id];
    if (!entry || typeof entry !== 'object') continue;
    characters[item.id] = {
      copies: Math.max(1, Math.floor(Number(entry.copies) || 1)),
      level: Math.max(0, Math.min(10, Math.floor(Number(entry.level) || 0))),
      fragments: Math.max(0, Math.floor(Number(entry.fragments) || 0))
    };
  }
  return {
    characters,
    activeCharacterId: CHARACTERS.some(item => item.id === source.activeCharacterId && characters[item.id]) ? source.activeCharacterId : null,
    starterPackClaimed: source.starterPackClaimed === true,
    lastResults: Array.isArray(source.lastResults) ? source.lastResults.filter(item => item && CHARACTERS.some(character => character.id === item.characterId)).slice(-10).map(item => ({ characterId:item.characterId, rarity:Math.max(3,Math.min(5,Math.floor(Number(item.rarity)||3))), duplicate:item.duplicate===true, fragments:Math.max(0,Math.floor(Number(item.fragments)||0)) })) : [],
    wish: {
      pity5: Math.max(0, Math.min(FIVE_STAR_PITY - 1, Math.floor(Number(source.wish?.pity5) || 0))),
      pity4: Math.max(0, Math.min(FOUR_STAR_PITY - 1, Math.floor(Number(source.wish?.pity4) || 0))),
      totalWishes: Math.max(0, Math.floor(Number(source.wish?.totalWishes) || 0))
    }
  };
}

export function getWishRates(state) {
  const collection = normalizeCollection(state.collection);
  return { ...WISH_RATES, fiveStarPityRemaining: Math.max(0, FIVE_STAR_PITY - collection.wish.pity5), fourStarPityRemaining: Math.max(0, FOUR_STAR_PITY - collection.wish.pity4) };
}

function pick(pool, rng) {
  const index = Math.min(pool.length - 1, Math.floor(Math.max(0, Math.min(0.999999999, rng())) * pool.length));
  return pool[index];
}

export function performWishes(state, count = 1, options = {}) {
  const amount = Number(count);
  if (amount !== 1 && amount !== 10) return { ok:false, reason:'invalid-count', results:[] };
  const cost = amount === 10 ? WISH_TEN_COST : WISH_COST;
  if (Math.max(0, Math.floor(Number(state.gems) || 0)) < cost) return { ok:false, reason:'insufficient-gems', cost, results:[] };
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const collection = normalizeCollection(state.collection);
  const results = [];
  const byRarity = rarity => CHARACTERS.filter(item => item.rarity === rarity);
  for (let i=0;i<amount;i++) {
    collection.wish.pity5++;
    collection.wish.pity4++;
    let rarity;
    const roll = Math.max(0, Math.min(0.999999999, Number(rng()) || 0));
    if (collection.wish.pity5 >= FIVE_STAR_PITY || roll < WISH_RATES[5]) rarity = 5;
    else if (collection.wish.pity4 >= FOUR_STAR_PITY || roll < WISH_RATES[5] + WISH_RATES[4]) rarity = 4;
    else rarity = 3;
    const character = pick(byRarity(rarity), rng);
    if (rarity === 5) collection.wish.pity5 = 0;
    if (rarity >= 4) collection.wish.pity4 = 0;
    const previous = collection.characters[character.id];
    let duplicate = false, fragments = 0;
    if (previous) {
      duplicate = true;
      fragments = DUPLICATE_FRAGMENTS[rarity];
      previous.fragments += fragments;
    } else {
      collection.characters[character.id] = { copies:1, level:0, fragments:0 };
    }
    collection.wish.totalWishes++;
    results.push({ character, duplicate, fragments });
  }
  collection.lastResults = results.map(item => ({ characterId:item.character.id, rarity:item.character.rarity, duplicate:item.duplicate, fragments:item.fragments }));
  state.gems = Math.max(0, Math.floor(Number(state.gems) || 0)) - cost;
  state.collection = collection;
  const rankAward = awardSaveRankExp(state, 'wish', { amount });
  return { ok:true, cost, results, remainingGems:state.gems, pity: { ...collection.wish }, rankAward };
}

export function claimStarterCharacter(state, characterId) {
  const id = String(characterId || '');
  if (!STARTER_CHARACTER_IDS.includes(id)) return { ok:false, reason:'invalid-character' };
  const collection = normalizeCollection(state.collection);
  if (collection.starterPackClaimed) return { ok:false, reason:'already-claimed' };
  collection.starterPackClaimed = true;
  collection.characters[id] ||= { copies:1, level:0, fragments:0 };
  if (!collection.activeCharacterId) collection.activeCharacterId = id;
  state.collection = collection;
  return { ok:true, character:CHARACTERS.find(item => item.id === id) };
}

export function setActiveCharacter(state, characterId) {
  const collection = normalizeCollection(state.collection);
  if (characterId !== null && (!collection.characters[characterId] || !CHARACTERS.some(item => item.id === characterId))) return false;
  collection.activeCharacterId = characterId;
  state.collection = collection;
  return true;
}

export function upgradeCharacter(state, characterId) {
  const collection = normalizeCollection(state.collection);
  const entry = collection.characters[characterId];
  if (!entry) return { ok:false, reason:'not-owned' };
  if (entry.level >= 10) return { ok:false, reason:'max-level' };
  if (entry.fragments < CHARACTER_UPGRADE_COST) return { ok:false, reason:'insufficient-fragments' };
  entry.fragments -= CHARACTER_UPGRADE_COST;
  entry.level++;
  state.collection = collection;
  return { ok:true, level:entry.level, fragments:entry.fragments };
}

export function getActiveCharacterBonus(state) {
  const collection = normalizeCollection(state.collection);
  const character = CHARACTERS.find(item => item.id === collection.activeCharacterId);
  if (!character) return { tap:0, income:0, discount:0, auto:0 };
  const level = collection.characters[character.id]?.level || 0;
  const bonus = character.bonus * (1 + level * 0.1);
  return { tap:character.perk==='tap'?bonus:0, income:character.perk==='income'?bonus:0, discount:character.perk==='discount'?bonus:0, auto:character.perk==='auto'?bonus:0 };
}

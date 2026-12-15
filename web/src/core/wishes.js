import { compareCurrency, subtractCurrencyValue } from './bigint-currency.js';
import { awardSaveRankExp } from './progression.js';
import { CHARACTER_DATABASE } from '../data/game-data.js';

export const WISH_COST = 160;
export const WISH_TEN_COST = WISH_COST * 10;
export const WISH_RATES = Object.freeze({ 5: 0.01, 4: 0.09, 3: 0.90 });
export const FIVE_STAR_PITY = 50;
export const FOUR_STAR_PITY = 10;
export const DUPLICATE_FRAGMENTS = Object.freeze({ 3: 5, 4: 15, 5: 40 });
export const CHARACTER_UPGRADE_COST = 50;

export const CHARACTERS = CHARACTER_DATABASE;
export const STARTER_CHARACTER_IDS = Object.freeze(['nova','echo','orbit']);

export function normalizeCollection(value = {}, worldId = 'home') {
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
  const activeCharacterIds = { ...(source.activeCharacterIds && typeof source.activeCharacterIds === 'object' ? source.activeCharacterIds : {}) };
  if (source.activeCharacterId && !activeCharacterIds.home) activeCharacterIds.home = source.activeCharacterId;
  for (const [id, characterId] of Object.entries(activeCharacterIds)) {
    if (!CHARACTERS.some(item => item.id === characterId && item.world === id && characters[item.id])) delete activeCharacterIds[id];
  }
  const activeCharacterId = activeCharacterIds[worldId] || null;
  const rawByWorld = source.wish?.byWorld && typeof source.wish.byWorld === 'object' ? source.wish.byWorld : {};
  const normalizePity = value => ({
    pity5: Math.max(0, Math.min(FIVE_STAR_PITY - 1, Math.floor(Number(value?.pity5) || 0))),
    pity4: Math.max(0, Math.min(FOUR_STAR_PITY - 1, Math.floor(Number(value?.pity4) || 0)))
  });
  const byWorld = Object.fromEntries(['home','candy','cosmic'].map(id => [id, normalizePity(rawByWorld[id] || (id === 'home' ? source.wish : {}))]));
  return {
    characters,
    activeCharacterId,
    activeCharacterIds,
    starterPackClaimed: source.starterPackClaimed === true,
    lastResults: Array.isArray(source.lastResults) ? source.lastResults.filter(item => item && CHARACTERS.some(character => character.id === item.characterId)).slice(-10).map(item => ({ characterId:item.characterId, worldId:CHARACTERS.find(character => character.id === item.characterId)?.world || 'home', rarity:Math.max(3,Math.min(5,Math.floor(Number(item.rarity)||3))), duplicate:item.duplicate===true, fragments:Math.max(0,Math.floor(Number(item.fragments)||0)) })) : [],
    wish: { ...byWorld[worldId], byWorld, totalWishes: Math.max(0, Math.floor(Number(source.wish?.totalWishes) || 0)) }
  };
}

export function getWishRates(state) {
  const worldId = state.worldState?.activeWorldId || 'home';
  const collection = normalizeCollection(state.collection, worldId);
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
  if (compareCurrency(state.gems, cost) < 0) return { ok:false, reason:'insufficient-gems', cost, results:[] };
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const worldId = state.worldState?.activeWorldId || 'home';
  const collection = normalizeCollection(state.collection, worldId);
  const results = [];
  const byRarity = rarity => CHARACTERS.filter(item => item.world === worldId && item.rarity === rarity && !STARTER_CHARACTER_IDS.includes(item.id));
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
    results.push({ character, duplicate, fragments, worldId });
  }
  collection.lastResults = results.map(item => ({ characterId:item.character.id, worldId, rarity:item.character.rarity, duplicate:item.duplicate, fragments:item.fragments }));
  collection.wish.byWorld[worldId] = { pity5: collection.wish.pity5, pity4: collection.wish.pity4 };
  state.gems = subtractCurrencyValue(state.gems, cost);
  state.collection = collection;
  const rankAward = awardSaveRankExp(state, 'wish', { amount });
  return { ok:true, cost, results, remainingGems:state.gems, pity: { ...collection.wish }, rankAward };
}

export function claimStarterCharacter(state, characterId) {
  const id = String(characterId || STARTER_CHARACTER_IDS[0]);
  if (!STARTER_CHARACTER_IDS.includes(id)) return { ok:false, reason:'invalid-character' };
  const worldId = state.worldState?.activeWorldId || 'home';
  if (worldId !== 'home') return { ok:false, reason:'wrong-world' };
  const collection = normalizeCollection(state.collection, worldId);
  if (collection.starterPackClaimed) return { ok:false, reason:'already-claimed' };
  collection.starterPackClaimed = true;
  for (const starterId of STARTER_CHARACTER_IDS) collection.characters[starterId] ||= { copies:1, level:0, fragments:0 };
  collection.activeCharacterId = id;
  collection.activeCharacterIds.home = id;
  state.collection = collection;
  return { ok:true, character:CHARACTERS.find(item => item.id === id), characters:STARTER_CHARACTER_IDS.map(starterId => CHARACTERS.find(item => item.id === starterId)) };
}

export function setActiveCharacter(state, characterId) {
  const worldId = state.worldState?.activeWorldId || 'home';
  const collection = normalizeCollection(state.collection, worldId);
  if (characterId !== null && (!collection.characters[characterId] || !CHARACTERS.some(item => item.id === characterId && item.world === worldId))) return false;
  collection.activeCharacterId = characterId;
  if (characterId === null) delete collection.activeCharacterIds[worldId];
  else collection.activeCharacterIds[worldId] = characterId;
  state.collection = collection;
  return true;
}

export function upgradeCharacter(state, characterId) {
  const worldId = state.worldState?.activeWorldId || 'home';
  const character = CHARACTERS.find(item => item.id === characterId);
  if (!character || character.world !== worldId) return { ok:false, reason:'wrong-world' };
  const collection = normalizeCollection(state.collection, worldId);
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
  const worldId = state.worldState?.activeWorldId || 'home';
  const collection = normalizeCollection(state.collection, worldId);
  const character = CHARACTERS.find(item => item.id === collection.activeCharacterId && item.world === worldId);
  if (!character) return { tap:0, income:0, discount:0, auto:0 };
  const level = collection.characters[character.id]?.level || 0;
  const bonus = character.bonus * (1 + level * 0.1);
  return { tap:character.perk==='tap'?bonus:0, income:character.perk==='income'?bonus:0, discount:character.perk==='discount'?bonus:0, auto:character.perk==='auto'?bonus:0 };
}

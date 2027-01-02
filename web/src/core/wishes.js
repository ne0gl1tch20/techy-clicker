import { compareCurrency, subtractCurrencyValue } from './bigint-currency.js';
import { awardSaveRankExp } from './progression.js';
import { grantGems } from './currency.js';
import { CHARACTER_DATABASE } from '../data/game-data.js';
import { performPetWishes, normalizePetState, PETS } from './pets.js';
import { WORLDS } from './worlds.js';

export const WISH_COST = 160;
export const WISH_TEN_COST = WISH_COST * 10;
export const WISH_RATES = Object.freeze({ 5: 0.01, 4: 0.09, 3: 0.90 });
export const FIVE_STAR_PITY = 50;
export const FOUR_STAR_PITY = 10;
export const DUPLICATE_FRAGMENTS = Object.freeze({ 3: 5, 4: 15, 5: 40 });
export const CHARACTER_UPGRADE_COST = 50;

export const DAILY_CARD_GOAL_POOL = Object.freeze([
  { id:'own-five', title:'Characters collected', description:'Collect five unique characters.', metric:'owned', target:5, gems:15 },
  { id:'make-wishes', title:'Total Wishes', description:'Make three Wishes today.', metric:'wishes', target:3, gems:10 },
  { id:'new-card', title:'New character', description:'Add a new character to your collection.', metric:'newCards', target:1, gems:15 },
  { id:'fragments', title:'FRAGMENTS', description:'Collect 30 character fragments.', metric:'fragments', target:30, gems:10 },
  { id:'upgrade', title:'UPGRADE', description:'Upgrade one character today.', metric:'upgrades', target:1, gems:15 }
]);
const cardGoalDayKey = now => { const date = new Date(Math.max(0, Number(now) || Date.now())); return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-'); };
const hashCardGoal = value => { let hash=2166136261; for (const character of String(value)) hash=Math.imul(hash ^ character.charCodeAt(0),16777619); return hash>>>0; };
const dailyCardGoalIds = day => ['own-five',...DAILY_CARD_GOAL_POOL.filter(goal=>goal.id!=='own-five').map(goal=>({id:goal.id,order:hashCardGoal(day+':'+goal.id)})).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)).slice(0,2).map(item=>item.id)];
function normalizeCardGoals(value, now=Date.now()) {
  const today=cardGoalDayKey(now),source=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  if(source.dayKey!==today)return{dayKey:today,goalIds:dailyCardGoalIds(today),progress:{wishes:0,newCards:0,fragments:0,upgrades:0},claimed:[]};
  const valid=new Set(DAILY_CARD_GOAL_POOL.map(goal=>goal.id));
  const ids=Array.isArray(source.goalIds)?[...new Set(source.goalIds.filter(id=>valid.has(id)))].slice(0,3):[];
  const number=n=>Math.min(1e9,Math.max(0,Math.floor(Number(n)||0)));
  return{dayKey:today,goalIds:ids.length===3?ids:dailyCardGoalIds(today),progress:{wishes:number(source.progress?.wishes),newCards:number(source.progress?.newCards),fragments:number(source.progress?.fragments),upgrades:number(source.progress?.upgrades)},claimed:Array.isArray(source.claimed)?[...new Set(source.claimed.filter(id=>ids.includes(id)))].slice(0,3):[]};
}
function recordCardGoalProgress(collection,metric,amount,now=Date.now()) {
  const goals=collection.cardGoals=normalizeCardGoals(collection.cardGoals,now);
  if(!['wishes','newCards','fragments','upgrades'].includes(metric))return;
  goals.progress[metric]=Math.min(1e9,goals.progress[metric]+Math.min(1e6,Math.max(0,Math.floor(Number(amount)||0))));
}

export const CHARACTERS = CHARACTER_DATABASE;
export const STARTER_CHARACTER_IDS = Object.freeze(['nova','echo','orbit']);

export function normalizeCollection(value = {}, worldId = 'home', now = Date.now()) {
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
  const byWorld = Object.fromEntries(WORLDS.map(world => [world.id, normalizePity(rawByWorld[world.id] || (world.id === 'home' ? source.wish : {}))]));
  return {
    characters,
    activeCharacterId,
    activeCharacterIds,
    starterPackClaimed: source.starterPackClaimed === true,
    cardGoals: normalizeCardGoals(source.cardGoals, now),
    lastResults: Array.isArray(source.lastResults) ? source.lastResults.filter(item => item && CHARACTERS.some(character => character.id === item.characterId)).slice(-10).map(item => ({ characterId:item.characterId, worldId:CHARACTERS.find(character => character.id === item.characterId)?.world || 'home', rarity:Math.max(3,Math.min(5,Math.floor(Number(item.rarity)||3))), duplicate:item.duplicate===true, fragments:Math.max(0,Math.floor(Number(item.fragments)||0)) })) : [],
    wishHistory: Array.isArray(source.wishHistory) ? source.wishHistory.filter(item => item && typeof item.name === 'string' && ['character','pet'].includes(item.kind)).slice(-500).map(item => ({ id:String(item.id || ''), kind:item.kind, name:item.name.slice(0,100), rarity:Math.max(3,Math.min(5,Math.floor(Number(item.rarity)||3))), worldId:WORLDS.some(world=>world.id===item.worldId)?item.worldId:'home', duplicate:item.duplicate===true, fragments:Math.max(0,Math.floor(Number(item.fragments)||0)), obtainedAt:Number.isFinite(Number(item.obtainedAt))?Number(item.obtainedAt):0, bannerType:item.bannerType==='limited'?'limited':'standard' })) : [],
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
  if (!options.skipCost && compareCurrency(state.gems, cost) < 0) return { ok:false, reason:'insufficient-gems', cost, results:[] };
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const worldId = state.worldState?.activeWorldId || 'home';
  const collection = normalizeCollection(state.collection, worldId);
  const results = [];
  const worldPool = CHARACTERS.filter(item => item.world === worldId && !STARTER_CHARACTER_IDS.includes(item.id));
  if (!worldPool.length) return { ok:false, reason:'empty-pool', results:[] };
  const byRarity = rarity => worldPool.filter(item => item.rarity === rarity);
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
  recordCardGoalProgress(collection,'wishes',amount);
  recordCardGoalProgress(collection,'newCards',results.filter(item=>!item.duplicate).length);
  recordCardGoalProgress(collection,'fragments',results.reduce((sum,item)=>sum+item.fragments,0));
  collection.lastResults = results.map(item => ({ characterId:item.character.id, worldId, rarity:item.character.rarity, duplicate:item.duplicate, fragments:item.fragments }));
  collection.wish.byWorld[worldId] = { pity5: collection.wish.pity5, pity4: collection.wish.pity4 };
  if (!options.skipCost) state.gems = subtractCurrencyValue(state.gems, cost);
  state.collection = collection;
  const rankAward = options.skipRankAward ? null : awardSaveRankExp(state, 'wish', { amount });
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
  let newStarters=0;
  for (const starterId of STARTER_CHARACTER_IDS) { if(!collection.characters[starterId])newStarters++; collection.characters[starterId] ||= { copies:1, level:0, fragments:0 }; }
  recordCardGoalProgress(collection,'newCards',newStarters);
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
  recordCardGoalProgress(collection,'upgrades',1);
  state.collection = collection;
  return { ok:true, level:entry.level, fragments:entry.fragments };
}

export function getWishCardGoalsSummary(state,now=Date.now()) {
  const before=JSON.stringify(state.collection?.cardGoals??null),worldId=state.worldState?.activeWorldId||'home';
  const collection=normalizeCollection(state.collection,worldId,now);state.collection=collection;
  const owned=Object.keys(collection.characters).length;
  const goals=collection.cardGoals.goalIds.map(id=>{
    const definition=DAILY_CARD_GOAL_POOL.find(item=>item.id===id);
    const progress=definition.metric==='owned'?owned:collection.cardGoals.progress[definition.metric];
    const current=Math.min(definition.target,progress),claimed=collection.cardGoals.claimed.includes(id),complete=current>=definition.target;
    return{...definition,progress:current,claimed,complete,claimable:complete&&!claimed,percent:Math.round(current/definition.target*100)};
  });
  return{dayKey:collection.cardGoals.dayKey,goals,claimedCount:goals.filter(x=>x.claimed).length,readyCount:goals.filter(x=>x.claimable).length,changed:before!==JSON.stringify(collection.cardGoals)};
}
export function claimWishCardGoalReward(state,goalId,now=Date.now()) {
  const summary=getWishCardGoalsSummary(state,now),goal=summary.goals.find(item=>item.id===goalId);
  if(!goal)return{ok:false,reason:'unknown-goal'};
  if(goal.claimed)return{ok:false,reason:'already-claimed'};
  if(!goal.complete)return{ok:false,reason:'not-complete'};
  const reward=grantGems(state,goal.gems);if(!reward.ok)return{ok:false,reason:'gem-grant-failed'};
  state.collection.cardGoals.claimed.push(goal.id);
  return{ok:true,gems:reward.amount,goal};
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

 
// Each paid pull grants exactly one reward. The reward type is randomized per
// pull, while character and pet rarity guarantees remain on independent counters.
export function performCombinedWishes(state, count = 1, options = {}) {
  const amount=Number(count);
  if(amount!==1&&amount!==10)return{ok:false,reason:'invalid-count',results:[]};
  const cost=amount===10?WISH_TEN_COST:WISH_COST;
  if(compareCurrency(state.gems,cost)<0)return{ok:false,reason:'insufficient-gems',cost,results:[]};
  const rng=typeof options.rng==='function'?options.rng:Math.random;
  const now=Number(options.now)||Date.now();
  normalizePetState(state,now);
  const worldId=state.worldState?.activeWorldId||'home';
  const combinedResults=[],characterResults=[],petResults=[];
  for(let index=0;index<amount;index++){
    if(rng()<0.5){
      const result=performWishes(state,1,{...options,rng,skipCost:true,skipRankAward:true});
      if(!result.ok)return{ok:false,reason:result.reason,cost,results:[]};
      const entry={kind:'character',...result.results[0]};
      characterResults.push(entry);
      combinedResults.push(entry);
    }else{
      const result=performPetWishes(state,1,'standard',{...options,rng,skipCost:true,skipRankAward:true,skipHistory:true});
      if(!result.ok)return{ok:false,reason:result.reason,cost,results:[]};
      const petEntry=result.results[0],pet=PETS.find(item=>item.id===petEntry.petId);
      const entry={kind:'pet',pet,petId:petEntry.petId,duplicate:petEntry.duplicate,rarity:petEntry.rarity};
      petResults.push(entry);
      combinedResults.push(entry);
    }
  }
  state.gems=subtractCurrencyValue(state.gems,cost);
  const collection=normalizeCollection(state.collection,worldId,now);
  if(petResults.length){recordCardGoalProgress(collection,'wishes',petResults.length,now);collection.wish.totalWishes+=petResults.length;}
  if(characterResults.length){
    collection.lastResults=characterResults.slice(-10).map(entry=>({characterId:entry.character.id,worldId:entry.worldId,rarity:entry.character.rarity,duplicate:entry.duplicate,fragments:entry.fragments}));
  }
  collection.wish.byWorld[worldId]={pity5:collection.wish.pity5,pity4:collection.wish.pity4};
  state.collection=collection;
  const pets=normalizePetState(state,now);
  if(petResults.length)pets.lastResults=petResults.slice(-10).map(entry=>({petId:entry.petId,rarity:entry.rarity,duplicate:entry.duplicate}));
  const history=collection.wishHistory;
  const historyEntries=combinedResults.map((entry,index)=>({id:`${now}-${collection.wish.totalWishes-amount+index+1}`,kind:entry.kind,name:entry.kind==='character'?entry.character.name:(entry.pet?.name||entry.petId),rarity:entry.kind==='character'?entry.character.rarity:entry.rarity,worldId,duplicate:entry.duplicate===true,fragments:Math.max(0,Number(entry.fragments)||0),obtainedAt:now,bannerType:'standard'}));
  collection.wishHistory=[...history,...historyEntries].slice(-500);
  state.collection=collection;
  const rankAward=awardSaveRankExp(state,'wish',{amount,now});
  return{
    ok:true,cost,results:combinedResults,combinedResults,characterResults,petResults,
    remainingGems:state.gems,pity:{...collection.wish},petPity:{...pets.pity.standard},rankAward
  };
}

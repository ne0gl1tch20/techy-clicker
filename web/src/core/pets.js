import { compareCurrency, subtractCurrencyValue } from './bigint-currency.js';
import { awardSaveRankExp } from './progression.js';
import { MIN_EXPANSION_SLOTS, MAX_EXPANSION_SLOTS, getSlotExpansionCost, getSlotCapacityForRank } from './slot-expansion.js';
import { WORLDS } from './worlds.js';

export const PET_WISH_COST = 160;
export const PET_WISH_TEN_COST = PET_WISH_COST * 10;
export const STARTER_PET_IDS = Object.freeze(['byte-bunny','pixel-fox','circuit-cat','cloud-cub','spark-slime']);
export const PETS = Object.freeze([
  {id:'byte-bunny',name:'Byte Bunny',emoji:'🐰',world:'home',rarity:3,bonus:'tap',value:0.025,starter:true},
  {id:'pixel-fox',name:'Pixel Fox',emoji:'🦊',world:'home',rarity:3,bonus:'income',value:0.025,starter:true},
  {id:'circuit-cat',name:'Circuit Cat',emoji:'🐱',world:'home',rarity:4,bonus:'tap',value:0.04,starter:true},
  {id:'cloud-cub',name:'Cloud Cub',emoji:'🐻‍❄️',world:'home',rarity:3,bonus:'income',value:0.03,starter:true},
  {id:'spark-slime',name:'Spark Slime',emoji:'🟢',world:'home',rarity:4,bonus:'tap',value:0.035,starter:true},
  {id:'gear-gecko',name:'Gear Gecko',emoji:'🦎',world:'home',rarity:3,bonus:'income',value:0.035},
  {id:'prism-owl',name:'Prism Owl',emoji:'🦉',world:'home',rarity:4,bonus:'tap',value:0.05},
  {id:'volt-pup',name:'Volt Pup',emoji:'🐶',world:'home',rarity:5,bonus:'income',value:0.07},
  {id:'taffy-tiger',name:'Taffy Tiger',emoji:'🐯',world:'candy',rarity:3,bonus:'tap',value:0.035},
  {id:'cocoa-koala',name:'Cocoa Koala',emoji:'🐨',world:'candy',rarity:4,bonus:'income',value:0.05},
  {id:'jellybean-jellyfish',name:'Jellybean Jellyfish',emoji:'🪼',world:'candy',rarity:5,bonus:'tap',value:0.07},
  {id:'nebula-moth',name:'Nebula Moth',emoji:'🦋',world:'cosmic',rarity:3,bonus:'income',value:0.035},
  {id:'comet-corgi',name:'Comet Corgi',emoji:'🐕',world:'cosmic',rarity:4,bonus:'tap',value:0.05},
  {id:'orbit-otter',name:'Orbit Otter',emoji:'🦦',world:'cosmic',rarity:5,bonus:'income',value:0.07},
  {id:'aurora-fawn',name:'Aurora Fawn',emoji:'🦌',world:'any',rarity:5,bonus:'tap',value:0.08,limited:true},
  {id:'frostbyte-fox',name:'Frostbyte Fox',emoji:'🦊',world:'any',rarity:4,bonus:'income',value:0.06,limited:true},
  {id:'snowglobe-sprite',name:'Snowglobe Sprite',emoji:'🧚',world:'any',rarity:4,bonus:'tap',value:0.06,limited:true}
]);
export const PET_WISH_BANNERS = Object.freeze([{
  id:'winter-companions',
  name:'Winter Festival',
  startsAt:Date.UTC(2026,11,27,0,0,0),
  endsAt:Date.UTC(2027,0,11,0,0,0),
  petIds:['aurora-fawn','frostbyte-fox','snowglobe-sprite']
}]);
export const MIN_PET_SLOTS = MIN_EXPANSION_SLOTS;
export const MAX_PET_SLOTS = MAX_EXPANSION_SLOTS;
export function getPetSlotCapacityForRank(rank) { return getSlotCapacityForRank(rank); }
const WORLD_IDS=WORLDS.map(world=>world.id);
const safeInt=(value,min=0,max=1e9)=>Math.min(max,Math.max(min,Math.floor(Number(value)||0)));
function activeWorld(state){return WORLD_IDS.includes(state?.worldState?.activeWorldId)?state.worldState.activeWorldId:'home';}
export function normalizePetState(state, now=Date.now()) {
  if(!state||typeof state!=='object')return null;
  const source=state.pets&&typeof state.pets==='object'&&!Array.isArray(state.pets)?state.pets:{};
  const validIds=new Set(PETS.map(pet=>pet.id));
  const owned=Array.isArray(source.owned)?[...new Set(source.owned.filter(id=>validIds.has(id)))]:[];
  const equippedByWorld={};
  const slotsByWorld={};
  for(const world of WORLD_IDS){
    const raw=Array.isArray(source.equippedByWorld?.[world])?source.equippedByWorld[world]:[];
    equippedByWorld[world]=[...new Set(raw.filter(id=>owned.includes(id)&&validIds.has(id)&&['any',world].includes(PETS.find(pet=>pet.id===id)?.world)))].slice(0,MAX_PET_SLOTS);
    slotsByWorld[world]=safeInt(source.slotsByWorld?.[world]??MIN_PET_SLOTS,MIN_PET_SLOTS,MAX_PET_SLOTS);
  }
  const levels={},experience={};
  for(const id of owned){
    levels[id]=safeInt(source.levels?.[id],0,20);
    experience[id]=safeInt(source.experience?.[id],0,1e7);
  }
  const pity=mode=>({pity5:safeInt(source.pity?.[mode]?.pity5,0,49),pity4:safeInt(source.pity?.[mode]?.pity4,0,9),total:safeInt(source.pity?.[mode]?.total)});
  const rank=safeInt(state.saveRank?.rank,1,120);
  if(rank>=5){
    for(const id of STARTER_PET_IDS)if(!owned.includes(id))owned.push(id);
  }
  state.pets={owned,equippedByWorld,slotsByWorld,levels,experience,pity:{standard:pity('standard'),limited:pity('limited')},lastResults:Array.isArray(source.lastResults)?source.lastResults.filter(item=>validIds.has(item?.petId)).slice(-10):[]};
  for(const world of WORLD_IDS)state.pets.equippedByWorld[world]=state.pets.equippedByWorld[world].slice(0,state.pets.slotsByWorld[world]);
  const banner=getActivePetWishBanner(now);
  state.pets.activeBannerId=banner?.id||null;
  return state.pets;
}
export function getActivePetWishBanner(now=Date.now()) {
  return PET_WISH_BANNERS.find(banner=>now>=banner.startsAt&&now<banner.endsAt)||null;
}
export function getPetSlotCost(state) {
  const pets=normalizePetState(state),world=activeWorld(state),slots=pets.slotsByWorld[world],capacity=getPetSlotCapacityForRank(state.saveRank?.rank);
  return slots>=capacity?Infinity:getSlotExpansionCost(slots);
}
export function expandPetSlots(state) {
  const pets=normalizePetState(state),world=activeWorld(state),capacity=getPetSlotCapacityForRank(state.saveRank?.rank),slots=pets.slotsByWorld[world];
  if(slots>=capacity)return{ok:false,reason:'capacity'};
  const cost=getSlotExpansionCost(slots);
  if(compareCurrency(state.gems,cost)<0)return{ok:false,reason:'insufficient-gems',cost};
  state.gems=subtractCurrencyValue(state.gems,cost);
  pets.slotsByWorld[world]=slots+1;
  return{ok:true,cost,slots:pets.slotsByWorld[world],capacity};
}
export function equipPet(state,petId) {
  const pets=normalizePetState(state),world=activeWorld(state),pet=PETS.find(item=>item.id===petId);
  if(!pet||!pets.owned.includes(petId))return{ok:false,reason:'not-owned'};
  if(!['any',world].includes(pet.world))return{ok:false,reason:'wrong-world'};
  const equipped=pets.equippedByWorld[world];
  if(equipped.includes(petId))return{ok:false,reason:'already-equipped'};
  if(equipped.length>=pets.slotsByWorld[world])return{ok:false,reason:'full'};
  equipped.push(petId);
  return{ok:true,pet};
}
export function unequipPet(state,petId) {
  const pets=normalizePetState(state),world=activeWorld(state),equipped=pets.equippedByWorld[world];
  if(!equipped.includes(petId))return{ok:false,reason:'not-equipped'};
  pets.equippedByWorld[world]=equipped.filter(id=>id!==petId);
  return{ok:true};
}
export function feedPet(state,petId) {
  const pets=normalizePetState(state),pet=PETS.find(item=>item.id===petId);
  if(!pet||!pets.owned.includes(petId))return{ok:false,reason:'not-owned'};
  const level=pets.levels[petId]||0;
  if(level>=20)return{ok:false,reason:'max-level'};
  const cost=Math.floor(500*(level+1)*(level+1));
  if(compareCurrency(state.gems,cost)<0)return{ok:false,reason:'insufficient-gems',cost};
  state.gems=subtractCurrencyValue(state.gems,cost);
  pets.experience[petId]=(pets.experience[petId]||0)+100;
  while(pets.experience[petId]>=100&&pets.levels[petId]<20){pets.experience[petId]-=100;pets.levels[petId]++;}
  return{ok:true,level:pets.levels[petId],cost};
}
function pick(pool,rng) {
  const index=Math.min(pool.length-1,Math.floor(Math.max(0,Math.min(0.999999999,rng()))*pool.length));
  return pool[index];
}
export function performPetWishes(state,count=1,mode='standard',options={}) {
  if(count!==1&&count!==10)return{ok:false,reason:'invalid-count',results:[]};
  if(!['standard','limited'].includes(mode))return{ok:false,reason:'invalid-mode',results:[]};
  const now=Number(options.now)||Date.now(),banner=getActivePetWishBanner(now);
  if(mode==='limited'&&!banner)return{ok:false,reason:'banner-ended',results:[]};
  const world=activeWorld(state),pets=normalizePetState(state);
  const pool=mode==='limited'?banner.petIds.map(id=>PETS.find(pet=>pet.id===id)).filter(Boolean):PETS.filter(pet=>pet.world===world&&!pet.starter&&!pet.limited);
  if(!pool.length)return{ok:false,reason:'empty-pool',results:[]};
  const cost=count===10?PET_WISH_TEN_COST:PET_WISH_COST;
  if(!options.skipCost&&compareCurrency(state.gems,cost)<0)return{ok:false,reason:'insufficient-gems',cost,results:[]};
  const pity=pets.pity[mode],rng=typeof options.rng==='function'?options.rng:Math.random,results=[];
  for(let index=0;index<count;index++){
    pity.pity5++;pity.pity4++;
    const roll=Math.max(0,Math.min(.999999999,Number(rng())||0));
    const rarity=pity.pity5>=50||roll<.01?5:pity.pity4>=10||roll<.10?4:3;
    const candidates=pool.filter(pet=>pet.rarity===rarity),pet=pick(candidates.length?candidates:pool,rng);
    if(rarity===5)pity.pity5=0;
    if(rarity>=4)pity.pity4=0;
    const duplicate=pets.owned.includes(pet.id);
    if(!duplicate)pets.owned.push(pet.id);
    else pets.experience[pet.id]=Math.min(1e7,(pets.experience[pet.id]||0)+25);
    pets.levels[pet.id]=pets.levels[pet.id]||0;
    pets.experience[pet.id]=pets.experience[pet.id]||0;
    pity.total++;
    results.push({petId:pet.id,rarity:pet.rarity,duplicate});
  }
  if(!options.skipCost)state.gems=subtractCurrencyValue(state.gems,cost);
  pets.lastResults=results;
  if(!options.skipHistory){
    const collection=state.collection&&typeof state.collection==='object'&&!Array.isArray(state.collection)?state.collection:(state.collection={});
    const history=Array.isArray(collection.wishHistory)?collection.wishHistory:[];
    collection.wishHistory=[...history,...results.map((entry,index)=>({id:`${now}-${pity.total-count+index+1}`,kind:'pet',name:PETS.find(pet=>pet.id===entry.petId)?.name||entry.petId,rarity:entry.rarity,worldId:world,duplicate:entry.duplicate===true,fragments:0,obtainedAt:now,bannerType:mode}))].slice(-500);
  }
  const rankAward=options.skipRankAward?null:awardSaveRankExp(state,'wish',{amount:count});
  return{ok:true,cost,mode,results,remainingGems:state.gems,pity:{...pity},rankAward};
}
export function getPetBonuses(state) {
  const pets=normalizePetState(state),world=activeWorld(state);
  let tap=0,income=0;
  for(const id of pets.equippedByWorld[world]){
    const pet=PETS.find(item=>item.id===id);if(!pet)continue;
    const scale=1+(pets.levels[id]||0)*.08;
    if(pet.bonus==='tap')tap+=pet.value*scale;
    if(pet.bonus==='income')income+=pet.value*scale;
  }
  return{tapMultiplier:1+tap,incomeMultiplier:1+income,equipped:pets.equippedByWorld[world].length,slots:pets.slotsByWorld[world],tapBonus:tap,incomeBonus:income};
}
export function getPetScreenModel(state,now=Date.now()) {
  const pets=normalizePetState(state,now),world=activeWorld(state),rank=safeInt(state.saveRank?.rank,1,120);
  const owned=pets.owned.map(id=>PETS.find(pet=>pet.id===id)).filter(Boolean);
  const equipped=pets.equippedByWorld[world],capacity=getPetSlotCapacityForRank(rank);
  return{rank,world,lastResults:pets.lastResults.map(item=>({...item,name:PETS.find(pet=>pet.id===item.petId)?.name||item.petId})),owned:owned.map(pet=>({...pet,availableInWorld:['any',world].includes(pet.world),level:pets.levels[pet.id]||0,experience:pets.experience[pet.id]||0,equipped:equipped.includes(pet.id)})),equippedCount:equipped.length,slots:pets.slotsByWorld[world],capacity,expansionCost:getPetSlotCost(state),standardCount:PETS.filter(pet=>pet.world===world&&!pet.starter&&!pet.limited).length,limitedBanner:getActivePetWishBanner(now),pity:pets.pity,gemBalance:state.gems,pointBalance:state.points};
}

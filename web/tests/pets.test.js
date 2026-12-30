import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { DEFAULT_SAVE } from '../src/data/game-data.js';
import { STARTER_PET_IDS, getPetSlotCapacityForRank, getPetSlotCost, normalizePetState, getPetBonuses, equipPet, unequipPet, expandPetSlots, performPetWishes, feedPet, getPetScreenModel } from '../src/core/pets.js';
import { click, recalculateRate } from '../src/core/economy.js';
import { nextSlotCost, getTeamSlotExpansionCost } from '../src/core/team.js';


function state(rank=5,world='home') {
  const save=structuredClone(DEFAULT_SAVE);
  save.saveRank.rank=rank;save.worldState.activeWorldId=world;save.gems=1000000;save.points=1000000;
  return save;
}
test('Pets unlock at SR5 and grant five starter companions exactly once',()=>{
  const locked=state(4);normalizePetState(locked);assert.deepEqual(locked.pets.owned,[]);
  const unlocked=state(5);normalizePetState(unlocked);assert.deepEqual(unlocked.pets.owned,STARTER_PET_IDS);
  unlocked.saveRank.rank=8;normalizePetState(unlocked);assert.deepEqual(unlocked.pets.owned,STARTER_PET_IDS);
});
test('Pet slots begin at four and capacity follows the Teams SR5/SR10 milestones',()=>{
  assert.equal(getPetSlotCapacityForRank(4),4);assert.equal(getPetSlotCapacityForRank(5),8);assert.equal(getPetSlotCapacityForRank(9),8);assert.equal(getPetSlotCapacityForRank(10),12);
  const save=state(5);const model=getPetScreenModel(save);assert.equal(model.slots,4);assert.equal(model.capacity,8);
});
test('equipping respects world, ownership and slot capacity; unequipping preserves ownership',()=>{
  const save=state(5);normalizePetState(save);
  for(const id of STARTER_PET_IDS.slice(0,4))assert.equal(equipPet(save,id).ok,true);
  assert.equal(equipPet(save,STARTER_PET_IDS[4]).reason,'full');
  assert.equal(unequipPet(save,STARTER_PET_IDS[0]).ok,true);
  assert.ok(save.pets.owned.includes(STARTER_PET_IDS[0]));
});
test('pet capacity expands one paid slot at a time without exceeding rank capacity',()=>{
  const save=state(5);normalizePetState(save);
  assert.equal(getPetSlotCost(save),getTeamSlotExpansionCost(save.pets.slotsByWorld.home));
  for(let i=0;i<4;i++){const expected=getTeamSlotExpansionCost(save.pets.slotsByWorld.home);const result=expandPetSlots(save);assert.equal(result.ok,true);assert.equal(result.cost,expected);}
  assert.equal(save.pets.slotsByWorld.home,8);assert.equal(expandPetSlots(save).reason,'capacity');
  save.saveRank.rank=10;assert.equal(expandPetSlots(save).ok,true);assert.equal(save.pets.slotsByWorld.home,9);
});
test('standard pet Wishes add current-world pets and track pity separately from character Wishes',()=>{
  const save=state(5);normalizePetState(save);
  const result=performPetWishes(save,1,'standard',{rng:()=>0.5,now:Date.UTC(2026,11,28)});
  assert.equal(result.ok,true);assert.equal(result.results.length,1);
  assert.ok(save.pets.owned.includes(result.results[0].petId));
  assert.equal(save.collection.wish.totalWishes,0);
  assert.equal(save.collection.wishHistory.length,1);
  assert.equal(save.collection.wishHistory[0].kind,'pet');
  assert.equal(save.collection.wishHistory[0].name,'Gear Gecko');
});
test('limited-time Wishes return only event pets and stop after the banner ends',()=>{
  const save=state(5);normalizePetState(save);
  const result=performPetWishes(save,1,'limited',{rng:()=>0.5,now:Date.UTC(2026,11,28)});
  assert.equal(result.ok,true);assert.ok(['aurora-fawn','frostbyte-fox','snowglobe-sprite'].includes(result.results[0].petId));
  assert.equal(performPetWishes(save,1,'limited',{now:Date.UTC(2027,0,12)}).reason,'banner-ended');
});
test('feeding levels pets and equipped bonuses affect gameplay multipliers',()=>{
  const save=state(5);normalizePetState(save);equipPet(save,'byte-bunny');
  const before=getPetBonuses(save),pointsBefore=save.points,gemsBefore=save.gems;assert.ok(before.tapMultiplier>1);
  const fed=feedPet(save,'byte-bunny');assert.equal(fed.ok,true);assert.equal(fed.level,1);assert.equal(save.points,pointsBefore);assert.equal(save.gems,gemsBefore-500);
  assert.ok(getPetBonuses(save).tapMultiplier>before.tapMultiplier);
});

test('equipped pets apply their passive tap and production bonuses to the game economy',()=>{
  const plain=state(5);const boosted=state(5);plain.perClick=1000;boosted.perClick=1000;normalizePetState(boosted);equipPet(boosted,'byte-bunny');equipPet(boosted,'pixel-fox');
  assert.ok(click(boosted)>click(plain));
  boosted.generatorCounts[0]=100;plain.generatorCounts[0]=100;
  assert.ok(recalculateRate(boosted)>recalculateRate(plain));
});
test('pet collection copy is present and translated in all 23 supported locales',async()=>{
  const keys=["History","No wish history yet","Duplicate","Pets","Collect, equip and care for your companions.","Equipped","Expansion capacity","Standard Pet Wish","Limited-Time Pet Wish","Equip","Unequip","Feed","Pet","Pet level","A loyal companion with a small passive bonus.","No pets yet. Make a Wish to find one.","Exclusive event pets","The limited-time banner has ended.","Expand slots","Max capacity","Unlocks at Save Rank 5."];
  const files=(await readdir(new URL('../src/locales/',import.meta.url))).filter(file=>file.endsWith('.json'));
  assert.equal(files.length,23);
  for(const file of files){
    const dictionary=JSON.parse(await readFile(new URL('../src/locales/'+file,import.meta.url),'utf8'));
    for(const key of keys){
      assert.equal(typeof dictionary[key],'string',file+' missing '+key);
      assert.ok(dictionary[key].trim(),file+' has empty '+key);
      if(file!=='en.json')assert.notEqual(dictionary[key],key,file+' has untranslated '+key);
    }
  }
});
test('Pets is a React More-menu feature gated at SR5',async()=>{
  const view=await readFile(new URL('../src/ui/react/more-menu-view.js',import.meta.url),'utf8');
  const navigation=await readFile(new URL('../src/navigation/controller.js',import.meta.url),'utf8');
  const petsView=await readFile(new URL('../src/ui/react/pets-view.js',import.meta.url),'utf8');
  assert.match(view,/paw-print/);assert.match(view,/disabled: page === 'pets' && saveRank < 5/);
  assert.match(navigation,/pets: 'Pets'/);assert.match(navigation,/if \(next === 'pets'\) renderPets\(\)/);
  assert.match(petsView,/useTranslation/);assert.match(petsView,/useState/);
});

test('Pets cards fully inherit the Teams card primitives on Pets and Wish > Cards',async()=>{const css=await readFile(new URL('../src/styles/20-pets.css',import.meta.url),'utf8');const teamCss=await readFile(new URL('../src/styles/05-home-gameplay.css',import.meta.url),'utf8');const view=await readFile(new URL('../src/ui/react/pets-view.js',import.meta.url),'utf8');const html=await readFile(new URL('../index.html',import.meta.url),'utf8');assert.match(teamCss,/\.team-card\{/);assert.match(teamCss,/\.team-card-top\{/);assert.match(teamCss,/\.team-portrait\{/);assert.match(view,/className:'team-card pet-team-card/);assert.match(view,/className:'team-card-top'/);assert.match(view,/className:'team-portrait violet pet-card-pet'/);assert.match(view,/className:'team-perk'/);assert.match(view,/className:'team-card-actions pet-team-actions'/);assert.match(view,/className:'team-grid pets-grid'/);assert.match(view,/className:'team-grid pets-collection-grid'/);assert.match(css,/\.pet-team-card\{/);assert.doesNotMatch(css,/\.pet-card\{/);assert.match(html,/wish-pet-collection-react-root/);assert.match(view,/tab\('unequipped','Equip'/);assert.match(view,/tab\('equipped','Equipped'/);assert.match(view,/renderPanel\('unequipped',unequipped\)/);assert.match(view,/pets-panel-equipped/);assert.match(view,/pets-equipped-grid/);assert.doesNotMatch(view,/Limited-Time Pet Wish|pet-limited-banner|Standard Pet Wish/);});

test('pet portraits are custom accessible SVG artwork and are used in both collections and Wish reveals',async()=>{
  const {renderPetPortrait}=await import('../src/ui/team-portraits.js');
  const pet=renderPetPortrait({id:'byte-bunny',name:'Byte Bunny',world:'home'});
  const repeatedPet=renderPetPortrait({id:'byte-bunny',name:'Byte Bunny',world:'home'});
  const svgIds=markup=>[...markup.matchAll(/\\bid="([^"]+)"/g)].map(match=>match[1]);
  const firstIds=svgIds(pet),secondIds=svgIds(repeatedPet);
  assert.equal(new Set([...firstIds,...secondIds]).size,firstIds.length+secondIds.length,'each rendered pet SVG must own unique paint IDs');
  for(const markup of [pet,repeatedPet]){
    const defined=new Set(svgIds(markup));
    for(const [,reference] of markup.matchAll(/url\\(#([^)]+)\\)/g))assert.ok(defined.has(reference),'SVG paint reference must resolve inside its own portrait');
  }
  assert.match(pet,/<svg class="pet-avatar-svg"/);assert.match(pet,/aria-label="Byte Bunny portrait"/);assert.match(pet,/linearGradient/);
  const view=await readFile(new URL('../src/ui/react/pets-view.js',import.meta.url),'utf8');
  const cinematic=await readFile(new URL('../src/ui/wish-cinematic.js',import.meta.url),'utf8');
  assert.match(view,/renderPetPortrait\(item\)/);assert.match(cinematic,/renderPetPortrait\(item\)/);
  assert.doesNotMatch(view,/item\.emoji/);assert.doesNotMatch(cinematic,/isPet \? item\.emoji/);
});

test('feeding pets charges Gems and leaves Tech Points untouched when funds are insufficient',()=>{const save=state(5);normalizePetState(save);save.gems=499;const points=save.points;const result=feedPet(save,'byte-bunny');assert.equal(result.ok,false);assert.equal(result.reason,'insufficient-gems');assert.equal(save.points,points);assert.equal(save.gems,499);});
test('equipped pet panel renders outlined plus slots that switch to the unequipped tab',async()=>{const view=await readFile(new URL('../src/ui/react/pets-view.js',import.meta.url),'utf8');const css=await readFile(new URL('../src/styles/20-pets.css',import.meta.url),'utf8');assert.match(view,/team-empty-slot pet-empty-slot/);assert.match(view,/team-empty-slot-plus/);assert.match(view,/onClick:\(\)=>setActiveTab\('unequipped'\)/);assert.match(view,/model\.slots-equipped\.length/);assert.match(css,/\.pet-empty-slot/);});

test('pet expansion uses the exact same starting slot count and price tier as Teams',()=>{const pets=state(5),team=state(5);normalizePetState(pets);assert.equal(pets.pets.slotsByWorld.home,team.team?.slots||4);assert.equal(getPetSlotCost(pets),nextSlotCost(team));assert.equal(getPetSlotCost(pets),getTeamSlotExpansionCost(4));});

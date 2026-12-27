import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE } from '../src/data/game-data.js';
import { normalizeTeamSave } from '../src/core/database.js';
import { getTeamBonuses, normalizeTeamState, getTeamSlotCapacityForRank, hireEmployee, restEmployee, getTeamChillRoster, getTeamCandidates, expandTeam, upgradeEmployee, saveTeamPreset, getTeamPresets, applyTeamPreset, renameTeamPreset, deleteTeamPreset } from '../src/core/team.js';
import { prestige, recalculateRate, click } from '../src/core/economy.js';
import { claimStarterCharacter, setActiveCharacter, CHARACTERS } from '../src/core/wishes.js';
import { setActiveWorld } from '../src/core/worlds.js';

test('Save Rank unlocks expansion capacity without granting purchased slots',()=>{
 assert.equal(getTeamSlotCapacityForRank(4),4);
 assert.equal(getTeamSlotCapacityForRank(5),8);
 assert.equal(getTeamSlotCapacityForRank(9),8);
 assert.equal(getTeamSlotCapacityForRank(10),12);
 const state={...structuredClone(DEFAULT_SAVE),saveRank:{...DEFAULT_SAVE.saveRank,rank:5},team:{slots:4,slotSchema:2,employees:[],levels:{}}};
 assert.equal(normalizeTeamState(state).slots,4);
 state.saveRank.rank=10;
 assert.equal(normalizeTeamState(state).slots,4);
});
test('legacy occupied rosters are grandfathered without unlocking more expansion',()=>{
 const state={...structuredClone(DEFAULT_SAVE),team:{slots:6,employees:['alex','mira','daniel','zoe','leo','ivy'],levels:{}}};
 const team=normalizeTeamState(state);
 assert.deepEqual(team.employees,['alex','mira','daniel','zoe','leo','ivy']);
 assert.equal(team.slots,6);
 assert.equal(expandTeam(state).ok,false);
});
test('new and legacy saves start with four purchased hiring slots',()=>{
 const state=structuredClone(DEFAULT_SAVE); delete state.team;
 assert.deepEqual(normalizeTeamState(state),{slots:4,slotSchema:2,employees:[],resting:[],levels:{},presets:[]});
 assert.equal(normalizeTeamSave({}).slots,4);
});
test('save normalization preserves purchased slots and migrates old auto-granted capacity safely',()=>{
 assert.equal(normalizeTeamSave({slots:5,employees:[],levels:{}}).slots,5);
 assert.equal(normalizeTeamSave({slots:3,employees:['alex','mira','zoe','leo'],levels:{}}).slots,4);
 assert.equal(normalizeTeamSave({slots:99,employees:[],levels:{}}).slots,12);
 const legacy={...structuredClone(DEFAULT_SAVE),saveRank:{...DEFAULT_SAVE.saveRank,rank:5},team:{slots:8,employees:[],levels:{}}};
 assert.equal(normalizeTeamState(legacy).slots,4);
 assert.equal(legacy.team.slotSchema,2);
});
test('hiring respects capacity and deducts the listed price',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:2000,gems:1000};
 assert.equal(hireEmployee(state,'alex').ok,true);
 assert.equal(state.gems,875);
 assert.equal(hireEmployee(state,'mira').ok,true);
 assert.equal(state.gems,425);
 assert.equal(hireEmployee(state,'daniel').ok,false);
});
test('slot expansion spends Gems one slot at a time and respects Save Rank capacity',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:100000,gems:100000,saveRank:{...DEFAULT_SAVE.saveRank,rank:5}};
 hireEmployee(state,'alex'); const pointsBefore=state.points;
 assert.equal(upgradeEmployee(state,'alex').ok,true);
 assert.equal(state.points,pointsBefore-510);
 const beforeExpansion=state.gems;
 const first=expandTeam(state);
 assert.equal(first.ok,true);assert.equal(first.currency,'gems');
 assert.equal(state.team.slots,5);assert.equal(state.gems,beforeExpansion-first.cost);
 for(let i=0;i<3;i++)assert.equal(expandTeam(state).ok,true);
 assert.equal(state.team.slots,8);
 assert.equal(expandTeam(state).ok,false);
 state.saveRank.rank=10;
 assert.equal(expandTeam(state).ok,true);
 assert.equal(state.team.slots,9);
});
test('team perks affect clicking and passive production',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:10000,gems:1000,perClick:10};
 hireEmployee(state,'alex'); hireEmployee(state,'mira'); state.generatorCounts[0]=1;
 const before=click(structuredClone(DEFAULT_SAVE));
 const after=click(state);
 assert.ok(after>before);
 recalculateRate(state);
 assert.ok(getTeamBonuses(state).incomeMultiplier>1);
 assert.ok(state.perSecond>0);
});
test('prestige retains employees, slots and levels',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:1100000,gems:100000};
 hireEmployee(state,'alex'); expandTeam(state); upgradeEmployee(state,'alex');
 const team=structuredClone(state.team);
 assert.equal(prestige(state),true);
 assert.deepEqual(state.team,team);
 assert.equal(state.points,0); // Achievement rewards now require an explicit claim.
 assert.equal(state.achievementStates['first-prestige'].status,'claimable');
 assert.equal(state.saveRank.lifetimeExp,50);
});

test('team capacity is capped and all six employee identities remain unique',()=>{
 const full=normalizeTeamSave({slots:99,employees:['alex','mira','daniel','zoe','leo','ivy'],levels:{}});
 assert.equal(full.slots,12);
 assert.equal(new Set(full.employees).size,6);
 assert.equal(hireEmployee({...structuredClone(DEFAULT_SAVE),points:999999},'unknown').ok,false);
});
test('manager aura and employee synergy are reflected in team bonuses',()=>{
 const state={...structuredClone(DEFAULT_SAVE),team:{slots:4,employees:['alex','mira','daniel','leo'],levels:{alex:1,daniel:2}}};
 const bonuses=getTeamBonuses(state);
 assert.ok(bonuses.tapMultiplier>1.2);
 assert.ok(bonuses.incomeMultiplier>1.15);
 assert.ok(bonuses.autoRate>0);
 assert.equal(bonuses.hiredCount,4);
});
test('employee upgrades stop at level twenty and reject unaffordable promotions',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:1000000,team:{slots:2,employees:['alex'],levels:{alex:20}}};
 assert.equal(upgradeEmployee(state,'alex').ok,false);
 state.team.levels.alex=0; state.points=0;
 assert.equal(upgradeEmployee(state,'alex').ok,false);
});


test('one active collected character adds its defined bonus to team bonuses', () => {
 const state=structuredClone(DEFAULT_SAVE);
 assert.equal(claimStarterCharacter(state,'nova').ok,true);
 assert.equal(setActiveCharacter(state,'nova'),true);
 assert.ok(Math.abs(getTeamBonuses(state).tapMultiplier-1.08)<1e-9);
 assert.equal(setActiveCharacter(state,'astra'),false);
});

test('sending an employee to Chill slots frees capacity and preserves level for rehire',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:100000,gems:100000,team:{slots:4,employees:['alex','mira'],levels:{alex:4,mira:2}}};
 assert.equal(restEmployee(state,'alex').ok,true);
 assert.deepEqual(state.team.employees,['mira']);
 assert.deepEqual(state.team.resting,['alex']);
 assert.equal(state.team.levels.alex,4);
 assert.equal(getTeamChillRoster(state)[0].id,'alex');
 assert.ok(!getTeamCandidates(state).some(item=>item.id==='alex'));
 const pointsBeforeRehire=state.points;
 const rehire=hireEmployee(state,'alex');
 assert.equal(rehire.ok,true);
 assert.equal(rehire.rehired,true);
 assert.equal(rehire.cost,0);
 assert.equal(state.points,pointsBeforeRehire);
 assert.deepEqual(state.team.resting,[]);
 assert.equal(state.team.levels.alex,4);
 assert.deepEqual(state.team.employees,['mira','alex']);
});
test('database save normalization preserves chill slots and employee levels',()=>{
 const saved=normalizeTeamSave({slots:3,employees:['mira'],resting:['alex','alex','mira'],levels:{alex:4,mira:2}});
 assert.deepEqual(saved,{slots:4,slotSchema:0,employees:['mira'],resting:['alex'],levels:{alex:4,mira:2},presets:[]});
});

test('first-time hiring spends half the listed price in Gems without touching Tech Points',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:'90071992547409931234567890',gems:'90071992547409931234567890'};
 const hired=hireEmployee(state,'alex');
 assert.equal(hired.ok,true);
 assert.equal(hired.cost,125);
 assert.equal(hired.currency,'gems');
 assert.equal(state.gems,'90071992547409931234567765');
 assert.equal(state.points,'90071992547409931234567890');
});


test('each world keeps its own team and only accepts characters from its own pool', () => {
 const state=structuredClone(DEFAULT_SAVE);
 state.worldState.unlocked=['home','candy'];
 state.points=100000;state.gems=100000;
 assert.equal(hireEmployee(state,'alex').ok,true);
 assert.deepEqual(state.team.employees,['alex']);
 assert.equal(setActiveWorld(state,'candy').ok,true);
 assert.deepEqual(state.team.employees,[]);
 const candyCharacter=CHARACTERS.find(item=>item.world==='candy');
 state.points=100000;
 state.collection.characters[candyCharacter.id]={copies:1,level:0,fragments:0};
 assert.equal(hireEmployee(state,'nova').ok,false);
 assert.equal(hireEmployee(state,candyCharacter.id).ok,true);
 assert.deepEqual(state.team.employees,[candyCharacter.id]);
 assert.equal(setActiveWorld(state,'home').ok,true);
 assert.deepEqual(state.team.employees,['alex']);
 assert.equal(setActiveWorld(state,'candy').ok,true);
 assert.deepEqual(state.team.employees,[candyCharacter.id]);
});


test('team presets save, rename, overwrite, switch and delete independently',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:10000,gems:100000};
 hireEmployee(state,'alex'); hireEmployee(state,'mira');
 const saved=saveTeamPreset(state,'Production');
 assert.equal(saved.ok,true);
 const id=saved.preset.id;
 restEmployee(state,'alex');
 assert.deepEqual(state.team.employees,['mira']);
 assert.equal(applyTeamPreset(state,id).ok,true);
 assert.deepEqual(state.team.employees,['alex','mira']);
 assert.equal(renameTeamPreset(state,id,'Tap squad').ok,true);
 assert.equal(getTeamPresets(state)[0].name,'Tap squad');
 restEmployee(state,'mira');
 assert.equal(saveTeamPreset(state,'Overwritten',id).ok,true);
 assert.deepEqual(getTeamPresets(state)[0].employees,['alex']);
 assert.equal(deleteTeamPreset(state,id).ok,true);
 assert.equal(getTeamPresets(state).length,0);
});

test('team presets are normalized safely and unavailable members are skipped',()=>{
 const normalized=normalizeTeamSave({slots:2,employees:[],levels:{},presets:[{id:'p',name:'  Home  ',employees:['alex','alex','bad'],resting:['mira']},{id:'',name:3}]});
 assert.equal(normalized.presets.length,1);
 assert.equal(normalized.presets[0].name,'Home');
 const state={...structuredClone(DEFAULT_SAVE),team:normalized,teamPresets:{home:normalized.presets}};
 const result=applyTeamPreset(state,'p');
 assert.equal(result.ok,true);
 assert.deepEqual(state.team.employees,['alex']);
 assert.deepEqual(state.team.resting,['mira']);
});


test('team presets remain isolated between worlds',()=>{
 const state=structuredClone(DEFAULT_SAVE);
 state.worldState.unlocked=['home','candy'];
 const home=saveTeamPreset(state,'Home setup');
 assert.equal(home.ok,true);
 assert.equal(setActiveWorld(state,'candy').ok,true);
 assert.equal(getTeamPresets(state).length,0);
 const candy=saveTeamPreset(state,'Candy setup');
 assert.equal(candy.ok,true);
 assert.equal(setActiveWorld(state,'home').ok,true);
 assert.deepEqual(getTeamPresets(state).map(item=>item.name),['Home setup']);
 assert.equal(setActiveWorld(state,'candy').ok,true);
 assert.deepEqual(getTeamPresets(state).map(item=>item.name),['Candy setup']);
});

test('team presets restore the active owned character and safely skip it when ownership is missing',()=>{
 const state=structuredClone(DEFAULT_SAVE);
 assert.equal(claimStarterCharacter(state,'nova').ok,true);
 assert.equal(setActiveCharacter(state,'nova'),true);
 const saved=saveTeamPreset(state,'Nova setup');
 assert.equal(saved.ok,true);
 assert.equal(saved.preset.activeCharacterId,'nova');
 assert.equal(setActiveCharacter(state,null),true);
 assert.equal(applyTeamPreset(state,saved.preset.id).ok,true);
 assert.equal(state.collection.activeCharacterId,'nova');
 assert.equal(setActiveCharacter(state,null),true);
 delete state.collection.characters.nova;
 const result=applyTeamPreset(state,saved.preset.id);
 assert.equal(result.ok,true);
 assert.equal(result.skipped,1);
 assert.equal(state.collection.activeCharacterId,null);
});

test('save normalization preserves a bounded active character ID in team presets',()=>{
 const normalized=normalizeTeamSave({presets:[{id:'p',name:'Setup',employees:['alex'],resting:[],activeCharacterId:'nova'}]});
 assert.equal(normalized.presets[0].activeCharacterId,'nova');
 assert.equal(normalizeTeamSave({presets:[{id:'p',name:'Setup',activeCharacterId:'x'.repeat(120)}]}).presets[0].activeCharacterId,null);
});

test('legacy team presets without a character snapshot preserve the current active character',()=>{
 const state=structuredClone(DEFAULT_SAVE);
 assert.equal(claimStarterCharacter(state,'nova').ok,true);
 assert.equal(setActiveCharacter(state,'nova'),true);
 const legacy=normalizeTeamSave({slots:2,employees:[],resting:[],levels:{},presets:[{id:'legacy',name:'Legacy',employees:[],resting:[]}]});
 assert.equal(Object.hasOwn(legacy.presets[0],'activeCharacterId'),false);
 state.team=legacy;
 assert.equal(applyTeamPreset(state,'legacy').ok,true);
 assert.equal(state.collection.activeCharacterId,'nova');
});

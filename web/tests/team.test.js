import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE } from '../src/data/game-data.js';
import { normalizeTeamSave } from '../src/core/database.js';
import { getTeamBonuses, normalizeTeamState, hireEmployee, expandTeam, upgradeEmployee } from '../src/core/team.js';
import { prestige, recalculateRate, click } from '../src/core/economy.js';
import { claimStarterCharacter, setActiveCharacter } from '../src/core/wishes.js';

test('legacy saves receive a safe empty team with two slots',()=>{
 const state=structuredClone(DEFAULT_SAVE); delete state.team;
 assert.deepEqual(normalizeTeamState(state),{slots:2,employees:[],levels:{}});
});
test('database migration preserves expanded empty hiring slots',()=>{
 assert.deepEqual(normalizeTeamSave({slots:5,employees:[],levels:{}}),{slots:5,employees:[],levels:{}});
 assert.equal(normalizeTeamSave({slots:3,employees:['alex','mira','zoe','leo'],levels:{}}).slots,4);
 assert.equal(normalizeTeamSave({slots:99,employees:[],levels:{}}).slots,8);
});
test('hiring respects capacity and deducts the listed price',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:2000};
 assert.equal(hireEmployee(state,'alex').ok,true);
 assert.equal(state.points,1750);
 assert.equal(hireEmployee(state,'mira').ok,true);
 assert.equal(hireEmployee(state,'daniel').ok,false);
});
test('slot expansion and employee leveling spend points and persist',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:100000};
 hireEmployee(state,'alex'); const before=state.points;
 assert.equal(upgradeEmployee(state,'alex').ok,true);
 assert.ok(state.points<before);
 assert.equal(expandTeam(state).ok,true);
 assert.equal(state.team.slots,3);
});
test('team perks affect clicking and passive production',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:10000,perClick:10};
 hireEmployee(state,'alex'); hireEmployee(state,'mira'); state.generatorCounts[0]=1;
 const before=click(structuredClone(DEFAULT_SAVE));
 const after=click(state);
 assert.ok(after>before);
 recalculateRate(state);
 assert.ok(getTeamBonuses(state).incomeMultiplier>1);
 assert.ok(state.perSecond>0);
});
test('prestige retains employees, slots and levels',()=>{
 const state={...structuredClone(DEFAULT_SAVE),points:1100000};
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
 assert.equal(full.slots,8);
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

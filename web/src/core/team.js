import { compareCurrency, subtractCurrencyValue } from './bigint-currency.js';
import { getActiveCharacterBonus, CHARACTERS, normalizeCollection, setActiveCharacter } from './wishes.js';
import { MIN_EXPANSION_SLOTS, MAX_EXPANSION_SLOTS, getSlotExpansionCost, getSlotCapacityForRank } from './slot-expansion.js';
export const EMPLOYEES = [
  { id:'alex', name:'Alex Rivera', role:'Developer', specialty:'Tap power', portrait:'👨🏻‍💻', color:'mint', cost:250, essential:false, description:'Turns every tap into a stronger signal.', perk:'Tap power +15%', tap:0.15 },
  { id:'mira', name:'Mira Chen', role:'Researcher', specialty:'Production', portrait:'👩🏻‍🔬', color:'violet', cost:900, essential:true, description:'Finds smarter ways to keep production flowing.', perk:'Passive production +12%', income:0.12 },
  { id:'daniel', name:'Daniel Brooks', role:'Manager', specialty:'Team leadership', portrait:'🧑🏻‍💼', color:'gold', cost:2800, essential:true, description:'Keeps the whole company operating efficiently.', perk:'All employee perks +10%', aura:0.10 },
  { id:'zoe', name:'Zoe Park', role:'Marketer', specialty:'Efficiency', portrait:'👩🏽‍🎨', color:'pink', cost:7200, essential:false, description:'Finds better deals and brings down expansion costs.', perk:'Generator costs -6%', discount:0.06 },
  { id:'leo', name:'Leo Santos', role:'Engineer', specialty:'Automation', portrait:'👨🏽‍🔧', color:'blue', cost:18000, essential:false, description:'Builds an automatic tapping rig for your company.', perk:'Automatic production +8%', auto:0.08 },
  { id:'ivy', name:'Ivy Morgan', role:'Analyst', specialty:'Optimization', portrait:'👩🏼‍💻', color:'orange', cost:42000, essential:false, description:'Connects the dots between every production system.', perk:'Tap +8% · Production +8%', tap:0.08, income:0.08 }
];
export const MIN_TEAM_SLOTS = MIN_EXPANSION_SLOTS;
export const MAX_TEAM_SLOTS = MAX_EXPANSION_SLOTS;
export function getTeamSlotCapacityForRank(rank) { return getSlotCapacityForRank(rank); }
export function getTeamHireGemCost(memberOrId) { const member=typeof memberOrId==='string'?EMPLOYEES.find(item=>item.id===memberOrId):memberOrId; return member?Math.max(1,Math.ceil(Number(member.cost||0)*0.5)):0; }
function asTeamCharacter(item) {
 const cost=item.rarity===5?30000:item.rarity===4?12000:5000, amount=Math.round(item.bonus*100);
 return {id:item.id,name:item.name,role:item.role,specialty:item.role,portrait:item.portrait,color:'violet',cost,essential:false,isCharacter:true,rarity:item.rarity,description:item.description,perk:item.perk==='tap'?'Tap power +'+amount+'%':item.perk==='income'?'Passive production +'+amount+'%':item.perk==='discount'?'Generator costs -'+amount+'%':'Automatic tapping +'+amount+'%',tap:item.perk==='tap'?item.bonus:0,income:item.perk==='income'?item.bonus:0,discount:item.perk==='discount'?item.bonus:0,auto:item.perk==='auto'?item.bonus:0};
}
function activeWorldId(state) { return state?.worldState?.activeWorldId || 'home'; }
function resolveMember(id, worldId = 'home') {
 const employee=EMPLOYEES.find(item=>item.id===id); if(employee)return employee;
 const character=CHARACTERS.find(item=>item.id===id && item.world===worldId);
 return character?asTeamCharacter(character):null;
}
export function getTeamRoster(state) { const worldId=activeWorldId(state); return normalizeTeamState(state).employees.map(id=>resolveMember(id,worldId)).filter(Boolean); }
export function getTeamCandidates(state) {
 const team=normalizeTeamState(state), owned=normalizeCollection(state.collection).characters;
 return [...EMPLOYEES.filter(item=>!team.employees.includes(item.id)&&!team.resting.includes(item.id)),...CHARACTERS.filter(item=>item.world===activeWorldId(state)&&owned[item.id]&&!team.employees.includes(item.id)&&!team.resting.includes(item.id)).map(asTeamCharacter)];
}
export function getTeamChillRoster(state) { const worldId=activeWorldId(state); return normalizeTeamState(state).resting.map(id=>resolveMember(id,worldId)).filter(Boolean); }
export function restEmployee(state,id) {
 const team=normalizeTeamState(state),member=resolveMember(id,activeWorldId(state));
 if(!member||!team.employees.includes(id))return{ok:false,message:'This person is not currently working.'};
 team.employees=team.employees.filter(employeeId=>employeeId!==id);
 if(!team.resting.includes(id))team.resting.push(id);
 return{ok:true,message:member.name+' moved to the Chill slots. Their level and perks are saved.'};
}
export function normalizeTeamState(state) {
 const worldId=activeWorldId(state);
 const worldTeams=state.worldState?.teams;
 const team=state.team&&typeof state.team==='object'?state.team:(worldTeams?.[worldId]&&typeof worldTeams[worldId]==='object'?worldTeams[worldId]:{});
 const owned=normalizeCollection(state.collection).characters;
 const valid=id=>EMPLOYEES.some(item=>item.id===id)||(CHARACTERS.some(item=>item.id===id&&item.world===worldId)&&Boolean(owned[id]));
 const rankSlots=getTeamSlotCapacityForRank(state.saveRank?.rank);
 const rawEmployees=Array.isArray(team.employees)?[...new Set(team.employees.filter(valid))]:[];
 // Existing active employees are grandfathered during the capacity change.
 // This preserves occupied legacy rosters without unlocking extra expansion.
 const rosterCapacity=Math.max(rankSlots,rawEmployees.length);
 const employees=rawEmployees.slice(0,rosterCapacity);
 const resting=Array.isArray(team.resting)?[...new Set(team.resting.filter(id=>valid(id)&&!employees.includes(id)))]:[];
 const levels={}; for(const id of [...employees,...resting])levels[id]=Math.max(0,Math.min(20,Math.floor(Number(team.levels?.[id])||0)));
 const savedSlots=Math.floor(Number(team.slots)||MIN_TEAM_SLOTS);
 const migratedAutoGrant=team.slotSchema!==2&&savedSlots>=8;
 const purchasedSlots=migratedAutoGrant?MIN_TEAM_SLOTS:Math.max(MIN_TEAM_SLOTS,savedSlots);
 state.team={slots:Math.max(MIN_TEAM_SLOTS,Math.min(rosterCapacity,Math.max(purchasedSlots,employees.length))),slotSchema:2,employees,resting,levels,presets:Array.isArray(team.presets)?team.presets:[]};
 if(state.worldState){state.worldState.teams ||= {};state.worldState.teams[worldId]=state.team;}
 return state.team;
}
export function getTeamBonuses(state) {
 const worldId=activeWorldId(state),team=normalizeTeamState(state),hired=team.employees.map(id=>resolveMember(id,worldId)).filter(Boolean);
 const aura=team.employees.includes('daniel')?0.10*(1+(team.levels.daniel||0)*0.05):0;
 let tap=0,income=0,discount=0,auto=0;
 for(const member of hired){const scale=1+(team.levels[member.id]||0)*0.08;tap+=(member.tap||0)*scale;income+=(member.income||0)*scale;discount+=(member.discount||0)*scale;auto+=(member.auto||0)*scale;}
 tap*=1+aura;income*=1+aura;discount*=1+aura;auto*=1+aura;
 const active=getActiveCharacterBonus(state);tap+=active.tap;income+=active.income;discount+=active.discount;auto+=active.auto;
 if(team.employees.includes('alex')&&team.employees.includes('mira')){tap+=0.05;income+=0.05;}
 return{tapMultiplier:Math.min(4,1+tap),incomeMultiplier:Math.min(5,1+income),discountMultiplier:Math.max(0.55,1-discount),autoRate:Math.min(10,auto),hiredCount:hired.length,slots:team.slots};
}
/**
 * Activate a team member. First-time recruitment costs half the listed value in Gems;
 * returning an existing teammate from the Chill slots remains free.
 */
export function hireEmployee(state,id) {
 const member=resolveMember(id,activeWorldId(state)),team=normalizeTeamState(state);
 if(!member)return{ok:false,message:'Team member not found.'};
 if(team.employees.includes(id))return{ok:false,message:'This team member is already hired.'};
 if(member.isCharacter&&!normalizeCollection(state.collection).characters[id])return{ok:false,message:'Wish for this character before hiring them.'};
 if(team.employees.length>=team.slots)return{ok:false,message:'No hiring slots available. Expand your team first.'};
 const isRehire=team.resting.includes(id),gemCost=getTeamHireGemCost(member);
 if(!isRehire&&compareCurrency(state.gems,gemCost)<0)return{ok:false,message:'Not enough Gems.'};
 if(!isRehire)state.gems=subtractCurrencyValue(state.gems,gemCost);
 team.resting=team.resting.filter(restingId=>restingId!==id);
 team.employees.push(id);
 team.levels[id]=Math.max(0,Math.min(20,Math.floor(Number(team.levels[id])||0)));
 return{ok:true,cost:isRehire?0:gemCost,currency:isRehire?null:'gems',rehired:isRehire,message:member.name+(isRehire?' returned to work at no cost':' joined your team for '+gemCost+' Gems')+'.'};
}
export function getTeamSlotExpansionCost(slots) { return getSlotExpansionCost(slots); }
export function expandTeam(state) {
 const team=normalizeTeamState(state),capacity=getTeamSlotCapacityForRank(state.saveRank?.rank);
 if(team.slots>=capacity)return{ok:false,message:'Your team has reached its unlocked hiring capacity.'};
 // Calculate from the already-normalized snapshot. Calling nextSlotCost here
 // would normalize again, replace state.team, and leave this local reference stale.
 const cost=getTeamSlotExpansionCost(team.slots);
 if(compareCurrency(state.gems,cost)<0)return{ok:false,message:'Not enough Gems.'};
 state.gems=subtractCurrencyValue(state.gems,cost);team.slots+=1;
 return{ok:true,cost,currency:'gems',message:'A new hiring slot is ready.'};
}
export function getEmployeePerkLabel(member, level = 0) {
 if(!member)return '';
 const promotionScale=1+Math.max(0,Math.min(20,Math.floor(Number(level)||0)))*(member.id==='daniel'?0.05:0.08);
 return String(member.perk||'').replace(/(\d+(?:\.\d+)?)%/g,(_,value)=>Math.round(Number(value)*promotionScale)+'%');
}
export function upgradeEmployee(state,id) {
 const team=normalizeTeamState(state),member=resolveMember(id,activeWorldId(state));
 if(!team.employees.includes(id)||!member)return{ok:false,message:'Hire this team member first.'};
 const level=team.levels[id]||0;if(level>=20)return{ok:false,message:'This team member has reached the maximum level.'};
 const cost=Math.floor(500*Math.pow(level+1,2)*(1+member.cost/12000));if(compareCurrency(state.points,cost)<0)return{ok:false,message:'Not enough Tech Points.'};
 state.points=subtractCurrencyValue(state.points,cost);team.levels[id]=level+1;return{ok:true,cost,message:member.name+' was promoted to level '+(level+1)+'.'};
}
export function nextSlotCost(state){const team=normalizeTeamState(state),capacity=getTeamSlotCapacityForRank(state.saveRank?.rank);return team.slots>=capacity?Infinity:getTeamSlotExpansionCost(team.slots);}


export function saveTeamPreset(state, name, presetId = null) {
 const team=normalizeTeamState(state);
 const presets=Array.isArray(team.presets)?team.presets:[];
 const existing=presetId?presets.find(item=>item.id===presetId):null;
 const cleanName=String(name??existing?.name??'').trim().slice(0,32);
 if(!cleanName)return{ok:false,message:'Enter a name for this preset.'};
 const snapshot={employees:[...team.employees],resting:[...team.resting],activeCharacterId:state.collection?.activeCharacterId||null};
 if(existing){existing.name=cleanName;Object.assign(existing,snapshot);return{ok:true,preset:existing,message:'Team preset updated.'};}
 if(presets.length>=12)return{ok:false,message:'You can save up to 12 team presets per world.'};
 const preset={id:'team-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),name:cleanName,...snapshot};
 presets.push(preset);team.presets=presets;
 return{ok:true,preset,message:'Team preset saved.'};
}
export function getTeamPresets(state) {
 const presets=normalizeTeamState(state).presets;
 return Array.isArray(presets)?presets.filter(item=>item&&typeof item.id==='string'&&typeof item.name==='string').slice(0,12):[];
}
export function applyTeamPreset(state,presetId) {
 const preset=getTeamPresets(state).find(item=>item.id===presetId);
 if(!preset)return{ok:false,message:'Team preset not found in this world.'};
 const team=normalizeTeamState(state),owned=normalizeCollection(state.collection).characters,worldId=activeWorldId(state);
 const valid=id=>EMPLOYEES.some(item=>item.id===id)||(CHARACTERS.some(item=>item.id===id&&item.world===worldId)&&Boolean(owned[id]));
 const requestedEmployees=Array.isArray(preset.employees)?preset.employees:[];
 const requestedResting=Array.isArray(preset.resting)?preset.resting:[];
 const employees=[...new Set(requestedEmployees.filter(valid))].slice(0,team.slots);
 const resting=[...new Set(requestedResting.filter(id=>valid(id)&&!employees.includes(id)))].slice(0,8);
 team.employees=employees;team.resting=resting;
 const hasCharacterSnapshot=Object.hasOwn(preset,'activeCharacterId');
 const requestedCharacter=preset.activeCharacterId;
 const characterRestored=!hasCharacterSnapshot?true:requestedCharacter===null?setActiveCharacter(state,null):setActiveCharacter(state,requestedCharacter);
 const skipped=requestedEmployees.length-employees.length+requestedResting.filter(id=>!valid(id)||employees.includes(id)).length+(!characterRestored&&requestedCharacter?1:0);
 return{ok:true,skipped,message:employees.length+' team members activated'+(characterRestored&&requestedCharacter?' · active character restored':'')+(skipped?'; '+skipped+' unavailable item(s) skipped.':'.')};
}
export function renameTeamPreset(state,presetId,name) {
 const preset=getTeamPresets(state).find(item=>item.id===presetId),cleanName=String(name||'').trim().slice(0,32);
 if(!preset||!cleanName)return{ok:false,message:'Preset or name is invalid.'};
 preset.name=cleanName;return{ok:true,message:'Preset renamed.'};
}
export function deleteTeamPreset(state,presetId) {
 const team=normalizeTeamState(state),presets=Array.isArray(team.presets)?team.presets:[],next=presets.filter(item=>item.id!==presetId);
 if(next.length===presets.length)return{ok:false,message:'Team preset not found.'};
 team.presets=next;return{ok:true,message:'Team preset deleted.'};
}

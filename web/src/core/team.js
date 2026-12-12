import { getActiveCharacterBonus } from './wishes.js';

export const EMPLOYEES = [
  { id:'alex', name:'Alex Rivera', role:'Developer', specialty:'Tap power', portrait:'👨🏻‍💻', color:'mint', cost:250, essential:false, description:'Turns every tap into a stronger signal.', perk:'Tap power +15%', tap:0.15 },
  { id:'mira', name:'Mira Chen', role:'Researcher', specialty:'Production', portrait:'👩🏻‍🔬', color:'violet', cost:900, essential:true, description:'Finds smarter ways to keep production flowing.', perk:'Passive production +12%', income:0.12 },
  { id:'daniel', name:'Daniel Brooks', role:'Manager', specialty:'Team leadership', portrait:'🧑🏻‍💼', color:'gold', cost:2800, essential:true, description:'Keeps the whole company operating efficiently.', perk:'All employee perks +10%', aura:0.10 },
  { id:'zoe', name:'Zoe Park', role:'Marketer', specialty:'Efficiency', portrait:'👩🏽‍🎨', color:'pink', cost:7200, essential:false, description:'Finds better deals and brings down expansion costs.', perk:'Generator costs -6%', discount:0.06 },
  { id:'leo', name:'Leo Santos', role:'Engineer', specialty:'Automation', portrait:'👨🏽‍🔧', color:'blue', cost:18000, essential:false, description:'Builds an automatic tapping rig for your company.', perk:'Automatic production +8%', auto:0.08 },
  { id:'ivy', name:'Ivy Morgan', role:'Analyst', specialty:'Optimization', portrait:'👩🏼‍💻', color:'orange', cost:42000, essential:false, description:'Connects the dots between every production system.', perk:'Tap +8% · Production +8%', tap:0.08, income:0.08 }
];
export const MAX_TEAM_SLOTS = 8;
export function normalizeTeamState(state) {
  const team = state.team && typeof state.team === 'object' ? state.team : {};
  const employees = Array.isArray(team.employees) ? [...new Set(team.employees.filter(id => EMPLOYEES.some(item => item.id === id)))] : [];
  const levels = {};
  for (const id of employees) levels[id] = Math.max(0, Math.min(20, Math.floor(Number(team.levels?.[id]) || 0)));
  state.team = { slots: Math.max(2, Math.min(MAX_TEAM_SLOTS, Math.max(Math.floor(Number(team.slots) || 2), employees.length))), employees, levels };
  return state.team;
}
export function getTeamBonuses(state) {
  const team = normalizeTeamState(state);
  const hired = EMPLOYEES.filter(item => team.employees.includes(item.id));
  const managerAura = hired.some(item => item.id === 'daniel') ? 0.10 * (1 + (team.levels.daniel || 0) * 0.05) : 0;
  let tap = 0, income = 0, discount = 0, auto = 0;
  for (const employee of hired) {
    const scale = 1 + (team.levels[employee.id] || 0) * 0.08;
    tap += (employee.tap || 0) * scale;
    income += (employee.income || 0) * scale;
    discount += (employee.discount || 0) * scale;
    auto += (employee.auto || 0) * scale;
  }
  tap *= 1 + managerAura; income *= 1 + managerAura; discount *= 1 + managerAura; auto *= 1 + managerAura;
  const character = getActiveCharacterBonus(state);
  tap += character.tap; income += character.income; discount += character.discount; auto += character.auto;
  if (team.employees.includes('alex') && team.employees.includes('mira')) { tap += 0.05; income += 0.05; }
  return { tapMultiplier:1+tap, incomeMultiplier:1+income, discountMultiplier:Math.max(0.55,1-discount), autoRate:auto, hiredCount:hired.length, slots:team.slots };
}
export function hireEmployee(state, id) {
  const employee = EMPLOYEES.find(item => item.id === id);
  const team = normalizeTeamState(state);
  if (!employee) return { ok:false, message:'Employee not found.' };
  if (team.employees.includes(id)) return { ok:false, message:'This employee is already on your team.' };
  if (team.employees.length >= team.slots) return { ok:false, message:'No hiring slots available. Expand your team first.' };
  if (state.points < employee.cost) return { ok:false, message:'Not enough Tech Points.' };
  state.points -= employee.cost; team.employees.push(id); team.levels[id] = 0;
  return { ok:true, message:employee.name+' joined your team.' };
}
export function expandTeam(state) {
  const team = normalizeTeamState(state);
  if (team.slots >= MAX_TEAM_SLOTS) return { ok:false, message:'Your team is already at maximum capacity.' };
  const cost = Math.floor(2500 * Math.pow(2.15, team.slots - 2));
  if (state.points < cost) return { ok:false, message:'Not enough Tech Points.' };
  state.points -= cost; team.slots += 1;
  return { ok:true, cost, message:'A new hiring slot is ready.' };
}
export function upgradeEmployee(state, id) {
  const team = normalizeTeamState(state);
  if (!team.employees.includes(id)) return { ok:false, message:'Hire this employee first.' };
  const level = team.levels[id] || 0;
  if (level >= 20) return { ok:false, message:'This employee has reached the maximum level.' };
  const cost = Math.floor(500 * Math.pow(level + 1, 2) * (1 + EMPLOYEES.find(item=>item.id===id).cost / 12000));
  if (state.points < cost) return { ok:false, message:'Not enough Tech Points.' };
  state.points -= cost; team.levels[id] = level + 1;
  return { ok:true, cost, message:id+' was promoted to level '+(level+1)+'.' };
}
export function nextSlotCost(state) { const slots=normalizeTeamState(state).slots; return slots>=MAX_TEAM_SLOTS?Infinity:Math.floor(2500*Math.pow(2.15,slots-2)); }

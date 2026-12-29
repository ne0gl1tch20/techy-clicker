import { grantGems } from './currency.js';
import { subtractCurrencyValue } from './bigint-currency.js';

export const OBJECTIVE_SEASON_DAYS = 28;
export const OBJECTIVE_LEVEL_EXP = 100;
export const OBJECTIVE_MAX_LEVEL = 12;
export const OBJECTIVE_PASS_COST = 1_000_000;
export const OBJECTIVE_TRACK_REWARDS = Object.freeze([5,5,10,10,15,15,20,20,25,25,30,40]);
export const DAILY_OBJECTIVES = Object.freeze([
  {id:'login',title:'DAILY LOGIN',description:'A new daily check-in reward is ready. Open Objectives to claim it.',target:1,exp:20,gems:10,metric:'login'},
  {id:'taps',title:'Tap challenge',description:'Tap the Tech Core: {target}',target:25,exp:15,gems:5,metric:'taps'},
  {id:'generators',title:'Generator challenge',description:'Buy generators: {target}',target:3,exp:20,gems:10,metric:'generators'}
]);
export const WEEKLY_OBJECTIVES = Object.freeze([
  {id:'taps',title:'Tap challenge',description:'Tap the Tech Core: {target}',target:150,exp:60,gems:15,metric:'taps'},
  {id:'generators',title:'Generator challenge',description:'Buy generators: {target}',target:15,exp:80,gems:25,metric:'generators'}
]);

const DAILY_TAP_VARIANTS = Object.freeze([
  DAILY_OBJECTIVES[1],
  {id:'taps-40',title:'Tap challenge',description:'Tap the Tech Core: {target}',target:40,exp:20,gems:8,metric:'taps'},
  {id:'taps-60',title:'Tap challenge',description:'Tap the Tech Core: {target}',target:60,exp:25,gems:10,metric:'taps'}
]);
const DAILY_GENERATOR_VARIANTS = Object.freeze([
  DAILY_OBJECTIVES[2],
  {id:'generators-2',title:'Generator challenge',description:'Buy generators: {target}',target:2,exp:15,gems:8,metric:'generators'},
  {id:'generators-5',title:'Generator challenge',description:'Buy generators: {target}',target:5,exp:25,gems:12,metric:'generators'}
]);
const WEEKLY_TAP_VARIANTS = Object.freeze([
  WEEKLY_OBJECTIVES[0],
  {id:'taps-250',title:'Tap challenge',description:'Tap the Tech Core: {target}',target:250,exp:75,gems:20,metric:'taps'},
  {id:'taps-350',title:'Tap challenge',description:'Tap the Tech Core: {target}',target:350,exp:90,gems:25,metric:'taps'}
]);
const WEEKLY_GENERATOR_VARIANTS = Object.freeze([
  WEEKLY_OBJECTIVES[1],
  {id:'generators-10',title:'Generator challenge',description:'Buy generators: {target}',target:10,exp:65,gems:20,metric:'generators'},
  {id:'generators-20',title:'Generator challenge',description:'Buy generators: {target}',target:20,exp:95,gems:30,metric:'generators'}
]);
const DAILY_UPGRADE_VARIANTS = Object.freeze([
  {id:'upgrades-1',title:'Upgrade challenge',description:'Buy upgrades: {target}',target:1,exp:18,gems:8,metric:'upgrades'},
  {id:'upgrades-2',title:'Upgrade challenge',description:'Buy upgrades: {target}',target:2,exp:22,gems:10,metric:'upgrades'},
  {id:'upgrades-3',title:'Upgrade challenge',description:'Buy upgrades: {target}',target:3,exp:28,gems:12,metric:'upgrades'}
]);
const WEEKLY_UPGRADE_VARIANTS = Object.freeze([
  {id:'upgrades-5',title:'Upgrade challenge',description:'Buy upgrades: {target}',target:5,exp:70,gems:20,metric:'upgrades'},
  {id:'upgrades-10',title:'Upgrade challenge',description:'Buy upgrades: {target}',target:10,exp:85,gems:25,metric:'upgrades'},
  {id:'upgrades-15',title:'Upgrade challenge',description:'Buy upgrades: {target}',target:15,exp:100,gems:30,metric:'upgrades'}
]);
const ALL_DAILY_IDS = new Set([ 'login', ...DAILY_TAP_VARIANTS.map(item=>item.id), ...DAILY_GENERATOR_VARIANTS.map(item=>item.id), ...DAILY_UPGRADE_VARIANTS.map(item=>item.id) ]);
const ALL_WEEKLY_IDS = new Set([ ...WEEKLY_TAP_VARIANTS.map(item=>item.id), ...WEEKLY_GENERATOR_VARIANTS.map(item=>item.id), ...WEEKLY_UPGRADE_VARIANTS.map(item=>item.id) ]);
export function getDailyObjectives(now=Date.now()) {
  const day=Math.floor(new Date(now).setHours(0,0,0,0)/DAY);
  const slot=((day%3)+3)%3;
  if(slot===0)return [DAILY_OBJECTIVES[0],DAILY_TAP_VARIANTS[0],DAILY_GENERATOR_VARIANTS[0]];
  if(slot===1)return [DAILY_OBJECTIVES[0],DAILY_GENERATOR_VARIANTS[1],DAILY_UPGRADE_VARIANTS[0]];
  return [DAILY_OBJECTIVES[0],DAILY_UPGRADE_VARIANTS[1],DAILY_TAP_VARIANTS[1]];
}
export function getWeeklyObjectives(now=Date.now()) {
  const monday=weekKey(now), [year,month,date]=monday.split('-').map(Number), week=Math.floor(Date.UTC(year,month-1,date)/ (DAY*7));
  const slot=((week%3)+3)%3;
  if(slot===0)return [WEEKLY_TAP_VARIANTS[0],WEEKLY_GENERATOR_VARIANTS[0]];
  if(slot===1)return [WEEKLY_GENERATOR_VARIANTS[1],WEEKLY_UPGRADE_VARIANTS[0]];
  return [WEEKLY_UPGRADE_VARIANTS[1],WEEKLY_TAP_VARIANTS[1]];
}

const DAY = 86400000;
const whole = value => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
const dayKey = value => { const d=new Date(value); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
const weekKey = value => { const d=new Date(value); d.setDate(d.getDate()-((d.getDay()+6)%7)); return dayKey(d.getTime()); };
const keys = value => Array.isArray(value) ? [...new Set(value.filter(item=>typeof item==='string'&&/^\d{1,3}$/.test(item)&&Number(item)>=1&&Number(item)<=OBJECTIVE_MAX_LEVEL))].slice(-OBJECTIVE_MAX_LEVEL) : [];
const progress = value => ({taps:Math.min(1e9,whole(value?.taps)),generators:Math.min(1e9,whole(value?.generators)),upgrades:Math.min(1e9,whole(value?.upgrades))});

export function getObjectiveLevelRewards(level) {
  const rank = Math.max(1, Math.min(OBJECTIVE_MAX_LEVEL, Math.floor(Number(level)||1)));
  const base = OBJECTIVE_TRACK_REWARDS[(rank-1)%OBJECTIVE_TRACK_REWARDS.length];
  const free = base + Math.floor((rank-1)/OBJECTIVE_TRACK_REWARDS.length)*5;
  return { free, paid: free * 2 };
}

export function normalizeObjectivesState(value) {
  const source=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  const started=Number(source.seasonStartedAt);
  return {
    seasonStartedAt:Number.isSafeInteger(started)&&started>0?started:0,
    exp:Math.min(1200,whole(source.exp)),
    lifetimeExp:Math.min(Number.MAX_SAFE_INTEGER,whole(source.lifetimeExp)),
    dailyKey:typeof source.dailyKey==='string'?source.dailyKey.slice(0,10):'',
    dailyProgress:progress(source.dailyProgress),
    dailyClaimed:Array.isArray(source.dailyClaimed)?[...new Set(source.dailyClaimed.filter(key=>ALL_DAILY_IDS.has(key)))]:[],
    weeklyKey:typeof source.weeklyKey==='string'?source.weeklyKey.slice(0,10):'',
    weeklyProgress:progress(source.weeklyProgress),
    weeklyClaimed:Array.isArray(source.weeklyClaimed)?[...new Set(source.weeklyClaimed.filter(key=>ALL_WEEKLY_IDS.has(key)))]:[],
    claimedLevels:keys(source.claimedLevels),
    claimedPaidLevels:keys(source.claimedPaidLevels),
    passPurchased:source.passPurchased===true
  };
}

export function ensureObjectives(state,now=Date.now()) {
  const before=JSON.stringify(state.objectives??null),o=normalizeObjectivesState(state.objectives);
  const time=Math.max(0,Number(now)||Date.now()),today=dayKey(time),week=weekKey(time);
  if(!o.seasonStartedAt||time<o.seasonStartedAt||time>=o.seasonStartedAt+OBJECTIVE_SEASON_DAYS*DAY){
    o.seasonStartedAt=time;o.exp=0;o.claimedLevels=[];o.claimedPaidLevels=[];
  }
  if(o.dailyKey!==today){o.dailyKey=today;o.dailyProgress={taps:0,generators:0,upgrades:0};o.dailyClaimed=[];}
  if(o.weeklyKey!==week){o.weeklyKey=week;o.weeklyProgress={taps:0,generators:0,upgrades:0};o.weeklyClaimed=[];}
  // Carry legacy static-task claims onto today's/this week's matching rotated task.
  if(o.dailyKey===today){
    for(const metric of ['taps','generators'])if(o.dailyClaimed.includes(metric)){
      const current=getDailyObjectives(time).find(task=>task.metric===metric);
      if(current&&!o.dailyClaimed.includes(current.id))o.dailyClaimed.push(current.id);
    }
  }
  if(o.weeklyKey===week){
    for(const metric of ['taps','generators'])if(o.weeklyClaimed.includes(metric)){
      const current=getWeeklyObjectives(time).find(task=>task.metric===metric);
      if(current&&!o.weeklyClaimed.includes(current.id))o.weeklyClaimed.push(current.id);
    }
  }
  if(state.lastDailyDay===today&&!o.dailyClaimed.includes('login'))o.dailyClaimed.push('login');
  state.objectives=o;
  return {objectives:o,changed:before!==JSON.stringify(o),today,week};
}

export function recordObjectiveProgress(state,action,amount=1,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives,n=Math.min(1e6,whole(amount));
  if(!n||!['taps','generators','upgrades'].includes(action))return false;
  o.dailyProgress[action]=Math.min(1e9,o.dailyProgress[action]+n);
  o.weeklyProgress[action]=Math.min(1e9,o.weeklyProgress[action]+n);
  return true;
}

export function getObjectiveTaskStatus(state,period,task,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives;
  const claimed=(period==='weekly'?o.weeklyClaimed:o.dailyClaimed).includes(task.id);
  const count=task.metric==='login'?1:Math.min(task.target,whole((period==='weekly'?o.weeklyProgress:o.dailyProgress)[task.metric]));
  return {progress:count,claimed,complete:count>=task.target,claimable:!claimed&&count>=task.target};
}

const addExp=(o,amount)=>{const granted=Math.min(amount,1200-o.exp);o.exp+=granted;o.lifetimeExp=Math.min(Number.MAX_SAFE_INTEGER,o.lifetimeExp+amount);return granted;};

export function claimObjectiveReward(state,period,id,now=Date.now()) {
  const list=period==='daily'?getDailyObjectives(now):period==='weekly'?getWeeklyObjectives(now):[],task=list.find(item=>item.id===id);
  if(!task)return{ok:false,reason:'unknown-objective'};
  const {today}=ensureObjectives(state,now),status=getObjectiveTaskStatus(state,period,task,now),o=state.objectives;
  if(status.claimed)return{ok:false,reason:'already-claimed'};
  if(!status.complete)return{ok:false,reason:'not-complete'};
  const gems=grantGems(state,task.gems);if(!gems.ok)return{ok:false,reason:'gem-grant-failed'};
  (period==='weekly'?o.weeklyClaimed:o.dailyClaimed).push(task.id);
  const exp=addExp(o,task.exp);
  if(period==='daily'&&id==='login'){
    const last=state.lastDailyDay||'',date=key=>{const[y,m,d]=key.split('-').map(Number);return Date.UTC(y,m-1,d);};
    const gap=last?Math.round((date(today)-date(last))/DAY):Infinity;
    state.dailyStreak=!last||gap>1?1:Math.min(7,(Number(state.dailyStreak)||0)+1);
    state.lastDailyClaim=Number(now)||Date.now();state.lastDailyDay=today;
  }
  return{ok:true,gems:gems.amount,exp,task};
}

export function purchaseObjectivePass(state) {
  const o=ensureObjectives(state).objectives;
  if(o.passPurchased)return{ok:false,reason:'already-owned'};
  const balance=subtractCurrencyValue(state.gems,OBJECTIVE_PASS_COST);
  if(balance===null)return{ok:false,reason:'insufficient-gems',cost:OBJECTIVE_PASS_COST};
  state.gems=balance;o.passPurchased=true;
  return{ok:true,cost:OBJECTIVE_PASS_COST,passPurchased:true};
}

export function claimObjectiveLevelReward(state,level,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives,n=Math.floor(Number(level)||0);
  if(n<1||n>OBJECTIVE_MAX_LEVEL)return{ok:false,reason:'invalid-level'};
  if(o.exp<n*OBJECTIVE_LEVEL_EXP)return{ok:false,reason:'locked'};
  if(o.claimedLevels.includes(String(n)))return{ok:false,reason:'already-claimed'};
  const reward=getObjectiveLevelRewards(n),gems=grantGems(state,reward.free);
  if(!gems.ok)return{ok:false,reason:'gem-grant-failed'};
  o.claimedLevels.push(String(n));
  return{ok:true,gems:gems.amount,level:n,lane:'free'};
}

export function claimObjectivePaidLevelReward(state,level,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives,n=Math.floor(Number(level)||0);
  if(n<1||n>OBJECTIVE_MAX_LEVEL)return{ok:false,reason:'invalid-level'};
  if(!o.passPurchased)return{ok:false,reason:'pass-required'};
  if(o.exp<n*OBJECTIVE_LEVEL_EXP)return{ok:false,reason:'locked'};
  if(o.claimedPaidLevels.includes(String(n)))return{ok:false,reason:'already-claimed'};
  const reward=getObjectiveLevelRewards(n),gems=grantGems(state,reward.paid);
  if(!gems.ok)return{ok:false,reason:'gem-grant-failed'};
  o.claimedPaidLevels.push(String(n));
  return{ok:true,gems:gems.amount,level:n,lane:'paid'};
}

export function getObjectivesSummary(state,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives;
  const level=Math.min(OBJECTIVE_MAX_LEVEL,Math.floor(o.exp/OBJECTIVE_LEVEL_EXP)+1);
  const levelExp=o.exp>=OBJECTIVE_MAX_LEVEL*OBJECTIVE_LEVEL_EXP?100:Math.min(100,(o.exp%OBJECTIVE_LEVEL_EXP)/OBJECTIVE_LEVEL_EXP*100);
  const seasonEndsAt=o.seasonStartedAt+OBJECTIVE_SEASON_DAYS*DAY;
  const daily=getDailyObjectives(now).map(item=>({...item,...getObjectiveTaskStatus(state,'daily',item,now)}));
  const weekly=getWeeklyObjectives(now).map(item=>({...item,...getObjectiveTaskStatus(state,'weekly',item,now)}));
  const roadmapLevels=Array.from({length:OBJECTIVE_MAX_LEVEL},(_,index)=>{
    const rank=index+1,rewards=getObjectiveLevelRewards(rank);
    return {level:rank,unlocked:o.exp>=rank*OBJECTIVE_LEVEL_EXP,freeReward:rewards.free,paidReward:rewards.paid,
      freeClaimed:o.claimedLevels.includes(String(rank)),paidClaimed:o.claimedPaidLevels.includes(String(rank))};
  });
  const freeReady=roadmapLevels.filter(item=>item.unlocked&&!item.freeClaimed).length;
  const paidReady=o.passPurchased?roadmapLevels.filter(item=>item.unlocked&&!item.paidClaimed).length:0;
  const levelReady=freeReady+paidReady;
  const readyCount=[...daily,...weekly].filter(item=>item.claimable).length+levelReady;
  return {objectives:o,level,levelExp,objectiveExp:o.exp,seasonEndsAt,daily,weekly,
    levelReady,freeReady,paidReady,roadmapLevels,readyCount};
}


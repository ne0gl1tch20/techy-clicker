import { grantGems } from './currency.js';
import { subtractCurrencyValue } from './bigint-currency.js';
import { MAX_SAVE_RANK, normalizeSaveRank, saveRankThreshold } from './progression.js';

export const OBJECTIVE_SEASON_DAYS = 28;
export const OBJECTIVE_LEVEL_EXP = 100;
export const OBJECTIVE_MAX_LEVEL = MAX_SAVE_RANK;
export const OBJECTIVE_PASS_COST = 1_000_000;
export const OBJECTIVE_TRACK_REWARDS = Object.freeze([5,5,10,10,15,15,20,20,25,25,30,40]);
export const DAILY_OBJECTIVES = Object.freeze([
  {id:'login',title:'Daily check-in',description:'Visit Objectives and claim today’s login reward.',target:1,exp:20,gems:10,metric:'login'},
  {id:'taps',title:'Core operator',description:'Tap the Tech Core 25 times.',target:25,exp:15,gems:5,metric:'taps'},
  {id:'generators',title:'Scale the system',description:'Purchase 3 generators.',target:3,exp:20,gems:10,metric:'generators'}
]);
export const WEEKLY_OBJECTIVES = Object.freeze([
  {id:'taps',title:'Hands-on progress',description:'Tap the Tech Core 150 times this week.',target:150,exp:60,gems:15,metric:'taps'},
  {id:'generators',title:'Production expansion',description:'Purchase 15 generators this week.',target:15,exp:80,gems:25,metric:'generators'}
]);

const DAY = 86400000;
const whole = value => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
const dayKey = value => { const d=new Date(value); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
const weekKey = value => { const d=new Date(value); d.setDate(d.getDate()-((d.getDay()+6)%7)); return dayKey(d.getTime()); };
const keys = value => Array.isArray(value) ? [...new Set(value.filter(item=>typeof item==='string'&&/^\\d{1,3}$/.test(item)&&Number(item)>=1&&Number(item)<=MAX_SAVE_RANK))].slice(-MAX_SAVE_RANK) : [];
const progress = value => ({taps:Math.min(1e9,whole(value?.taps)),generators:Math.min(1e9,whole(value?.generators))});

export function getObjectiveLevelRewards(level) {
  const rank = Math.max(1, Math.min(MAX_SAVE_RANK, Math.floor(Number(level)||1)));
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
    dailyClaimed:Array.isArray(source.dailyClaimed)?[...new Set(source.dailyClaimed.filter(key=>['login','taps','generators'].includes(key)))]:[],
    weeklyKey:typeof source.weeklyKey==='string'?source.weeklyKey.slice(0,10):'',
    weeklyProgress:progress(source.weeklyProgress),
    weeklyClaimed:Array.isArray(source.weeklyClaimed)?[...new Set(source.weeklyClaimed.filter(key=>['taps','generators'].includes(key)))]:[],
    claimedLevels:keys(source.claimedLevels),
    claimedPaidLevels:keys(source.claimedPaidLevels),
    passPurchased:source.passPurchased===true
  };
}

export function ensureObjectives(state,now=Date.now()) {
  const before=JSON.stringify(state.objectives??null),o=normalizeObjectivesState(state.objectives);
  const time=Math.max(0,Number(now)||Date.now()),today=dayKey(time),week=weekKey(time);
  if(!o.seasonStartedAt||time<o.seasonStartedAt||time>=o.seasonStartedAt+OBJECTIVE_SEASON_DAYS*DAY){
    o.seasonStartedAt=time;o.exp=0;
  }
  if(o.dailyKey!==today){o.dailyKey=today;o.dailyProgress={taps:0,generators:0};o.dailyClaimed=[];}
  if(o.weeklyKey!==week){o.weeklyKey=week;o.weeklyProgress={taps:0,generators:0};o.weeklyClaimed=[];}
  if(state.lastDailyDay===today&&!o.dailyClaimed.includes('login'))o.dailyClaimed.push('login');
  state.objectives=o;
  return {objectives:o,changed:before!==JSON.stringify(o),today,week};
}

export function recordObjectiveProgress(state,action,amount=1,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives,n=Math.min(1e6,whole(amount));
  if(!n||!['taps','generators'].includes(action))return false;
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
  const list=period==='daily'?DAILY_OBJECTIVES:period==='weekly'?WEEKLY_OBJECTIVES:[],task=list.find(item=>item.id===id);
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
  const o=ensureObjectives(state,now).objectives,n=Math.floor(Number(level)||0),rank=normalizeSaveRank(state.saveRank).rank;
  if(n<1||n>MAX_SAVE_RANK)return{ok:false,reason:'invalid-level'};
  if(n>rank)return{ok:false,reason:'locked'};
  if(o.claimedLevels.includes(String(n)))return{ok:false,reason:'already-claimed'};
  const reward=getObjectiveLevelRewards(n),gems=grantGems(state,reward.free);
  if(!gems.ok)return{ok:false,reason:'gem-grant-failed'};
  o.claimedLevels.push(String(n));
  return{ok:true,gems:gems.amount,level:n,lane:'free'};
}

export function claimObjectivePaidLevelReward(state,level,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives,n=Math.floor(Number(level)||0),rank=normalizeSaveRank(state.saveRank).rank;
  if(n<1||n>MAX_SAVE_RANK)return{ok:false,reason:'invalid-level'};
  if(!o.passPurchased)return{ok:false,reason:'pass-required'};
  if(n>rank)return{ok:false,reason:'locked'};
  if(o.claimedPaidLevels.includes(String(n)))return{ok:false,reason:'already-claimed'};
  const reward=getObjectiveLevelRewards(n),gems=grantGems(state,reward.paid);
  if(!gems.ok)return{ok:false,reason:'gem-grant-failed'};
  o.claimedPaidLevels.push(String(n));
  return{ok:true,gems:gems.amount,level:n,lane:'paid'};
}

export function getObjectivesSummary(state,now=Date.now()) {
  const o=ensureObjectives(state,now).objectives,saveRank=normalizeSaveRank(state.saveRank);
  const level=saveRank.rank,threshold=saveRankThreshold(level);
  const levelExp=level>=MAX_SAVE_RANK?Math.min(100,saveRank.exp/SAVE_RANK_MAX_EXP*100):Math.min(100,saveRank.exp/threshold*100);
  const seasonEndsAt=o.seasonStartedAt+OBJECTIVE_SEASON_DAYS*DAY;
  const daily=DAILY_OBJECTIVES.map(item=>({...item,...getObjectiveTaskStatus(state,'daily',item,now)}));
  const weekly=WEEKLY_OBJECTIVES.map(item=>({...item,...getObjectiveTaskStatus(state,'weekly',item,now)}));
  const roadmapLevels=Array.from({length:Math.min(MAX_SAVE_RANK,Math.max(20,level+4))},(_,index)=>{
    const rank=index+1,rewards=getObjectiveLevelRewards(rank);
    return {level:rank,unlocked:rank<=level,freeReward:rewards.free,paidReward:rewards.paid,
      freeClaimed:o.claimedLevels.includes(String(rank)),paidClaimed:o.claimedPaidLevels.includes(String(rank))};
  });
  const freeReady=roadmapLevels.filter(item=>item.unlocked&&!item.freeClaimed).length;
  const paidReady=o.passPurchased?roadmapLevels.filter(item=>item.unlocked&&!item.paidClaimed).length:0;
  const levelReady=freeReady+paidReady;
  const readyCount=[...daily,...weekly].filter(item=>item.claimable).length+levelReady;
  return {objectives:o,level,levelExp,saveRankExp:saveRank.exp,saveRankThreshold:threshold,seasonEndsAt,daily,weekly,
    levelReady,freeReady,paidReady,roadmapLevels,readyCount};
}

const SAVE_RANK_MAX_EXP = 1000;

const STORAGE_KEY = 'techy-clicker-weather-v1';
const WEATHER = Object.freeze({
  clear: { id:'clear', name:'Clear skies', icon:'☀️', description:'Open skies and bright ambient light.', tint:0xffd58b, effects:['sunlight'] },
  cloudy: { id:'cloudy', name:'Cloudy', icon:'☁️', description:'Soft cloud cover drifts across the horizon.', tint:0x9eb8ca, effects:['clouds'] },
  drizzle: { id:'drizzle', name:'Light drizzle', icon:'🌦️', description:'A fine, gentle rain settles over the world.', tint:0x8eb8ce, effects:['rain'] },
  rain: { id:'rain', name:'Rain', icon:'🌧️', description:'Steady rainfall cools the atmosphere.', tint:0x6398bd, effects:['rain','puddles'] },
  storm: { id:'storm', name:'Thunderstorm', icon:'⛈️', description:'Heavy clouds gather with distant flashes of light.', tint:0x596b9b, effects:['rain','lightning'] },
  fog: { id:'fog', name:'Misty fog', icon:'🌫️', description:'A quiet veil of mist softens distant scenery.', tint:0xb4c6c4, effects:['fog'] },
  wind: { id:'wind', name:'Strong winds', icon:'💨', description:'A lively breeze sweeps through the world.', tint:0x9bc7c8, effects:['wind'] },
  snow: { id:'snow', name:'Snowfall', icon:'❄️', description:'Slow flakes drift through the chilly air.', tint:0xb9d9f2, effects:['snow'] },
  aurora: { id:'aurora', name:'Aurora', icon:'🌌', description:'Colorful ribbons shimmer across the night sky.', tint:0x82d9c6, effects:['aurora'] },
  petals: { id:'petals', name:'Petal breeze', icon:'🌸', description:'Blossoms ride a soft spring breeze.', tint:0xe9a9ca, effects:['petals'] },
  heatwave: { id:'heatwave', name:'Heat haze', icon:'🌤️', description:'Warm air shimmers above the landscape.', tint:0xf0b66f, effects:['heat'] },
  ashfall: { id:'ashfall', name:'Ashfall', icon:'🌋', description:'Fine volcanic ash drifts through the warm air.', tint:0xc77d63, effects:['ash'] },
  sandstorm: { id:'sandstorm', name:'Sandstorm', icon:'🏜️', description:'A veil of golden dust moves across the dunes.', tint:0xd5ad76, effects:['dust'] },
  meteor: { id:'meteor', name:'Meteor shower', icon:'☄️', description:'Bright streaks cross the deep cosmic sky.', tint:0xa99be9, effects:['meteors'] },
  rainbow: { id:'rainbow', name:'Rainbow', icon:'🌈', description:'A colorful arc appears after the rain.', tint:0x9fc9e8, effects:['rainbow'] }
});
const WORLD_WEATHER = Object.freeze({
  home: { clear:5,cloudy:4,drizzle:3,rain:3,storm:1,fog:2,wind:2,heatwave:1 },
  candy: { clear:5,cloudy:2,drizzle:2,rain:1,wind:2,petals:3,rainbow:2 },
  cosmic: { clear:2,cloudy:2,aurora:5,meteor:4,wind:1,fog:1 },
  ocean: { clear:2,cloudy:3,drizzle:3,rain:5,storm:4,fog:2,wind:3,rainbow:1 },
  nature: { clear:3,cloudy:2,drizzle:3,rain:2,fog:3,wind:2,petals:5,rainbow:2 },
  volcanic: { clear:3,cloudy:2,heatwave:4,ashfall:5,wind:2,storm:1,fog:1 },
  ancient: { clear:4,cloudy:2,heatwave:3,sandstorm:5,fog:2,wind:3,rain:1 },
  sky: { clear:4,cloudy:3,wind:5,storm:2,fog:1,aurora:2,rainbow:2,snow:1 }
});
const SEASON_WEIGHTS = Object.freeze({
  winter: { snow:3,fog:2,storm:1,clear:1,aurora:2 },
  spring: { petals:3,drizzle:2,rain:2,rainbow:2,fog:1 },
  summer: { clear:3,heatwave:2,storm:2,wind:1 },
  autumn: { cloudy:3,fog:2,rain:2,wind:2,storm:1 }
});
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function hash32(value) {
  let hash=2166136261;
  for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return hash>>>0;
}
function randomSeed() {
  try { const values=new Uint32Array(2); globalThis.crypto?.getRandomValues?.(values); if(values[0]||values[1])return values[0].toString(36)+values[1].toString(36); } catch {}
  return hash32(String(Date.now())+'|'+String(Math.random())).toString(36);
}
function seasonForDate(date) {
  const month=date.getMonth()+1;
  if(month===12||month<=2)return 'winter';
  if(month>=3&&month<=5)return 'spring';
  if(month>=6&&month<=8)return 'summer';
  return 'autumn';
}
function seasonMultiplier(weatherId,season) {
  const value=SEASON_WEIGHTS[season]?.[weatherId];
  return value===undefined?1:value;
}
function pickWeather(seed,worldId,date,season) {
  const pool=WORLD_WEATHER[worldId]||WORLD_WEATHER.home;
  const entries=Object.entries(pool).map(([id,weight])=>[id,weight*seasonMultiplier(id,season)]);
  const total=entries.reduce((sum,item)=>sum+item[1],0);
  let cursor=(hash32(seed+'|'+worldId+'|'+date.toISOString().slice(0,10)+'|'+season)/4294967296)*total;
  for(const [id,weight] of entries){cursor-=weight;if(cursor<0)return WEATHER[id];}
  return WEATHER[entries[0]?.[0]||'clear'];
}
function normalizeConfig(value) {
  const source=value&&typeof value==='object'?value:{};
  const overrides=source.overrides&&typeof source.overrides==='object'?source.overrides:{};
  const validOverrides=Object.fromEntries(Object.entries(overrides).filter(([world,id])=>WORLD_WEATHER[world]&& (id==='auto'||Object.hasOwn(WEATHER,id))));
  return {version:1,seed:typeof source.seed==='string'&&source.seed.length>=4?source.seed:randomSeed(),overrides:validOverrides,mode:source.mode==='manual'?'manual':'auto',intensity:clamp(Number(source.intensity)||1,.25,1.5),effectsEnabled:source.effectsEnabled!==false};
}
export function createWeatherSystem({storage=globalThis.localStorage}={}) {
  let config;
  try {
    const previous=JSON.parse(storage?.getItem(STORAGE_KEY)||'null');
    config=normalizeConfig(previous);
    // One-time migration: existing installations receive one global seed. Existing
    // valid settings survive; no gameplay save or save-slot data is touched.
    if(!previous||previous.version!==1||!previous.seed){storage?.setItem(STORAGE_KEY,JSON.stringify(config));}
  } catch { config=normalizeConfig(null); }
  const save=()=>{try{storage?.setItem(STORAGE_KEY,JSON.stringify(config));}catch{}};
  const getWeather=(worldId='home',date=new Date())=>{
    const world=WORLD_WEATHER[worldId]?worldId:'home';
    const season=seasonForDate(date);
    const override=config.overrides[world];
    const selected=override&&override!=='auto'?WEATHER[override]:pickWeather(config.seed,world,date,season);
    return {...selected,worldId:world,season,date:new Date(date),seed:config.seed,mode:override&&override!=='auto'?'manual':'auto',intensity:config.intensity,effectsEnabled:config.effectsEnabled};
  };
  return {
    getSeed:()=>config.seed,
    getConfig:()=>({...config,overrides:{...config.overrides}}),
    getWeather,
    getForecast:(worldId='home',days=5,from=new Date())=>Array.from({length:clamp(days,1,7)},(_,i)=>{const date=new Date(from);date.setHours(12,0,0,0);date.setDate(date.getDate()+i);return getWeather(worldId,date);}),
    getOptions:worldId=>Object.keys(WORLD_WEATHER[worldId]||WORLD_WEATHER.home).map(id=>WEATHER[id]),
    setOverride:(worldId,value)=>{if(!WORLD_WEATHER[worldId]||!(value==='auto'||Object.hasOwn(WEATHER,value)))return false;config.overrides={...config.overrides,[worldId]:value};save();return true;},
    setPreferences:changes=>{if(Number.isFinite(Number(changes.intensity)))config.intensity=clamp(Number(changes.intensity),.25,1.5);if(typeof changes.effectsEnabled==='boolean')config.effectsEnabled=changes.effectsEnabled;save();return {...config};}
  };
}

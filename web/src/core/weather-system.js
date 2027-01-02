const STORAGE_KEY = 'techy-clicker-weather-v1';
const WEATHER = Object.freeze({
  clear:{id:'clear',name:'Clear skies',icon:'☀️',tint:0xffd58b}, cloudy:{id:'cloudy',name:'Cloudy',icon:'☁️',tint:0x9eb8ca},
  drizzle:{id:'drizzle',name:'Light drizzle',icon:'🌦️',tint:0x8eb8ce}, rain:{id:'rain',name:'Rain',icon:'🌧️',tint:0x6398bd},
  storm:{id:'storm',name:'Thunderstorm',icon:'⛈️',tint:0x596b9b}, fog:{id:'fog',name:'Misty fog',icon:'🌫️',tint:0xb4c6c4},
  wind:{id:'wind',name:'Strong winds',icon:'💨',tint:0x9bc7c8}, snow:{id:'snow',name:'Snowfall',icon:'❄️',tint:0xb9d9f2},
  aurora:{id:'aurora',name:'Aurora',icon:'🌌',tint:0x82d9c6}, petals:{id:'petals',name:'Petal breeze',icon:'🌸',tint:0xe9a9ca},
  heatwave:{id:'heatwave',name:'Heat haze',icon:'🌤️',tint:0xf0b66f}, ashfall:{id:'ashfall',name:'Ashfall',icon:'🌋',tint:0xc77d63},
  sandstorm:{id:'sandstorm',name:'Sandstorm',icon:'🏜️',tint:0xd5ad76}, meteor:{id:'meteor',name:'Meteor shower',icon:'☄️',tint:0xa99be9},
  rainbow:{id:'rainbow',name:'Rainbow',icon:'🌈',tint:0x9fc9e8}
});
const CLIMATES = Object.freeze({
  home:{base:27,season:2,humidity:68,rain:0.38,wind:12,pressure:1011,cloud:0.42,lat:14,allowed:['clear','cloudy','drizzle','rain','storm','fog','wind','heatwave','rainbow']},
  candy:{base:21,season:5,humidity:54,rain:0.18,wind:9,pressure:1015,cloud:0.25,allowed:['clear','cloudy','drizzle','rain','wind','petals','rainbow']},
  cosmic:{base:-32,season:7,humidity:4,rain:0.02,wind:3,pressure:0,cloud:0.08,allowed:['clear','cloudy','aurora','meteor','wind','fog']},
  ocean:{base:25,season:3,humidity:82,rain:0.52,wind:22,pressure:1008,cloud:0.55,allowed:['clear','cloudy','drizzle','rain','storm','fog','wind','rainbow']},
  nature:{base:19,season:8,humidity:76,rain:0.43,wind:10,pressure:1012,cloud:0.46,allowed:['clear','cloudy','drizzle','rain','fog','wind','petals','rainbow']},
  volcanic:{base:36,season:5,humidity:16,rain:0.08,wind:16,pressure:1004,cloud:0.18,allowed:['clear','cloudy','heatwave','ashfall','wind','storm','fog']},
  ancient:{base:29,season:9,humidity:25,rain:0.12,wind:18,pressure:1009,cloud:0.2,allowed:['clear','cloudy','heatwave','sandstorm','fog','wind','rain']},
  sky:{base:8,season:12,humidity:43,rain:0.2,wind:34,pressure:870,cloud:0.38,allowed:['clear','cloudy','wind','storm','fog','aurora','rainbow','snow']}
});
const SEASONS=['winter','spring','summer','autumn'];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function hash32(value){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const unit=value=>hash32(value)/4294967296;
function randomSeed(){try{const a=new Uint32Array(2);globalThis.crypto?.getRandomValues?.(a);if(a[0]||a[1])return a[0].toString(36)+a[1].toString(36);}catch{}return hash32(String(Date.now())+'|'+Math.random()).toString(36);}
function seasonForDate(date,worldId){const month=date.getMonth()+1;const southern=['home','ocean','nature','volcanic','ancient'].includes(worldId);const index=month<=2?0:month<=5?1:month<=8?2:3;return SEASONS[(index+(southern?2:0))%4];}
function smoothNoise(seed,worldId,date,hour,field){const anchor=Math.floor(hour/3)*3;const fraction=(hour-anchor)/3;const key=d=>seed+'|'+worldId+'|'+date.getFullYear()+'-'+date.getMonth()+'-'+date.getDate()+'|'+d+'|'+field;const a=unit(key(anchor));const b=unit(key(anchor+3));const smooth=fraction*fraction*(3-2*fraction);return a+(b-a)*smooth;}
function seasonalOffset(season,amplitude){return ({winter:-amplitude,spring:0,summer:amplitude,autumn:-amplitude*.15})[season]??0;}
function makeSample(seed,worldId,date){
 const climate=CLIMATES[worldId]||CLIMATES.home;const hour=date.getHours();const season=seasonForDate(date,worldId);
 const daylight=Math.max(0,Math.sin(Math.PI*(hour-6)/12));const nightCooling=hour<6?-(6-hour)*.38:hour>18?-(hour-18)*.32:0;
 const temp=climate.base+seasonalOffset(season,climate.season)+daylight*4+nightCooling+(smoothNoise(seed,worldId,date,hour,'temp')-.5)*5;
 const pressureSignal=(smoothNoise(seed,worldId,date,hour,'pressure')-.5)*2;
 const lowPressure=clamp(-pressureSignal,0,1),highPressure=clamp(pressureSignal,0,1);
 const humidity=clamp(climate.humidity+(smoothNoise(seed,worldId,date,hour,'humidity')-.5)*30+lowPressure*8-highPressure*6-daylight*8,4,100);
 const cloud=clamp(climate.cloud+(smoothNoise(seed,worldId,date,hour,'cloud')-.5)*.58+lowPressure*.18-highPressure*.14,0,1);
 const wind=clamp(climate.wind+(smoothNoise(seed,worldId,date,hour,'wind')-.5)*climate.wind*.78+lowPressure*climate.wind*.38-highPressure*climate.wind*.12,0,115);
 const pressure=climate.pressure?climate.pressure+pressureSignal*9:0;
 const convective=clamp((humidity/100)*.48+cloud*.3+lowPressure*.22+(smoothNoise(seed,worldId,date,hour,'rain')-.5)*.3,0,1);
 const supportsPrecipitation=climate.allowed.some(id=>['drizzle','rain','storm','snow'].includes(id));
 const rainChance=supportsPrecipitation?clamp((convective-climate.rain*.4)*110,0,100):0;
 const rainMm=supportsPrecipitation&&convective>climate.rain?Math.pow((convective-climate.rain)*5,1.35)*2.1:0;
 const visibility=clamp(18-cloud*7-(humidity>88?4:0)-(rainMm>2?5:0),.4,20);
 const uv=clamp(Math.round(daylight*(worldId==='cosmic'?0:Math.max(1,(climate.base+15)/9))*(1-cloud*.65)),0,11);
 let id='clear';
 if(climate.allowed.includes('aurora')&&(hour>=19||hour<=5)&&smoothNoise(seed,worldId,date,hour,'aurora')>.58)id='aurora';
 else if(climate.allowed.includes('meteor')&&hour>=20&&smoothNoise(seed,worldId,date,hour,'meteor')>.86)id='meteor';
 else if(worldId==='volcanic'&&smoothNoise(seed,worldId,date,hour,'ash')>.72)id='ashfall';
 else if(worldId==='ancient'&&wind>29&&humidity<42)id='sandstorm';
 else if(worldId==='nature'&&season==='spring'&&wind>8&&rainMm<.2&&smoothNoise(seed,worldId,date,hour,'petals')>.54)id='petals';
 else if(rainMm>3.8&&humidity>78&&climate.allowed.includes('storm'))id='storm';
 else if(rainMm>1.25&&climate.allowed.includes('rain'))id='rain';
 else if(rainMm>.22&&climate.allowed.includes('drizzle'))id='drizzle';
 else if(visibility<5&&humidity>80&&climate.allowed.includes('fog'))id='fog';
 else if(wind>Math.max(29,climate.wind*1.5)&&climate.allowed.includes('wind'))id='wind';
 else if(temp>climate.base+climate.season+4&&climate.allowed.includes('heatwave'))id='heatwave';
 else if(cloud>.68&&climate.allowed.includes('cloudy'))id='cloudy';
 else if(climate.allowed.includes('snow')&&temp<0&&humidity>65)id='snow';
 else if(rainMm<.25&&cloud<.42&&smoothNoise(seed,worldId,date,hour,'rainbow')>.985&&climate.allowed.includes('rainbow'))id='rainbow';
 return {id,temp:Math.round(temp),humidity:Math.round(humidity),cloudCover:Math.round(cloud*100),windKph:Math.round(wind),windDirection:['N','NE','E','SE','S','SW','W','NW'][Math.floor(smoothNoise(seed,worldId,date,hour,'direction')*8)],pressureHpa:Math.round(pressure),precipitationChance:Math.round(rainChance),precipitationMm:Number(rainMm.toFixed(1)),visibilityKm:Number(visibility.toFixed(1)),uvIndex:uv,season};
}
function normalizeConfig(value){const source=value&&typeof value==='object'?value:{};const overrides=source.overrides&&typeof source.overrides==='object'?source.overrides:{};const valid=Object.fromEntries(Object.entries(overrides).filter(([world,id])=>CLIMATES[world]&&(id==='auto'||Object.hasOwn(WEATHER,id))));return {version:2,seed:typeof source.seed==='string'&&source.seed.length>=4?source.seed:randomSeed(),overrides:valid,intensity:clamp(Number(source.intensity)||1,.25,1.5),effectsEnabled:source.effectsEnabled!==false};}
export function createWeatherSystem({ storage = globalThis.localStorage, now = () => new Date() } = {}) {
  let config;
  try {
    const previous = JSON.parse(storage?.getItem(STORAGE_KEY) || 'null');
    config = normalizeConfig(previous);
    if (previous?.version !== 2 || !previous?.seed) storage?.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    config = normalizeConfig(null);
  }
  const save = () => { try { storage?.setItem(STORAGE_KEY, JSON.stringify(config)); } catch {} };
  const getWeather = (worldId = 'home', date = now()) => {
    const world = CLIMATES[worldId] ? worldId : 'home';
    const time = new Date(date);
    const sample = makeSample(config.seed, world, time);
    const override = config.overrides[world];
    const id = override && override !== 'auto' ? override : sample.id;
    const condition = WEATHER[id] || WEATHER.clear;
    const feelsLike = Math.round(sample.temp
      + (sample.humidity > 65 ? Math.max(0, sample.temp - 20) * .08 : 0)
      + (sample.windKph > 15 ? -Math.min(5, sample.windKph / 12) : 0));
    return {
      ...condition, ...sample, id, worldId: world, date: time,
      mode: override && override !== 'auto' ? 'manual' : 'auto',
      temperatureC: sample.temp, feelsLikeC: feelsLike,
      sunrise: world === 'cosmic' ? '—' : '06:00',
      sunset: world === 'cosmic' ? '—' : '18:00',
      intensity: config.intensity, effectsEnabled: config.effectsEnabled
    };
  };
  const getHourlyForecast = (worldId = 'home', hours = 24, from = now()) =>
    Array.from({ length: clamp(Math.floor(hours), 1, 48) }, (_, i) => {
      const date = new Date(from);
      date.setMinutes(0, 0, 0);
      date.setHours(date.getHours() + i);
      return getWeather(worldId, date);
    });
  const getForecast = (worldId = 'home', days = 5, from = now()) =>
    Array.from({ length: clamp(Math.floor(days), 1, 7) }, (_, i) => {
      const date = new Date(from);
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() + i);
      const noon = getWeather(worldId, date);
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const samples = getHourlyForecast(worldId, 24, dayStart);
      return {
        ...noon,
        highC: Math.max(...samples.map(item => item.temperatureC)),
        lowC: Math.min(...samples.map(item => item.temperatureC)),
        precipitationChance: Math.max(...samples.map(item => item.precipitationChance)),
        date
      };
    });
  return {
    getSeed: () => config.seed,
    getConfig: () => ({ ...config, overrides: { ...config.overrides } }),
    getWeather,
    getHourlyForecast,
    getForecast,
    getOptions: worldId => (CLIMATES[worldId]?.allowed || CLIMATES.home.allowed).map(id => WEATHER[id]),
    setOverride: (worldId, value) => {
      if (!CLIMATES[worldId] || !(value === 'auto' || Object.hasOwn(WEATHER, value))) return false;
      config.overrides = { ...config.overrides, [worldId]: value };
      save();
      return true;
    },
    setPreferences: changes => {
      if (Number.isFinite(Number(changes.intensity))) config.intensity = clamp(Number(changes.intensity), .25, 1.5);
      if (typeof changes.effectsEnabled === 'boolean') config.effectsEnabled = changes.effectsEnabled;
      save();
      return { ...config };
    }
  };
}

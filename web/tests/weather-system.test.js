import test from 'node:test';
import assert from 'node:assert/strict';
import { createWeatherSystem } from '../src/core/weather-system.js';

function memoryStorage(initial=null){let value=initial;return{getItem:()=>value,setItem:(key,next)=>{value=next;},read:()=>JSON.parse(value)};}

test('weather migration creates one global seed and preserves it across reloads',()=>{
  const storage=memoryStorage();
  const first=createWeatherSystem({storage});
  const seed=first.getSeed();
  assert.ok(seed.length>=4);
  const second=createWeatherSystem({storage});
  assert.equal(second.getSeed(),seed);
});

test('weather is deterministic per global seed, world and date',()=>{
  const storage=memoryStorage(JSON.stringify({version:1,seed:'stable-seed-2027',overrides:{},intensity:1,effectsEnabled:true}));
  const system=createWeatherSystem({storage});
  const date=new Date('2027-01-02T12:00:00Z');
  assert.equal(system.getWeather('home',date).id,system.getWeather('home',date).id);
  assert.notEqual(system.getWeather('home',date).id,system.getWeather('ocean',date).id);
});

test('manual overrides are isolated per world and auto restores seeded weather',()=>{
  const storage=memoryStorage(JSON.stringify({version:1,seed:'stable-seed-2027',overrides:{},intensity:1,effectsEnabled:true}));
  const system=createWeatherSystem({storage});
  system.setOverride('ocean','storm');
  assert.equal(system.getWeather('ocean',new Date('2027-07-10T12:00:00Z')).id,'storm');
  assert.notEqual(system.getWeather('home',new Date('2027-07-10T12:00:00Z')).mode,'manual');
  system.setOverride('ocean','auto');
  assert.equal(system.getWeather('ocean',new Date('2027-07-10T12:00:00Z')).mode,'auto');
});

test('forecast advances by day and preferences remain bounded',()=>{
  const system=createWeatherSystem({storage:memoryStorage()});
  const forecast=system.getForecast('sky',5,new Date('2027-01-02T12:00:00Z'));
  assert.equal(forecast.length,5);
  assert.equal(forecast[1].date.getDate(),3);
  system.setPreferences({intensity:9,effectsEnabled:false});
  assert.equal(system.getConfig().intensity,1.5);
  assert.equal(system.getConfig().effectsEnabled,false);
});

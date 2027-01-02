import test from 'node:test';
import assert from 'node:assert/strict';
import { createWeatherSystem } from '../src/core/weather-system.js';

function memoryStorage(initial = null) {
  let value = initial;
  return { getItem: () => value, setItem: (_key, next) => { value = next; }, read: () => value };
}

test('weather migration creates one global seed and preserves it across reloads', () => {
  const storage = memoryStorage(JSON.stringify({ version: 1, seed: 'legacy-weather-seed', overrides: { home: 'rain' }, intensity: 1.2 }));
  const first = createWeatherSystem({ storage });
  assert.equal(first.getSeed(), 'legacy-weather-seed');
  assert.equal(first.getWeather('home', new Date(2027, 0, 3, 9)).id, 'rain');
  const migrated = JSON.parse(storage.read());
  assert.equal(migrated.version, 2);
  assert.equal(migrated.seed, 'legacy-weather-seed');
  const second = createWeatherSystem({ storage });
  assert.equal(second.getSeed(), first.getSeed());
  assert.equal(second.getWeather('home', new Date(2027, 0, 3, 9)).id, 'rain');
});

test('hourly weather is deterministic, time-varying and returns meteorological fields', () => {
  const system = createWeatherSystem({ storage: memoryStorage() });
  const start = new Date(2027, 0, 3, 6);
  const first = system.getHourlyForecast('home', 24, start);
  const second = system.getHourlyForecast('home', 24, start);
  assert.equal(first.length, 24);
  assert.deepEqual(first, second);
  assert.ok(new Set(first.map(hour => hour.temperatureC)).size > 1);
  for (const hour of first) {
    assert.ok(hour.humidity >= 0 && hour.humidity <= 100);
    assert.ok(hour.windKph >= 0);
    assert.ok(hour.precipitationChance >= 0 && hour.precipitationChance <= 100);
    assert.ok(hour.visibilityKm > 0);
    assert.ok(hour.date instanceof Date);
  }
});

test('world climate profiles vary while the global seed remains hidden from weather records', () => {
  const system = createWeatherSystem({ storage: memoryStorage() });
  const date = new Date(2027, 6, 12, 14);
  const home = system.getWeather('home', date);
  const cosmic = system.getWeather('cosmic', date);
  assert.equal(home.seed, undefined);
  assert.equal(cosmic.seed, undefined);
  assert.notEqual(home.temperatureC, cosmic.temperatureC);
  assert.notEqual(home.humidity, cosmic.humidity);
  const cosmicHours = system.getHourlyForecast('cosmic', 24, date);
  assert.ok(cosmicHours.every(hour => hour.precipitationChance === 0 && hour.precipitationMm === 0));
  const allowedCosmic = new Set(system.getOptions('cosmic').map(option => option.id));
  assert.ok(cosmicHours.every(hour => allowedCosmic.has(hour.id)));
  assert.equal(system.getSeed(), system.getConfig().seed);
});

test('manual overrides are per-world and automatic mode restores the simulation', () => {
  const system = createWeatherSystem({ storage: memoryStorage() });
  assert.equal(system.setOverride('ocean', 'storm'), true);
  assert.equal(system.getWeather('ocean').id, 'storm');
  assert.equal(system.getWeather('home').mode, 'auto');
  assert.equal(system.setOverride('ocean', 'auto'), true);
  assert.equal(system.getWeather('ocean').mode, 'auto');
  assert.equal(system.setOverride('locked-world', 'rain'), false);
});

test('daily outlook includes highs and lows derived from hourly climate samples', () => {
  const system = createWeatherSystem({ storage: memoryStorage() });
  const forecast = system.getForecast('nature', 5, new Date(2027, 3, 1, 10));
  assert.equal(forecast.length, 5);
  for (const day of forecast) {
    assert.ok(day.highC >= day.lowC);
    assert.ok(Number.isFinite(day.highC));
    assert.ok(Number.isFinite(day.lowC));
  }
});

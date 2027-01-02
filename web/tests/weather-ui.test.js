import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const locales = new URL('../src/locales/', import.meta.url);
const labels = ['Feels like','Humidity','Precipitation','Wind','Rain chance','Pressure','Visibility','UV Index','Cloud cover','Hourly forecast','Daily forecast','Now','Select world','UNLOCKED WORLDS'];

test('weather dashboard labels are translated in all 23 supported locales', async () => {
  const files = (await readdir(locales)).filter(file => file.endsWith('.json'));
  assert.equal(files.length, 23);
  const english = JSON.parse(await readFile(new URL('../src/locales/en.json', import.meta.url), 'utf8'));
  for (const label of labels) assert.equal(english[label], label, 'missing English weather key: ' + label);
  for (const file of files) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const label of labels) {
      assert.equal(typeof locale[label], 'string', file + ': missing ' + label);
      assert.ok(locale[label].trim(), file + ': empty ' + label);
      if (file !== 'en.json') assert.notEqual(locale[label], english[label], file + ': untranslated ' + label);
    }
  }
});

test('weather screen only lists unlocked worlds and keeps settings out of the forecast', async () => {
  const renderer = await readFile(new URL('../src/ui/weather-renderer.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const settings = await readFile(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
  const ambient = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  assert.match(renderer, /worlds\.filter\(world\s*=>\s*unlocked\.includes\(world\.id\)\)/);
  assert.match(renderer, /getHourlyForecast\(world\.id,24,now\)/);
  assert.match(renderer, /weather-stage-effects/);
  assert.match(renderer, /refreshStage/);
  assert.match(ambient, /sky\.uniforms\.uWeather\.value/);
  assert.match(ambient, /weather-stage-effects/);
  assert.doesNotMatch(renderer, /GLOBAL WEATHER SEED|weather-seed-chip|Weather controls/);
  assert.match(html, /class="settings-group weather-settings-group"/);
  for (const id of ['weather-settings-world','weather-settings-mode','weather-settings-condition','weather-settings-effects','weather-settings-intensity']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing weather preference control: ' + id);
  }
  assert.match(settings, /weatherSystem\?\.setOverride/);
  assert.match(settings, /weatherSystem\?\.setPreferences/);
});

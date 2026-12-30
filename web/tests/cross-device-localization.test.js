import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const i18n = await readFile(new URL('../src/core/i18n.js', import.meta.url), 'utf8');
const bluetooth = await readFile(new URL('../src/core/cross-device-bluetooth.js', import.meta.url), 'utf8');
const sharing = await readFile(new URL('../src/core/cross-device-sharing.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

const languages = ['ar','bn','de','en','es','fil','fr','hi','id','it','ja','ko','ms','nl','pl','pt-BR','ru','th','tr','uk','vi','zh-CN','zh-TW'];
const requiredCopy = [
  'Cross-device sharing','SEND SAVES','RECEIVE SAVES','ACCEPT TRANSFER','DECLINE',
  'Game startup failed. Your save data has not been changed.','RELOAD GAME','COPY DIAGNOSTICS',
  'Stage: {stage} | {message}','The sending device disconnected.',
  'Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.',
  'The received Bluetooth package could not be read.',
  'Secure package checksums are unavailable in this browser.'
];

test('cross-device and startup recovery core messages have translations for all 23 locales', () => {
  for (const language of languages) {
    const start = i18n.indexOf('  ' + (language === 'pt-BR' ? "'pt-BR'" : language) + ': {', i18n.indexOf('const supplementalTranslations'));
    assert.notEqual(start, -1, 'missing supplemental locale ' + language);
    const next = i18n.indexOf('\n  },', start);
    const block = i18n.slice(start, next === -1 ? i18n.length : next);
    for (const phrase of requiredCopy) {
      assert.ok(block.includes("'" + phrase + "':"), language + ': missing ' + phrase);
    }
    if (language !== 'en') {
      for (const phrase of requiredCopy) {
        const match = block.match(new RegExp("'" + phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "':'([^']*)'"));
        assert.ok(match?.[1] && match[1] !== phrase, language + ': English fallback for ' + phrase);
      }
    }
  }
});

test('native Bluetooth bridge errors are routed through the shared translator', () => {
  assert.match(bluetooth, /import \{ t \} from '\.\/i18n\.js'/);
  assert.doesNotMatch(bluetooth, /new Error\('[^']+'\)/);
  assert.match(bluetooth, /new Error\(t\(/);
});

test('startup recovery uses the same translator after localization initializes', () => {
  assert.match(i18n, /window\.__TC_T = t/);
  assert.match(html, /window\.__TC_T\?\.\('Game startup failed\. Your save data has not been changed\.'\)/);
  assert.match(html, /window\.__TC_T\?\.\('RELOAD GAME'\)/);
  assert.match(html, /window\.__TC_T\?\.\('COPY DIAGNOSTICS'\)/);
});

test('cross-device workflow keeps its dynamic interface strings on the shared translation function', () => {
  assert.match(sharing, /t\('Cross-device sharing'\)/);
  assert.match(sharing, /t\('SEND SAVES'\)/);
  assert.match(sharing, /t\('RECEIVE SAVES'\)/);
  assert.match(sharing, /t\('Nearby Bluetooth devices'\)/);
  assert.match(sharing, /t\('Nearby Wi-Fi devices'\)/);
  assert.match(sharing, /t\('Transfer verified\. Review the saves before importing\.'\)/);
});

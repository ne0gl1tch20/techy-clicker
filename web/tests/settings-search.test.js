import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesSettingsSearch, normalizeSettingsSearchText } from '../src/interactions/settings.js';

test('settings search normalizes case, accents and surrounding whitespace', () => {
  assert.equal(normalizeSettingsSearchText('  Éffects  '), 'effects');
  assert.equal(matchesSettingsSearch('Reduced Motion', ' reduced motion '), true);
  assert.equal(matchesSettingsSearch('Éffects', 'effects'), true);
  assert.equal(matchesSettingsSearch('AMBIENT WORLD', 'ambient'), true);
  assert.equal(matchesSettingsSearch('Notifications', 'quiet hours'), false);
});

test('empty settings search matches every setting and unmatched queries stay unmatched', () => {
  assert.equal(matchesSettingsSearch('Haptic feedback', ''), true);
  assert.equal(matchesSettingsSearch('Haptic feedback', '   '), true);
  assert.equal(matchesSettingsSearch('Haptic feedback', 'battery'), false);
});

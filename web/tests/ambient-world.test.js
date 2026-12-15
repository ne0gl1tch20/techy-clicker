import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAmbientScene } from '../src/ui/ambient-world.js';

test('world identity selects a distinct 3D environment palette', () => {
  const techy = resolveAmbientScene('home', 'home');
  const candy = resolveAmbientScene('candy', 'home');
  const cosmic = resolveAmbientScene('cosmic', 'home');
  assert.equal(techy.mode, 'sky');
  assert.equal(candy.mode, 'sky');
  assert.equal(cosmic.mode, 'sky');
  assert.notEqual(techy.top, candy.top);
  assert.notEqual(candy.top, cosmic.top);
  assert.notEqual(techy.accent, cosmic.accent);
});

test('page identity selects the matching environment family', () => {
  assert.equal(resolveAmbientScene('home', 'home').mode, 'sky');
  assert.equal(resolveAmbientScene('candy', 'shop').mode, 'shop');
  assert.equal(resolveAmbientScene('cosmic', 'team').mode, 'team');
  assert.equal(resolveAmbientScene('cosmic', 'worlds').mode, 'portal');
  assert.equal(resolveAmbientScene('home', 'achievements').mode, 'showcase');
  assert.equal(resolveAmbientScene('home', 'settings').mode, 'dashboard');
  assert.equal(resolveAmbientScene('home', 'music').mode, 'studio');
});

test('unknown world and page values fall back safely', () => {
  const fallback = resolveAmbientScene('unknown-world', 'unknown-page');
  assert.equal(fallback.top, resolveAmbientScene('home', 'home').top);
  assert.equal(fallback.mode, 'dashboard');
});

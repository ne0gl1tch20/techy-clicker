import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const navigation = await readFile(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Android page back uses an in-memory stack instead of WebView URL history', () => {
  assert.match(navigation, /const nativePageStack = \[getCurrentPage\(\)\]/);
  assert.match(navigation, /if \(isNative\) \{/);
  assert.match(navigation, /nativePageStack\.pop\(\)/);
  assert.match(navigation, /await App\.addListener\('backButton'/);
  assert.doesNotMatch(navigation, /history\.back\(\)/);
});

test('invalid navigation targets cannot corrupt the current page stack', () => {
  assert.ok(navigation.indexOf("const targetScreen = $('.' + next + '-screen')") < navigation.indexOf('nativePageStack.push(next)'));
});

test('bottom navigation remains touch-friendly and accounts for Android safe areas', () => {
  assert.match(styles, /\.bottom-nav\{[^}]*env\(safe-area-inset-bottom/);
  assert.match(styles, /\.nav-item[^}]*touch-action:manipulation/);
});

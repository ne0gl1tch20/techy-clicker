import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { basename } from 'node:path';
import test from 'node:test';
import { getStyleModulePaths } from './helpers/styles.js';

test('stylesheet manifest includes every CSS module exactly once', () => {
  const moduleDirectory = new URL('../src/styles/', import.meta.url);
  const diskModules = readdirSync(moduleDirectory)
    .filter((file) => file.endsWith('.css'))
    .sort();
  const importedModules = getStyleModulePaths().map((path) => basename(path.pathname));
  assert.equal(new Set(importedModules).size, importedModules.length, 'stylesheet modules must not be imported more than once');
  assert.deepEqual([...importedModules].sort(), diskModules, 'every CSS module must be included in the central manifest');
});
test('ambient scene has a 65 percent blurred theme-tinted middle plane beneath the 2D app', async () => {
  const styles = await import('node:fs/promises');
  const css = await styles.readFile(new URL('../src/styles/11-winter-world.css', import.meta.url), 'utf8');
  assert.match(css, /\.ambient-world-canvas\{[^}]*z-index:0/);
  assert.match(css, /\.ambient-world-vignette\{[^}]*z-index:1[^}]*background:var\(--bg\)[^}]*opacity:\.65/);
  assert.match(css, /#app\{[^}]*z-index:2/);
});

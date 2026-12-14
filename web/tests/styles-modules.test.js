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

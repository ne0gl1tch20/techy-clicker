import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Chrome hides native-only resource management controls', async () => {
  const html = await read('../index.html');
  const settings = await read('../src/interactions/settings.js');
  for (const id of ['about-bootstrap-settings', 'about-resource-updates', 'downloaded-game-resources-card', 'delete-all-resources-row']) {
    assert.match(html, new RegExp('id="' + id + '"'));
    assert.match(settings, new RegExp(id));
  }
  assert.match(settings, /detectRuntimeEnvironment\([\s\S]*?platform === 'chrome'/);
});

test('Chrome full reset explains how to clear only this site data', async () => {
  const manager = await read('../src/core/extra-managers.js');
  assert.match(manager, /Reset everything in Chrome\?/);
  assert.match(manager, /Android Chrome: tap/);
  assert.match(manager, /Desktop Chrome: open Settings/);
  assert.match(manager, /location\.hostname/);
  assert.match(manager, /After clearing the site data, reopen Techy Clicker/);
});

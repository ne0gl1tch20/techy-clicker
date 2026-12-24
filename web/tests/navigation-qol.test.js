import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('successful Prestige returns the player to Home, but failed Prestige does not navigate', async () => {
  const gameplay = await read('../src/interactions/gameplay.js');
  const success = gameplay.slice(gameplay.indexOf("if (event.target.closest('#prestige-confirm-accept'))"), gameplay.indexOf("if (event.target.closest('#daily-claim'))"));
  assert.match(success, /if \(prestige\(getState\(\)\)\)/);
  assert.match(success, /persist\(\); setPage\('home'\);/);
  assert.match(success, /else toast\('Prestige requirement is no longer met'\)/);
});

test('Wish page has no More back button and Dev menu links back to Settings', async () => {
  const html = await read('../index.html');
  const wishStart = html.indexOf('<section class="wishes-screen');
  const wish = html.slice(wishStart, html.indexOf('</section>', wishStart));
  const developerStart = html.indexOf('<section class="developer-screen');
  const developer = html.slice(developerStart, html.indexOf('</section>', developerStart));
  assert.doesNotMatch(wish, /BACK TO MORE|data-nav="more"/);
  assert.match(developer, /data-nav="settings">‹ BACK TO SETTINGS/);
});

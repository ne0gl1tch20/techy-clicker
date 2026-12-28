import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Pets opens on Equipped and shows Equipped before Equip', async () => {
  const source = await readFile(new URL('../src/ui/react/pets-view.js', import.meta.url), 'utf8');
  assert.ok(source.includes("useState('equipped')"), 'Equipped is the default selected tab');
  assert.match(source, /tab\('equipped','Equipped',[\s\S]*?tab\('unequipped','Equip'/, 'tab order is Equipped, then Equip');
});

test('Wish Cards collection uses a responsive two-column CSS grid', async () => {
  const source = await readFile(new URL('../src/styles/20-pets.css', import.meta.url), 'utf8');
  assert.match(source, /\.character-collection\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);grid-auto-flow:row;/);
  assert.match(source, /\.character-collection \.character-card\{min-width:0\}/);
});

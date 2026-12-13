import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = path => readFileSync(resolve(path), 'utf8');

test('autosaves preserve the stored save-slot name and creation metadata', () => {
  const saveState = source('src/database/save-state.js');
  assert.match(saveState, /database\.transaction\(\['slots', 'appMeta'\], 'readwrite'\)/);\n  assert.match(saveState, /expectedSlotId = null/);\n  assert.match(saveState, /expectedSlotId && activeSlotId !== expectedSlotId/);
  assert.match(saveState, /slotName: existing\?\.slotName/);
  assert.match(saveState, /createdAt: existing\?\.createdAt/);
  assert.match(saveState, /await transaction\.done/);
});

test('renaming a save slot is serialized with autosaves', () => {
  const slots = source('src/database/save-slots.js');
  const rename = slots.slice(slots.indexOf('export async function renameSaveSlot'), slots.indexOf('export async function setActiveSaveSlot'));
  assert.match(rename, /database\.transaction\('slots', 'readwrite'\)/);
  assert.match(rename, /await store\.put\(save, id\)/);
  assert.match(rename, /await transaction\.done/);
});

test('resetting game progress retains the current slot identity', () => {
  const saveState = source('src/database/save-state.js');
  assert.match(saveState, /slotName: current\?\.slotName/);
  assert.match(saveState, /createdAt: current\?\.createdAt/);
});

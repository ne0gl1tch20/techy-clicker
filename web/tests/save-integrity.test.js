import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const slots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
const saveState = await readFile(new URL('../src/database/save-state.js', import.meta.url), 'utf8');
const normalization = await readFile(new URL('../src/database/save-normalization.js', import.meta.url), 'utf8');
const progression = await readFile(new URL('../src/core/progression.js', import.meta.url), 'utf8');

test('activating a save slot atomically creates it and updates the active pointer', () => {
  const activate = slots.slice(slots.indexOf('export async function setActiveSaveSlot'), slots.indexOf('export async function duplicateSaveSlot'));
  assert.match(activate, /transaction\(\['slots', 'appMeta'\], 'readwrite'\)/);
  assert.match(activate, /await slots\.get\(id\)/);
  assert.match(activate, /await slots\.put\([\s\S]*?id\)/);
  assert.match(activate, /metadata\.put\(id, 'activeSlotId'\)/);
  assert.match(activate, /await transaction\.done/);
});

test('listing save slots reads records and active pointer from one readonly snapshot', () => {
  const list = slots.slice(slots.indexOf('export async function listSaveSlots'), slots.indexOf('export async function createSaveSlot'));
  assert.ok(list.includes("database.transaction(['slots', 'appMeta'], 'readonly')"));
  assert.ok(list.includes('slotStore.getAllKeys()'));
  assert.ok(list.includes('slotStore.getAll()'));
  assert.ok(list.includes("metadata.get('activeSlotId')"));
  assert.ok(list.includes('await transaction.done'));
  assert.ok(!list.includes("database.get('slots'"));
});


test('creating a save slot enforces uniqueness inside one transaction', () => {
  const create = slots.slice(slots.indexOf('export async function createSaveSlot'), slots.indexOf('export async function renameSaveSlot'));
  assert.ok(create.includes("database.transaction('slots', 'readwrite')"));
  assert.ok(create.includes('await slots.add({'));
  assert.ok(create.includes('await transaction.done'));
  assert.ok(!create.includes("database.get('slots', id)"));
});

test('duplicating a save slot reads the source and inserts its copy in one transaction', () => {
  const duplicate = slots.slice(slots.indexOf('export async function duplicateSaveSlot'), slots.indexOf('export async function deleteSaveSlot'));
  assert.ok(duplicate.includes("database.transaction('slots', 'readwrite')"));
  assert.ok(duplicate.includes('const save = await slots.get(id)'));
  assert.ok(duplicate.includes('await slots.add({'));
  assert.ok(duplicate.includes('await transaction.done'));
});


test('deleting a save slot checks the active pointer and deletes within one transaction', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.match(remove, /transaction\(\['slots', 'appMeta'\], 'readwrite'\)/);
  assert.match(remove, /await metadata\.get\('activeSlotId'\)/);
  assert.match(remove, /if \(id === active\)/);
  assert.match(remove, /await slots\.delete\(id\)/);
  assert.match(remove, /await transaction\.done/);
});

test('gameplay autosaves commit the active slot payload in a single IndexedDB transaction', () => {
  const save = saveState.slice(saveState.indexOf('export async function saveGame'), saveState.indexOf('export async function resetDatabase'));
  assert.match(save, /database\.transaction\(\['slots', 'appMeta'\], 'readwrite'\)/);
  assert.match(save, /await metadata\.get\('activeSlotId'\)/);
  assert.match(save, /expectedSlotId && activeSlotId !== expectedSlotId/);
  assert.match(save, /await slots\.put\([\s\S]*?activeSlotId\)/);
  assert.match(save, /await transaction\.done/);
});

test('save normalization preserves independent Save Rank and Slot Progression records', () => {
  assert.match(normalization, /merged\.saveRank = normalizeSaveRank\(merged\.saveRank\)/);
  assert.match(normalization, /merged\.slotProgression = normalizeSaveSlotProgression\(merged\.slotProgression\)/);
  assert.match(progression, /export function normalizeSaveRank/);
  assert.match(progression, /export function normalizeSaveSlotProgression/);
});

test('resetting a slot atomically backs up and resets the active slot while clearing events', () => {
  const reset = saveState.slice(saveState.indexOf('export async function resetDatabase'));
  assert.ok(reset.includes("database.transaction(['slots', 'appMeta', 'backups', 'events'], 'readwrite')"));
  assert.ok(reset.includes("await metadata.get('activeSlotId')"));
  assert.ok(reset.includes("await slots.get(activeSlotId)"));
  assert.ok(reset.includes("await backups.add({"));
  assert.ok(reset.includes("reason: 'before-reset'"));
  assert.ok(reset.includes("save: structuredClone(current)"));
  assert.ok(reset.includes("await slots.put({"));
  assert.ok(reset.includes("await events.clear()"));
  assert.ok(reset.includes("await transaction.done"));
});


test('importing a save atomically backs up and replaces the slot in one transaction', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function getActiveSaveSlotId'));
  assert.ok(imported.includes("database.transaction(['slots', 'backups'], 'readwrite')"));
  assert.ok(imported.includes("const current = await slots.get(id)"));
  assert.ok(imported.includes("await backups.add({ slotId: id, reason: 'before-import'"));
  assert.ok(imported.includes("await slots.put({"));
  assert.ok(imported.includes("await tx.done"));
  assert.ok(!imported.includes("database.add('backups'"));
});


test('loading and migrating a save keeps the active pointer, payload read and migration write in one transaction', () => {
  const load = saveState.slice(saveState.indexOf('export async function loadSave'), saveState.indexOf('export async function saveGame'));
  assert.match(load, /database\.transaction\(\['slots', 'appMeta', 'state'\], 'readwrite'\)/);
  assert.match(load, /await metadata\.get\('activeSlotId'\)/);
  assert.match(load, /await slots\.get\(activeSlotId\)/);
  assert.match(load, /await slots\.put\(merged, activeSlotId\)/);
  assert.match(load, /await transaction\.done/);
});

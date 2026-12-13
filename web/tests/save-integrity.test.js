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


test('backup restoration atomically snapshots the current save and restores a validated backup', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function listSaveBackups'));
  assert.ok(restore.includes("database.transaction(['slots', 'backups'], 'readwrite')"));
  assert.ok(restore.includes("await backups.get(backupId)"));
  assert.ok(restore.includes("backup.slotId !== slotId"));
  assert.ok(restore.includes("reason: 'before-restore'"));
  assert.ok(restore.includes("await slots.put({"));
  assert.ok(restore.includes("await tx.done"));
});

test('backup listing uses a consistent snapshot and pruning is transactional per slot', () => {
  const listing = slots.slice(slots.indexOf('export async function listSaveBackups'), slots.indexOf('export async function pruneSaveBackups'));
  const prune = slots.slice(slots.indexOf('export async function pruneSaveBackups'), slots.indexOf('export async function getActiveSaveSlotId'));
  assert.ok(listing.includes("database.transaction('backups', 'readonly')"));
  assert.ok(listing.includes('await tx.done'));
  assert.ok(prune.includes("database.transaction('backups', 'readwrite')"));
  assert.ok(prune.includes('await store.delete(item.id)'));
  assert.ok(prune.includes('await tx.done'));
});

test('save export reads one readonly snapshot and emits a versioned normalized envelope', () => {
  const exportBlock = slots.slice(slots.indexOf('export async function exportSaveSlot'), slots.indexOf('export async function importSaveSlot'));
  assert.ok(exportBlock.includes("database.transaction('slots', 'readonly')"));
  assert.ok(exportBlock.includes('await tx.done'));
  assert.ok(exportBlock.includes("schemaVersion: 2"));
  assert.ok(exportBlock.includes('normalizeSaveData(save)'));
});

test('save import rejects malformed and future schemas before opening a write transaction', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(imported.includes("JSON.parse(json)"));
  assert.ok(imported.includes('parsed.schemaVersion > 2'));
  assert.ok(imported.includes('rawSave.generatorCounts.some'));
  assert.ok(imported.indexOf('parsed.schemaVersion > 2') < imported.indexOf("database.transaction(['slots', 'backups'], 'readwrite')"));
  assert.ok(imported.includes('normalizeSaveData(rawSave)'));
});

test('recovery paths validate backup payloads and keep backup plus replacement in one transaction', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function listSaveBackups'));
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(restore.includes('tx.abort()'));
  assert.ok(restore.includes('backup.save.generatorCounts'));
  assert.ok(restore.includes("reason: 'before-restore'"));
  assert.ok(imported.includes("reason: 'before-import'"));
  assert.ok(imported.includes('await tx.done'));
});


test('deleting a save slot removes its backup history atomically', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.ok(remove.includes("database.transaction(['slots', 'appMeta', 'backups'], 'readwrite')"));
  assert.ok(remove.includes("transaction.objectStore('backups')"));
  assert.ok(remove.includes('await backups.getAll()'));
  assert.ok(remove.includes('if (backup.slotId === id) await backups.delete(backup.id)'));
  assert.ok(remove.indexOf('await backups.delete(backup.id)') < remove.indexOf('await slots.delete(id)'));
  assert.ok(remove.includes('await transaction.done'));
});

test('slot deletion aborts without touching slot or backup records when active-slot guards reject it', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.ok(remove.includes('if (keys.length <= 1)'));
  assert.ok(remove.includes('if (id === active)'));
  assert.ok(remove.includes('transaction.abort()'));
  assert.ok(remove.includes('try { await transaction.done; } catch {}'));
  assert.ok(remove.includes("database.transaction(['slots', 'appMeta', 'backups'], 'readwrite')"));
});

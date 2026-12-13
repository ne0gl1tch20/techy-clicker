import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const connection = await readFile(new URL('../src/database/connection.js', import.meta.url), 'utf8');
const slots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
const saveState = await readFile(new URL('../src/database/save-state.js', import.meta.url), 'utf8');

test('database schema version advances for backup indexes', () => {
  assert.match(connection, /const DB_VERSION = 6/);
});

test('database open is cached as a promise to prevent duplicate connections', () => {
  assert.match(connection, /let databasePromise/);
  assert.match(connection, /if \(!databasePromise\)/);
  assert.match(connection, /databasePromise = cached/);
});

test('failed database opens clear the cached promise so a later attempt can retry', () => {
  assert.match(connection, /cached = pending\.catch\(error =>/);
  assert.match(connection, /if \(databasePromise === cached\) databasePromise = undefined/);
  assert.match(connection, /throw error/);
});

test('upgrade creates every required application object store', () => {
  for (const store of ['state', 'settings', 'events', 'slots', 'appMeta', 'backups', 'musicTracks', 'musicPlaylists']) {
    assert.ok(connection.includes("contains('" + store + "')"), store + ' store is guarded');
    assert.ok(connection.includes("createObjectStore('" + store + "'"), store + ' store is created');
  }
});

test('backup slot index is created without uniqueness constraints', () => {
  assert.match(connection, /createIndex\('slotId', 'slotId', \{ unique: false \}\)/);
});

test('backup creation-time index is created without uniqueness constraints', () => {
  assert.match(connection, /createIndex\('createdAt', 'createdAt', \{ unique: false \}\)/);
});

test('existing backup records are preserved while indexes are added during upgrade', () => {
  const upgrade = connection.slice(connection.indexOf('upgrade(database'), connection.indexOf('blocking()'));
  assert.ok(upgrade.includes("transaction.objectStore('backups')"));
  assert.ok(upgrade.includes("backupStore.createIndex('slotId'"));
  assert.ok(!upgrade.includes("backupStore.clear()"));
  assert.ok(!upgrade.includes("backupStore.delete("));
});

test('a blocked upgrade releases the cached connection so another tab can proceed', () => {
  const blocking = connection.slice(connection.indexOf('blocking()'), connection.indexOf('terminated()'));
  assert.ok(blocking.includes('const stale = cached'));
  assert.ok(blocking.includes('databasePromise = undefined'));
  assert.ok(blocking.includes('connection.close()'));
});

test('terminated database connections invalidate the local cache', () => {
  assert.ok(connection.includes("terminated() {\n        if (databasePromise === cached) databasePromise = undefined"));
});

test('closeDatabase clears the cache before awaiting the connection', () => {
  const close = connection.slice(connection.indexOf('export async function closeDatabase'));
  assert.ok(close.indexOf('databasePromise = undefined') < close.indexOf('await pending'));
  assert.ok(close.includes('connection.close()'));
});

test('closeDatabase safely handles a rejected or interrupted open promise', () => {
  const close = connection.slice(connection.indexOf('export async function closeDatabase'));
  assert.ok(close.includes('try {'));
  assert.ok(close.includes('catch {'));
  assert.ok(close.includes('no live connection to close'));
});

test('legacy save migration remains part of the upgrade transaction', () => {
  assert.ok(connection.includes('if (oldVersion < 3)'));
  assert.ok(connection.includes("transaction.objectStore('state').get('current')"));
  assert.ok(connection.includes("transaction.objectStore('slots').put(legacy.result, 'slot-1')"));
});

test('first database initialization still creates the default active slot pointer', () => {
  assert.ok(connection.includes("meta.get('activeSlotId')"));
  assert.ok(connection.includes("meta.put('slot-1', 'activeSlotId')"));
});

test('slot-scoped backup lookup uses the slotId index with a safe fallback', () => {
  const helper = slots.slice(slots.indexOf('async function getBackupsForSlot'), slots.indexOf('async function trimSlotBackups'));
  assert.ok(helper.includes("backups.index('slotId').getAll(slotId)"));
  assert.ok(helper.includes('(await backups.getAll()).filter'));
});

test('backup retention uses the slotId index instead of scanning every slot', () => {
  const helper = slots.slice(slots.indexOf('async function trimSlotBackups'), slots.indexOf('export async function listSaveSlots'));
  assert.ok(helper.includes('getBackupsForSlot(backups, slotId)'));
});

test('deleting one slot retrieves only its backup records through the index', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.ok(remove.includes('getBackupsForSlot(backups, id)'));
  assert.ok(!remove.includes('backups.getAll()'));
});

test('filtered backup listing uses indexed retrieval', () => {
  const listing = slots.slice(slots.indexOf('export async function listSaveBackups'), slots.indexOf('export async function pruneSaveBackups'));
  assert.ok(listing.includes('slotId ? await getBackupsForSlot(store, slotId) : await getAllBackupsNewestFirst(store)'));
});

test('filtered backup pruning uses indexed retrieval', () => {
  const prune = slots.slice(slots.indexOf('export async function pruneSaveBackups'), slots.indexOf('export async function getActiveSaveSlotId'));
  assert.ok(prune.includes('slotId ? await getBackupsForSlot(store, slotId) : await getAllBackupsNewestFirst(store)'));
});

test('reset backup retention uses the slotId index with a fallback for older test stores', () => {
  const helper = saveState.slice(saveState.indexOf('async function trimResetBackups'), saveState.indexOf('export async function loadSave'));
  assert.ok(helper.includes("backups.index('slotId').getAll(slotId)"));
  assert.ok(helper.includes('(await backups.getAll()).filter'));
});


test('blocked database opens report the competing tab versions', () => {
  const blocked = connection.slice(connection.indexOf('blocked(currentVersion'), connection.indexOf('blocking()'));
  assert.ok(blocked.includes('console.warn'));
  assert.ok(blocked.includes('currentVersion'));
  assert.ok(blocked.includes('blockedVersion'));
});

test('global backup listing uses the createdAt index for newest-first order', () => {
  assert.ok(slots.includes("backups.index('createdAt')"));
  assert.ok(slots.includes('return (await index.getAll()).reverse()'));
  const listing = slots.slice(slots.indexOf('export async function listSaveBackups'), slots.indexOf('export async function pruneSaveBackups'));
  assert.ok(listing.includes('getAllBackupsNewestFirst(store)'));
});

test('global backup pruning consumes the indexed newest-first sequence', () => {
  const prune = slots.slice(slots.indexOf('export async function pruneSaveBackups'), slots.indexOf('export async function getActiveSaveSlotId'));
  assert.ok(prune.includes('getAllBackupsNewestFirst(store)'));
  assert.ok(prune.includes('if (slotId) group.sort'));
});

test('backup ordering index has a deterministic primary-key tie break when reversed', () => {
  const helper = slots.slice(slots.indexOf('async function getAllBackupsNewestFirst'), slots.indexOf('async function trimSlotBackups'));
  assert.ok(helper.includes("backups.index('createdAt')"));
  assert.ok(helper.includes('.reverse()'));
  assert.ok(helper.includes('return (await backups.getAll())'));
  assert.ok(helper.includes('.sort(compareBackupsNewestFirst)'));
});


test('global backup index checks coverage before using indexed results', () => {
  const helper = slots.slice(slots.indexOf('async function getAllBackupsNewestFirst'), slots.indexOf('async function trimSlotBackups'));
  assert.ok(helper.includes('index.count()'));
  assert.ok(helper.includes('backups.count()'));
  assert.ok(helper.includes('indexedCount === totalCount'));
});

test('legacy backups without createdAt remain visible through the object-store fallback', () => {
  const helper = slots.slice(slots.indexOf('async function getAllBackupsNewestFirst'), slots.indexOf('async function trimSlotBackups'));
  assert.ok(helper.includes('return (await backups.getAll())'));
  assert.ok(helper.includes('Legacy records without createdAt'));
});


test('global backup index fast path rejects malformed timestamps and falls back safely', () => {
  const helper = slots.slice(slots.indexOf('async function getAllBackupsNewestFirst'), slots.indexOf('async function trimSlotBackups'));
  assert.ok(helper.includes("typeof item.createdAt === 'number'"));
  assert.ok(helper.includes('Number.isFinite(item.createdAt) && item.createdAt >= 0'));
  assert.ok(helper.includes('.sort(compareBackupsNewestFirst)'));
});

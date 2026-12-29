import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

await import('fake-indexeddb/auto');

const { db, closeDatabase } = await import('../src/database/connection.js');
const slots = await import('../src/database/save-slots.js');
const saveState = await import('../src/database/save-state.js');
const { readPlatformSaveSlots, writePlatformSaveSlots, initializePlatformSaveStorage, syncPlatformSaveSlotsFromIndexedDb, resetTestSaveStorage } = await import('../src/core/save-storage.js');
const { DEFAULT_SAVE } = await import('../src/data/game-data.js');

const DB_NAME = 'techy-clicker-local';
const baseSave = (overrides = {}) => ({ ...structuredClone(DEFAULT_SAVE), ...overrides });

async function createVersionFiveDatabase() {
  await closeDatabase();
  let backupId;
  await new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 5);
    request.onupgradeneeded = () => {
      const database = request.result;
      database.createObjectStore('state');
      database.createObjectStore('settings');
      database.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
      database.createObjectStore('slots');
      database.createObjectStore('appMeta');
      database.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
      database.createObjectStore('musicTracks', { keyPath: 'id' });
      database.createObjectStore('musicPlaylists', { keyPath: 'id' });
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const tx = database.transaction(['backups', 'appMeta'], 'readwrite');
      const add = tx.objectStore('backups').add({
        slotId: 'slot-1',
        reason: 'legacy-v5',
        createdAt: 123,
        save: baseSave({ points: 77 })
      });
      tx.objectStore('appMeta').put('slot-1', 'activeSlotId');
      add.onsuccess = () => { backupId = add.result; };
      tx.oncomplete = () => { database.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Could not seed version-five database.'));
    };
  });
  return backupId;
}

const legacyBackupId = await createVersionFiveDatabase();
const upgradedDatabase = await db();

async function fresh() {
  await closeDatabase();
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The test database could not be reset because a connection remained open.'));
  });
  const database = await db();
  const transaction = database.transaction(['slots', 'appMeta'], 'readwrite');
  transaction.objectStore('slots').put({
    ...structuredClone(DEFAULT_SAVE),
    slotName: 'Slot 1',
    saveRevision: 0,
    createdAt: Date.now(),
    lastSeen: Date.now()
  }, 'slot-1');
  transaction.objectStore('appMeta').put('slot-1', 'activeSlotId');
  await transaction.done;
  return database;
}

async function withStoreMethodFailure(storeName, method, operation) {
  const prototype = globalThis.IDBObjectStore.prototype;
  const original = prototype[method];
  prototype[method] = function (...args) {
    if (this.name === storeName) throw new DOMException('Injected IndexedDB write failure.', 'DataError');
    return original.apply(this, args);
  };
  try {
    return await operation();
  } finally {
    prototype[method] = original;
  }
}

async function addBackup(slotId, save = baseSave(), createdAt = Date.now(), reason = 'runtime-test') {
  const database = await db();
  return database.add('backups', { slotId, reason, createdAt, save: structuredClone(save) });
}

async function getSlot(id = 'slot-1') {
  return (await db()).get('slots', id);
}

test('real IndexedDB v5 to v6 upgrade preserves backup data and creates indexes', async () => {
  assert.equal(upgradedDatabase.version, 6);
  const backup = await upgradedDatabase.get('backups', legacyBackupId);
  assert.equal(backup.reason, 'legacy-v5');
  assert.equal(backup.save.points, 77);
  const store = upgradedDatabase.transaction('backups', 'readonly').objectStore('backups');
  assert.ok(store.indexNames.contains('slotId'));
  assert.ok(store.indexNames.contains('createdAt'));
  assert.equal(await upgradedDatabase.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('createSaveSlot enforces unique IDs and bounds the slot name', async () => {
  await fresh();
  const id = await slots.createSaveSlot('  ' + 'A'.repeat(60) + '  ', 'slot-custom');
  assert.equal((await getSlot(id)).slotName.length, 32);
  await assert.rejects(() => slots.createSaveSlot('Duplicate', id), /already exists/);
  await assert.rejects(() => slots.createSaveSlot('Invalid', ''), /valid save slot ID/);
});

test('first-launch slot creation waits for the player to choose an active slot before platform sync', async () => {
  const database = await fresh();
  resetTestSaveStorage();
  await database.delete('appMeta', 'activeSlotId');
  const id = await slots.createSaveSlot('My New Slot', 'slot-new');
  assert.equal((await getSlot(id)).slotName, 'My New Slot');
  assert.equal(await database.get('appMeta', 'activeSlotId'), undefined);
  assert.equal(await readPlatformSaveSlots(), null);
  await slots.setActiveSaveSlot(id);
  const platform = await readPlatformSaveSlots();
  assert.equal(platform.activeSlotId, id);
  assert.deepEqual(platform.slots.map(slot => slot.id).sort(), ['slot-1', id].sort());
});

test('renameSaveSlot trims and bounds names and rejects missing slots', async () => {
  await fresh();
  await slots.renameSaveSlot('slot-1', '  ' + 'R'.repeat(60) + '  ');
  assert.equal((await getSlot()).slotName.length, 32);
  await assert.rejects(() => slots.renameSaveSlot('slot-missing', 'Name'), /not found/);
  assert.equal((await getSlot()).slotName.length, 32);
});

test('setActiveSaveSlot creates a missing slot and commits its pointer atomically', async () => {
  const database = await fresh();
  await slots.setActiveSaveSlot('slot-2');
  assert.ok(await database.get('slots', 'slot-2'));
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-2');
});

test('duplicateSaveSlot copies gameplay progress without changing the source', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 456, gems: 12 }), 'slot-1');
  const duplicateId = await slots.duplicateSaveSlot('slot-1', '  My Copy  ');
  const duplicate = await database.get('slots', duplicateId);
  assert.equal(duplicate.points, 456);
  assert.equal(duplicate.gems, 12);
  assert.equal(duplicate.slotName, 'My Copy');
  assert.notEqual(duplicate.createdAt, (await getSlot()).createdAt);
  assert.equal((await getSlot()).points, 456);
});

test('deleteSaveSlot protects the final remaining slot', async () => {
  const database = await fresh();
  await assert.rejects(() => slots.deleteSaveSlot('slot-1'), /At least one save slot/);
  await database.put('appMeta', 'slot-ghost', 'activeSlotId');
  await assert.rejects(() => slots.deleteSaveSlot('slot-1'), /At least one save slot/);
  assert.ok(await getSlot());
});

test('deleteSaveSlot rejects the active slot when another slot remains', async () => {
  await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await assert.rejects(() => slots.deleteSaveSlot('slot-1'), /Switch to another slot/);
  assert.ok(await getSlot());
});

test('deleting an inactive slot cascades only that slot backup history', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const keepId = await addBackup('slot-1', baseSave({ points: 1 }), 10);
  await addBackup('slot-2', baseSave({ points: 2 }), 20);
  await slots.deleteSaveSlot('slot-2');
  assert.equal(await database.get('slots', 'slot-2'), undefined);
  assert.deepEqual((await slots.listSaveBackups('slot-2')), []);
  assert.equal((await slots.listSaveBackups('slot-1'))[0].id, keepId);
});

test('deleting a nonexistent slot leaves unrelated and orphan backup records untouched', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-ghost', baseSave(), 50);
  await assert.rejects(() => slots.deleteSaveSlot('slot-ghost'), /not found/);
  assert.ok(await database.get('backups', backupId));
});

test('deleteAllSaveSlots clears slots, backups, events and legacy state in one reset', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await addBackup('slot-1');
  await database.add('events', { type: 'test', createdAt: 1 });
  await database.put('state', baseSave({ points: 999 }), 'current');
  await slots.setActiveSaveSlot('slot-2');
  await slots.deleteAllSaveSlots();
  assert.deepEqual(await database.getAllKeys('slots'), ['slot-1']);
  assert.equal(await database.count('backups'), 0);
  assert.equal(await database.count('events'), 0);
  assert.equal(await database.get('state', 'current'), undefined);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('exportSaveSlot emits a normalized version-two envelope', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 1234 }), 'slot-1');
  const envelope = JSON.parse(await slots.exportSaveSlot('slot-1'));
  assert.equal(envelope.format, 'techy-clicker-save');
  assert.equal(envelope.schemaVersion, 2);
  assert.equal(envelope.save.points, 1234);
  assert.equal(envelope.save.version, 18);
});

test('importSaveSlot atomically backs up the old save and preserves slot identity', async () => {
  const database = await fresh();
  await database.put('slots', { ...baseSave({ points: 10 }), slotName: 'My Slot', createdAt: 111 }, 'slot-1');
  const envelope = JSON.stringify({
    format: 'techy-clicker-save',
    schemaVersion: 2,
    save: baseSave({ points: 900 })
  });
  await slots.importSaveSlot('slot-1', envelope);
  const imported = await getSlot();
  assert.equal(imported.points, 900);
  assert.equal(imported.slotName, 'My Slot');
  assert.equal(imported.createdAt, 111);
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 1);
  assert.equal(backups[0].reason, 'before-import');
  assert.equal(backups[0].save.points, 10);
  assert.equal(await database.count('backups'), 1);
});

test('importSaveSlot still accepts valid legacy raw-save JSON', async () => {
  await fresh();
  await slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 321 })));
  assert.equal((await getSlot()).points, 321);
});

test('invalid JSON import leaves the existing slot untouched', async () => {
  await fresh();
  const before = await getSlot();
  await assert.rejects(() => slots.importSaveSlot('slot-1', '{broken'), /valid JSON/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await (await db()).count('backups'), 0);
});

test('unknown save envelopes and future schemas are rejected before writes', async () => {
  await fresh();
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify({ format: 'other-save', save: baseSave() })), /not a Techy Clicker save/);
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify({ format: 'techy-clicker-save', schemaVersion: 99, save: baseSave() })), /newer or unsupported/);
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
  assert.equal(await (await db()).count('backups'), 0);
});

test('negative points and invalid generator counts are rejected during import', async () => {
  await fresh();
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: -1 }))), /valid Techy Clicker save/);
  const invalidCounts = baseSave();
  invalidCounts.generatorCounts[0] = -4;
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(invalidCounts)), /valid Techy Clicker save/);
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
});

test('restoreSaveBackup restores a valid backup and snapshots the current save', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 50 }), 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ points: 15 }), 100, 'manual');
  await slots.restoreSaveBackup('slot-1', backupId);
  assert.equal((await getSlot()).points, 15);
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 2);
  assert.ok(backups.some(item => item.reason === 'before-restore' && item.save.points === 50));
  assert.ok(backups.some(item => item.reason === 'manual' && item.save.points === 15));
});

test('restoreSaveBackup rejects a backup belonging to another slot without mutation', async () => {
  await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await slots.setActiveSaveSlot('slot-1');
  const backupId = await addBackup('slot-2', baseSave({ points: 700 }), 100);
  const before = await getSlot();
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /missing, damaged or belongs/);
  assert.deepEqual(await getSlot(), before);
});

test('restoreSaveBackup rejects malformed backup payloads without mutation', async () => {
  const database = await fresh();
  const backupId = await database.add('backups', {
    slotId: 'slot-1',
    createdAt: 1,
    save: { points: 5, generatorCounts: [1, -2] }
  });
  const before = await getSlot();
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /missing, damaged or belongs/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 1);
});

test('backup listing is newest-first and filters by slot', async () => {
  await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const first = await addBackup('slot-1', baseSave(), 10);
  const second = await addBackup('slot-1', baseSave(), 20);
  await addBackup('slot-2', baseSave(), 30);
  const backups = await slots.listSaveBackups('slot-1');
  assert.deepEqual(backups.map(item => item.id), [second, first]);
  assert.equal((await slots.listSaveBackups()).length, 3);
});

test('pruneSaveBackups keeps the newest requested count independently per slot', async () => {
  await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  for (let i = 1; i <= 4; i++) {
    await addBackup('slot-1', baseSave({ points: i }), i);
    await addBackup('slot-2', baseSave({ points: i }), i);
  }
  const removed = await slots.pruneSaveBackups({ keep: 2 });
  assert.equal(removed, 4);
  assert.deepEqual((await slots.listSaveBackups('slot-1')).map(item => item.save.points), [4, 3]);
  assert.deepEqual((await slots.listSaveBackups('slot-2')).map(item => item.save.points), [4, 3]);
});

test('import backup retention is capped at twenty entries per slot', async () => {
  await fresh();
  for (let i = 0; i < 21; i++) await addBackup('slot-1', baseSave({ points: i }), i);
  await slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 500 })));
  assert.equal((await slots.listSaveBackups('slot-1')).length, 20);
});

test('restore backup retention is capped at twenty entries per slot', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 1 }), 100);
  for (let i = 0; i < 20; i++) await addBackup('slot-1', baseSave({ points: i + 10 }), i);
  await slots.restoreSaveBackup('slot-1', backupId);
  assert.equal((await slots.listSaveBackups('slot-1')).length, 20);
});

test('reset backup retention is capped at twenty entries per slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 800 }), 'slot-1');
  for (let i = 0; i < 20; i++) await addBackup('slot-1', baseSave({ points: i }), i);
  await saveState.resetDatabase();
  assert.equal((await slots.listSaveBackups('slot-1')).length, 20);
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
});

test('stale autosaves cannot write into a different active slot', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await slots.setActiveSaveSlot('slot-2');
  await slots.setActiveSaveSlot('slot-1');
  const before = await getSlot('slot-1');
  await assert.rejects(() => saveState.saveGame(baseSave({ points: 999 }), 'slot-2'), /slot changed/);
  assert.deepEqual(await getSlot('slot-1'), before);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('closeDatabase releases the connection and reopening preserves saved data', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 654 }), 'slot-1');
  await closeDatabase();
  const reopened = await db();
  assert.equal(reopened.version, 6);
  assert.equal((await reopened.get('slots', 'slot-1')).points, 654);
});


test('exportSaveBackup emits a versioned portable backup envelope', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 777 }), 1234, 'manual');
  const envelope = JSON.parse(await slots.exportSaveBackup('slot-1', backupId));
  assert.equal(envelope.format, 'techy-clicker-backup');
  assert.equal(envelope.schemaVersion, 1);
  assert.equal(envelope.backup.reason, 'manual');
  assert.equal(envelope.backup.createdAt, 1234);
  assert.equal(envelope.backup.save.points, 777);
});

test('exportSaveBackup rejects missing and cross-slot backup IDs', async () => {
  await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const backupId = await addBackup('slot-2', baseSave({ points: 20 }), 10);
  await assert.rejects(() => slots.exportSaveBackup('slot-1', backupId), /missing, damaged or belongs/);
  await assert.rejects(() => slots.exportSaveBackup('slot-1', 9999), /missing, damaged or belongs/);
});

test('importSaveBackup adds a recovery copy without replacing live slot progress', async () => {
  await fresh();
  const database = await db();
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  const sourceId = await addBackup('slot-1', baseSave({ points: 45 }), 456, 'manual');
  const envelope = await slots.exportSaveBackup('slot-1', sourceId);
  const importedId = await slots.importSaveBackup('slot-1', envelope);
  assert.equal((await getSlot()).points, 100);
  const imported = await database.get('backups', importedId);
  assert.equal(imported.slotId, 'slot-1');
  assert.equal(imported.reason, 'imported');
  assert.equal(imported.sourceReason, 'manual');
  assert.equal(imported.sourceCreatedAt, 456);
  assert.equal(imported.save.points, 45);
});

test('importSaveBackup rejects invalid JSON and unknown file formats', async () => {
  await fresh();
  await assert.rejects(() => slots.importSaveBackup('slot-1', '{broken'), /valid JSON/);
  await assert.rejects(() => slots.importSaveBackup('slot-1', JSON.stringify({ format: 'other' })), /not a Techy Clicker backup/);
  assert.equal(await (await db()).count('backups'), 0);
});

test('importSaveBackup rejects unsupported backup schema versions', async () => {
  await fresh();
  await assert.rejects(() => slots.importSaveBackup('slot-1', JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 99,
    backup: { save: baseSave() }
  })), /unsupported format version/);
  assert.equal(await (await db()).count('backups'), 0);
});

test('importSaveBackup rejects malformed and negative backup payloads', async () => {
  await fresh();
  await assert.rejects(() => slots.importSaveBackup('slot-1', JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { save: { points: -1, generatorCounts: [0] } }
  })), /valid save backup/);
  assert.equal(await (await db()).count('backups'), 0);
});

test('deleteSaveBackup removes only the selected backup from its owning slot', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const first = await addBackup('slot-1', baseSave(), 10);
  const second = await addBackup('slot-2', baseSave(), 20);
  await slots.deleteSaveBackup('slot-2', second);
  assert.equal(await database.get('backups', second), undefined);
  assert.ok(await database.get('backups', first));
});

test('deleteSaveBackup rejects cross-slot and missing IDs without deleting records', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const backupId = await addBackup('slot-2', baseSave(), 10);
  await assert.rejects(() => slots.deleteSaveBackup('slot-1', backupId), /does not exist in the selected save slot/);
  assert.ok(await database.get('backups', backupId));
  await assert.rejects(() => slots.deleteSaveBackup('slot-1', 9999), /does not exist in the selected save slot/);
});

test('importSaveBackup applies the same twenty-entry retention limit', async () => {
  await fresh();
  for (let i = 0; i < 20; i++) await addBackup('slot-1', baseSave({ points: i }), i);
  const source = JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 50, save: baseSave({ points: 999 }) }
  });
  await slots.importSaveBackup('slot-1', source);
  assert.equal((await slots.listSaveBackups('slot-1')).length, 20);
  assert.equal((await slots.listSaveBackups('slot-1'))[0].save.points, 999);
});

test('an imported backup can be restored through the normal recovery transaction', async () => {
  await fresh();
  const source = JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 50, save: baseSave({ points: 321 }) }
  });
  const backupId = await slots.importSaveBackup('slot-1', source);
  await slots.restoreSaveBackup('slot-1', backupId);
  assert.equal((await getSlot()).points, 321);
  assert.ok((await slots.listSaveBackups('slot-1')).some(item => item.reason === 'before-restore'));
});

test('backup APIs reject malformed slot and backup identifiers', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveBackup('', 1), /valid save slot ID/);
  await assert.rejects(() => slots.importSaveBackup('slot-1', ''), /backup file with content/);
  await assert.rejects(() => slots.deleteSaveBackup('slot-1', 'not-a-number'), /valid backup ID/);
});


test('normalizeSaveData clamps negative and non-finite points to zero', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  assert.equal(normalizeSaveData(baseSave({ points: -5 })).points, 0);
  assert.equal(normalizeSaveData(baseSave({ points: Infinity })).points, 0);
  assert.equal(normalizeSaveData(baseSave({ points: NaN })).points, 0);
});

test('normalizeSaveData converts invalid and fractional generator counts to safe integers', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const save = baseSave();
  save.generatorCounts[0] = 2.9;
  save.generatorCounts[1] = Infinity;
  save.generatorCounts[2] = -3;
  const normalized = normalizeSaveData(save);
  assert.equal(normalized.generatorCounts[0], 2);
  assert.equal(normalized.generatorCounts[1], 0);
  assert.equal(normalized.generatorCounts[2], 0);
});

test('saveGame rejects negative points without overwriting the last good save', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 321 }), 'slot-1');
  await assert.rejects(() => saveState.saveGame(baseSave({ points: -1 }), 'slot-1'), /Save data is invalid/);
  assert.equal((await getSlot()).points, 321);
});

test('saveGame rejects non-finite points before opening a write transaction', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 123 }), 'slot-1');
  await assert.rejects(() => saveState.saveGame(baseSave({ points: Infinity }), 'slot-1'), /Save data is invalid/);
  assert.equal((await getSlot()).points, 123);
  assert.equal(await database.count('backups'), 0);
});

test('saveGame rejects malformed generator counts and keeps the previous payload', async () => {
  await fresh();
  const before = await getSlot();
  const invalid = baseSave();
  invalid.generatorCounts[0] = -2;
  await assert.rejects(() => saveState.saveGame(invalid, 'slot-1'), /Save data is invalid/);
  assert.deepEqual(await getSlot(), before);
});

test('saveGame rejects non-object snapshots instead of writing a default save', async () => {
  await fresh();
  const before = await getSlot();
  await assert.rejects(() => saveState.saveGame(null, 'slot-1'), /Save data is invalid/);
  assert.deepEqual(await getSlot(), before);
});

test('saveGame persists normalized data while preserving existing slot identity', async () => {
  const database = await fresh();
  await database.put('slots', { ...baseSave({ points: 10 }), slotName: 'Primary', createdAt: 123 }, 'slot-1');
  const next = baseSave({ points: 25, slotName: 'Overwritten', createdAt: 999 });
  next.generatorCounts[0] = 2;
  await saveState.saveGame(next, 'slot-1');
  const saved = await getSlot();
  assert.equal(saved.points, 25);
  assert.equal(saved.generatorCounts[0], 2);
  assert.equal(saved.slotName, 'Primary');
  assert.equal(saved.createdAt, 123);
  assert.ok(saved.lastSeen > 0);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('loadSave repairs corrupted numeric fields and persists the repaired snapshot', async () => {
  const database = await fresh();
  const corrupt = baseSave({ points: -7 });
  corrupt.generatorCounts[0] = Infinity;
  corrupt.generatorCounts[1] = -9;
  await database.put('slots', corrupt, 'slot-1');
  const loaded = await saveState.loadSave();
  assert.equal(loaded.points, 0);
  assert.equal(loaded.generatorCounts[0], 0);
  assert.equal(loaded.generatorCounts[1], 0);
  const stored = await getSlot();
  assert.equal(stored.points, 0);
  assert.equal(stored.generatorCounts[0], 0);
});

test('loadSave migrates legacy state into the active slot and removes the old copy', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  await database.put('state', baseSave({ points: 808 }), 'current');
  const loaded = await saveState.loadSave();
  assert.equal(loaded.points, 808);
  assert.equal((await getSlot()).points, 808);
  assert.equal(await database.get('state', 'current'), undefined);
});

test('loadSave preserves distinct legacy progress when an existing slot is selected', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 99 }), 'slot-1');
  const legacy = baseSave({ points: 1 });
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSave();
  assert.equal(loaded.points, 99);
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('resetDatabase recovers a legacy-only save into a backup before resetting', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  await database.put('state', baseSave({ points: 456 }), 'current');
  await saveState.resetDatabase();
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 1);
  assert.equal(backups[0].reason, 'before-reset');
  assert.equal(backups[0].save.points, 456);
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
  assert.equal(await database.get('state', 'current'), undefined);
});

test('resetDatabase preserves slot name and creation timestamp', async () => {
  const database = await fresh();
  await database.put('slots', { ...baseSave({ points: 500 }), slotName: 'Keep Name', createdAt: 987 }, 'slot-1');
  await saveState.resetDatabase();
  const reset = await getSlot();
  assert.equal(reset.points, DEFAULT_SAVE.points);
  assert.equal(reset.slotName, 'Keep Name');
  assert.equal(reset.createdAt, 987);
});

test('resetDatabase clears every legacy state entry after saving its recovery backup', async () => {
  const database = await fresh();
  await database.put('state', baseSave({ points: 22 }), 'current');
  await database.put('state', { extra: true }, 'old-cache');
  await saveState.resetDatabase();
  assert.equal(await database.count('state'), 0);
  const resetBackup = (await slots.listSaveBackups('slot-1')).find(item => item.reason === 'before-reset');
  assert.equal(resetBackup.save.points, DEFAULT_SAVE.points);
});

test('shared payload validator rejects invalid core save structures', async () => {
  const { isValidSavePayload } = await import('../src/database/save-normalization.js');
  assert.equal(isValidSavePayload(null), false);
  assert.equal(isValidSavePayload({ points: 1, generatorCounts: [] }), false);
  assert.equal(isValidSavePayload({ points: -1, generatorCounts: [] }), false);
  assert.equal(isValidSavePayload({ points: 1, generatorCounts: [NaN] }), false);
});


test('save checksums are deterministic for identical payloads', async () => {
  const { checksumSaveData } = await import('../src/database/save-normalization.js');
  const save = baseSave({ points: 123 });
  assert.equal(checksumSaveData(save), checksumSaveData(structuredClone(save)));
  assert.match(checksumSaveData(save), /^fnv1a32:[0-9a-f]{8}$/);
});

test('save checksums detect changes to the backup payload', async () => {
  const { checksumSaveData, hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  const save = baseSave({ points: 123 });
  const checksum = checksumSaveData(save);
  assert.equal(hasValidSaveChecksum(save, checksum), true);
  assert.equal(hasValidSaveChecksum({ ...save, points: 124 }, checksum), false);
});

test('before-import backups carry a checksum over their normalized snapshot', async () => {
  const { hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  await fresh();
  const database = await db();
  await database.put('slots', baseSave({ points: 42 }), 'slot-1');
  await slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 88 })));
  const backup = (await slots.listSaveBackups('slot-1'))[0];
  assert.ok(backup.checksum);
  assert.equal(hasValidSaveChecksum(backup.save, backup.checksum), true);
});

test('before-restore backups carry a checksum over the preserved current save', async () => {
  const { hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  await fresh();
  const database = await db();
  await database.put('slots', baseSave({ points: 42 }), 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ points: 10 }), 10);
  await slots.restoreSaveBackup('slot-1', backupId);
  const beforeRestore = (await slots.listSaveBackups('slot-1')).find(item => item.reason === 'before-restore');
  assert.ok(beforeRestore?.checksum);
  assert.equal(hasValidSaveChecksum(beforeRestore.save, beforeRestore.checksum), true);
});

test('reset backups carry a checksum over the preserved save snapshot', async () => {
  const { hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  const database = await fresh();
  await database.put('slots', baseSave({ points: 700 }), 'slot-1');
  await saveState.resetDatabase();
  const backup = (await slots.listSaveBackups('slot-1'))[0];
  assert.ok(backup.checksum);
  assert.equal(hasValidSaveChecksum(backup.save, backup.checksum), true);
});

test('imported backup files carry and verify a checksum', async () => {
  const { hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  await fresh();
  const envelope = JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 10, save: baseSave({ points: 333 }) }
  });
  const backupId = await slots.importSaveBackup('slot-1', envelope);
  const backup = await (await db()).get('backups', backupId);
  assert.ok(backup.checksum);
  assert.equal(hasValidSaveChecksum(backup.save, backup.checksum), true);
});

test('exported backup envelopes include a checksum for the normalized payload', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 77 }), 10);
  const envelope = JSON.parse(await slots.exportSaveBackup('slot-1', backupId));
  const { hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  assert.equal(hasValidSaveChecksum(envelope.backup.save, envelope.backup.checksum), true);
});

test('restoreSaveBackup rejects a tampered checksummed backup without changing the slot', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 20 }), 10);
  const backup = await database.get('backups', backupId);
  backup.checksum = 'fnv1a32:00000000';
  await database.put('backups', backup);
  const before = await getSlot();
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /missing, damaged or belongs/);
  assert.deepEqual(await getSlot(), before);
});

test('exportSaveBackup rejects a tampered checksummed backup', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 20 }), 10);
  const backup = await database.get('backups', backupId);
  backup.checksum = '';
  await database.put('backups', backup);
  await assert.rejects(() => slots.exportSaveBackup('slot-1', backupId), /missing, damaged or belongs/);
});

test('importSaveBackup rejects a payload with a mismatched checksum', async () => {
  await fresh();
  const envelope = {
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 10, save: baseSave({ points: 20 }), checksum: 'fnv1a32:00000000' }
  };
  await assert.rejects(() => slots.importSaveBackup('slot-1', JSON.stringify(envelope)), /valid save backup/);
  assert.equal(await (await db()).count('backups'), 0);
});

test('legacy backups without a checksum remain restorable', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 55 }), 10);
  await slots.restoreSaveBackup('slot-1', backupId);
  assert.equal((await getSlot()).points, 55);
});

test('backup export adds a checksum without modifying legacy backup records', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 65 }), 10);
  const before = await database.get('backups', backupId);
  await slots.exportSaveBackup('slot-1', backupId);
  const after = await database.get('backups', backupId);
  assert.equal(before.checksum, undefined);
  assert.equal(after.checksum, undefined);
});


test('createSaveBackup creates a checksummed manual snapshot without changing live progress', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 987 }), 'slot-1');
  const backupId = await slots.createSaveBackup('slot-1');
  const backup = await database.get('backups', backupId);
  const { hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  assert.equal(backup.slotId, 'slot-1');
  assert.equal(backup.reason, 'manual');
  assert.equal(backup.save.points, 987);
  assert.equal(hasValidSaveChecksum(backup.save, backup.checksum), true);
  assert.equal((await getSlot()).points, 987);
});

test('createSaveBackup supports an explicit reason and normalizes the snapshot', async () => {
  const database = await fresh();
  const save = baseSave({ points: 55 });
  save.generatorCounts[0] = 3;
  await database.put('slots', save, 'slot-1');
  const backupId = await slots.createSaveBackup('slot-1', 'before-update');
  const backup = await database.get('backups', backupId);
  assert.equal(backup.reason, 'before-update');
  assert.equal(backup.save.generatorCounts[0], 3);
});

test('createSaveBackup rejects missing or invalid slots without creating a backup', async () => {
  const database = await fresh();
  await assert.rejects(() => slots.createSaveBackup('missing-slot'), /missing or contains invalid data/);
  const invalid = baseSave({ points: -1 });
  await database.put('slots', invalid, 'slot-1');
  await assert.rejects(() => slots.createSaveBackup('slot-1'), /missing or contains invalid data/);
  assert.equal(await database.count('backups'), 0);
});

test('createSaveBackup applies the per-slot backup retention limit', async () => {
  await fresh();
  for (let i = 0; i < 20; i++) await addBackup('slot-1', baseSave({ points: i }), i);
  const backupId = await slots.createSaveBackup('slot-1');
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 20);
  assert.equal(backups[0].id, backupId);
});

test('createSaveBackup and autosave serialize without producing a torn snapshot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  await Promise.all([
    slots.createSaveBackup('slot-1'),
    saveState.saveGame(baseSave({ points: 200 }), 'slot-1')
  ]);
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 1);
  assert.ok([100, 200].includes(backups[0].save.points));
  assert.equal((await getSlot()).points, 200);
});


test('delete-all advances the active revision while newly created slots begin at zero', async () => {
  await fresh();
  await slots.deleteAllSaveSlots();
  assert.ok((await getSlot()).saveRevision >= 1);
  const id = await slots.createSaveSlot('Second', 'slot-2');
  assert.equal((await getSlot(id)).saveRevision, 0);
});

test('saveGame increments and returns the committed slot revision', async () => {
  await fresh();
  const initialRevision = (await getSlot()).saveRevision;
  const first = await saveState.saveGame(baseSave({ points: 10, saveRevision: initialRevision }), 'slot-1');
  const second = await saveState.saveGame(baseSave({ points: 20, saveRevision: first }), 'slot-1');
  assert.equal(first, 1);
  assert.equal(second, 2);
  assert.ok((await getSlot()).saveRevision >= 2);
});

test('saveGame rejects a stale same-slot snapshot instead of overwriting newer progress', async () => {
  await fresh();
  const initialRevision = (await getSlot()).saveRevision;
  const stale = baseSave({ points: 10, saveRevision: initialRevision });
  await saveState.saveGame(baseSave({ points: 20, saveRevision: initialRevision }), 'slot-1');
  await assert.rejects(() => saveState.saveGame(stale, 'slot-1'), /changed in another tab/);
  assert.equal((await getSlot()).points, 20);
  assert.equal((await getSlot()).saveRevision, initialRevision + 1);
});

test('saveGame rejects a cross-tab revision conflict inside the write transaction', async () => {
  const database = await fresh();
  const loaded = await saveState.loadSave();
  const otherTab = { ...loaded, points: 999, saveRevision: loaded.saveRevision + 1 };
  await database.put('slots', otherTab, 'slot-1');
  await assert.rejects(() => saveState.saveGame({ ...loaded, points: 111 }, 'slot-1'), /changed in another tab/);
  assert.equal((await getSlot()).points, 999);
});

test('importSaveSlot advances the slot revision and ignores the external revision token', async () => {
  await fresh();
  await saveState.saveGame({ ...baseSave({ points: 10 }), saveRevision: (await getSlot()).saveRevision }, 'slot-1');
  await slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 55, saveRevision: 900 })));
  const imported = await getSlot();
  assert.equal(imported.points, 55);
  assert.equal(imported.saveRevision, 2);
});

test('restoreSaveBackup advances the active slot revision', async () => {
  await fresh();
  await saveState.saveGame(baseSave({ points: 10, saveRevision: 0 }), 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ points: 44 }), 10);
  await slots.restoreSaveBackup('slot-1', backupId);
  assert.equal((await getSlot()).points, 44);
  assert.equal((await getSlot()).saveRevision, 2);
});

test('resetDatabase advances the active slot revision to invalidate older tabs', async () => {
  await fresh();
  await saveState.saveGame(baseSave({ points: 10, saveRevision: 0 }), 'slot-1');
  await saveState.resetDatabase();
  assert.equal((await getSlot()).saveRevision, 2);
});

test('deleteAllSaveSlots advances beyond the highest previous slot revision', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await database.put('slots', baseSave({ saveRevision: 8 }), 'slot-2');
  await database.put('slots', baseSave({ saveRevision: 4 }), 'slot-1');
  await slots.deleteAllSaveSlots();
  assert.equal((await getSlot()).saveRevision, 9);
});

test('legacy migration starts a new slot revision at zero', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  await database.put('state', baseSave({ points: 88 }), 'current');
  await saveState.loadSave();
  assert.equal((await getSlot()).saveRevision, 0);
});

test('normalizing an existing outdated slot advances its revision', async () => {
  const database = await fresh();
  await database.put('slots', { ...baseSave({ points: 77, saveRevision: 5 }), version: 8 }, 'slot-1');
  await saveState.loadSave();
  const migrated = await getSlot();
  assert.equal(migrated.version, 18);
  assert.equal(migrated.saveRevision, 6);
});

test('duplicating a slot starts a fresh revision history', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ saveRevision: 12 }), 'slot-1');
  const id = await slots.duplicateSaveSlot('slot-1', 'Fresh Copy');
  assert.equal((await database.get('slots', id)).saveRevision, 0);
});

test('queued autosaves use the latest committed revision token', async () => {
  const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('let activeSaveSlotId = null'));
  assert.ok(main.includes('const expectedSlotId = activeSaveSlotId || await getActiveSaveSlotId()'));
  assert.ok(main.includes('saveRevision: Math.max(0, Math.floor(Number(state?.saveRevision) || 0))'));
  assert.ok(main.includes('state.saveRevision = revision'));
});

test('game session captures the active slot identity immediately after loading', async () => {
  const session = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
  assert.ok(session.includes('const loaded = loadSaveSession ? await loadSaveSession() : { save: await loadSave(), slotId: null }'));
  assert.ok(session.includes('setActiveSaveSlotId(loaded.slotId)'));
});

test('active-slot file imports reload the game after replacing the live save', async () => {
  const manager = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  assert.ok(manager.includes('if (id === await getActiveSaveSlotId())'));
  assert.ok(manager.includes('The game will reload to apply it.'));
  assert.ok(manager.includes('reload();'));
});


test('strict save validation accepts decimal currency strings but rejects null point values', async () => {
  const { isValidSavePayload } = await import('../src/database/save-normalization.js');
  assert.equal(isValidSavePayload(baseSave({ points: '12' })), true);
  assert.equal(isValidSavePayload(baseSave({ points: '900719925474099312345' })), true);
  assert.equal(isValidSavePayload(baseSave({ points: null })), false);
  assert.equal(isValidSavePayload(baseSave({ points: true })), false);
});

test('strict save validation rejects empty generator arrays', async () => {
  const { isValidSavePayload } = await import('../src/database/save-normalization.js');
  assert.equal(isValidSavePayload(baseSave({ generatorCounts: [] })), false);
});

test('strict save validation rejects generator arrays longer than the current game schema', async () => {
  const { isValidSavePayload } = await import('../src/database/save-normalization.js');
  assert.equal(isValidSavePayload(baseSave({ generatorCounts: [...DEFAULT_SAVE.generatorCounts, 1] })), false);
});

test('save validation accepts safe fractional legacy generator counts for normalization', async () => {
  const { isValidSavePayload } = await import('../src/database/save-normalization.js');
  const save = baseSave();
  save.generatorCounts[0] = 1.5;
  assert.equal(isValidSavePayload(save), true);
});

test('strict save validation rejects unsafe integer generator counts', async () => {
  const { isValidSavePayload } = await import('../src/database/save-normalization.js');
  const save = baseSave();
  save.generatorCounts[0] = Number.MAX_SAFE_INTEGER + 1;
  assert.equal(isValidSavePayload(save), false);
});

test('strict save validation rejects non-array generator data', async () => {
  const { isValidSavePayload } = await import('../src/database/save-normalization.js');
  assert.equal(isValidSavePayload(baseSave({ generatorCounts: {} })), false);
});

test('save normalization resets invalid revision tokens to zero', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  assert.equal(normalizeSaveData(baseSave({ saveRevision: -1 })).saveRevision, 0);
  assert.equal(normalizeSaveData(baseSave({ saveRevision: Infinity })).saveRevision, 0);
  assert.equal(normalizeSaveData(baseSave({ saveRevision: 1.5 })).saveRevision, 0);
  assert.equal(normalizeSaveData(baseSave({ saveRevision: 7 })).saveRevision, 7);
});

test('team normalization caps employees and resting entries at twelve', async () => {
  const { normalizeTeamSave } = await import('../src/database/save-normalization.js');
  const ids = Array.from({ length: 15 }, (_, index) => 'employee-' + index);
  const normalized = normalizeTeamSave({ employees: ids, resting: ids, slots: 99 });
  assert.equal(normalized.employees.length, 12);
  assert.equal(normalized.resting.length, 0);
  assert.equal(normalized.slots, 12);
});

test('team normalization removes duplicate and active employees from resting list', async () => {
  const { normalizeTeamSave } = await import('../src/database/save-normalization.js');
  const normalized = normalizeTeamSave({
    employees: ['nova', 'nova', 'luna'],
    resting: ['nova', 'luna', 'mika', 'mika'],
    slots: 2
  });
  assert.deepEqual(normalized.employees, ['nova', 'luna']);
  assert.deepEqual(normalized.resting, ['mika']);
});

test('team normalization filters invalid and excessive employee level records', async () => {
  const { normalizeTeamSave } = await import('../src/database/save-normalization.js');
  const levels = { nova: 4, luna: -1, mika: Infinity, bad: 'not-a-number' };
  const normalized = normalizeTeamSave({ levels });
  assert.deepEqual(normalized.levels, { nova: 4 });
});

test('minigame normalization clamps non-finite and unsafe counters', async () => {
  const { normalizeMinigameRecords } = await import('../src/database/save-normalization.js');
  const normalized = normalizeMinigameRecords({
    puzzle: { bestScore: Infinity, runs: Number.MAX_SAFE_INTEGER + 1 },
    arcade: { bestScore: 12, runs: 3 }
  });
  assert.deepEqual(normalized.puzzle, { bestScore: 0, runs: 0, completedStages: [], medals: {} });
  assert.equal(normalized.arcade.bestScore, 12);
  assert.equal(normalized.arcade.runs, 3);
});

test('permanent upgrade levels reject non-finite and fractional values', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const normalized = normalizeSaveData(baseSave({
    permanentClickLevel: Infinity,
    permanentIncomeLevel: 2.5,
    permanentDiscountLevel: -3
  }));
  assert.equal(normalized.permanentClickLevel, 0);
  assert.equal(normalized.permanentIncomeLevel, 0);
  assert.equal(normalized.permanentDiscountLevel, 0);
});

test('gem currency rejects non-finite values and preserves oversized legacy balances', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  assert.equal(normalizeSaveData(baseSave({ gems: Infinity })).gems, 0);
  assert.equal(normalizeSaveData(baseSave({ gems: Number.MAX_SAFE_INTEGER + 1 })).gems, '9007199254740992');
  assert.equal(normalizeSaveData(baseSave({ gems: 15 })).gems, 15);
});

test('notification history drops malformed and negative timestamps', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const normalized = normalizeSaveData(baseSave({
    notificationHistory: [
      { id: 'ok', createdAt: 100 },
      { id: 'negative', createdAt: -1 },
      { id: 'bad', createdAt: 'not-a-date' },
      null
    ]
  }));
  assert.deepEqual(normalized.notificationHistory, [{ type: 'system', createdAt: 100 }]);
});

test('exportSaveSlot refuses to disguise a corrupted save as a clean default save', async () => {
  const database = await fresh();
  const corrupt = baseSave({ points: -10 });
  await database.put('slots', corrupt, 'slot-1');
  await assert.rejects(() => slots.exportSaveSlot('slot-1'), /invalid or unsupported data and cannot be exported/);
});

test('slot listing never displays Infinity or negative point totals', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: Infinity }), 'slot-1');
  const listed = await slots.listSaveSlots({ createDefault: false });
  assert.equal(listed[0].points, 0);
  await database.put('slots', baseSave({ points: -5 }), 'slot-1');
  assert.equal((await slots.listSaveSlots({ createDefault: false }))[0].points, 0);
});

test('backup ordering remains deterministic when legacy timestamps are absent or invalid', async () => {
  const database = await fresh();
  const first = await database.add('backups', { slotId: 'slot-1', reason: 'legacy-a', save: baseSave() });
  const second = await database.add('backups', { slotId: 'slot-1', reason: 'legacy-b', createdAt: -1, save: baseSave() });
  const third = await database.add('backups', { slotId: 'slot-1', reason: 'newer', createdAt: 100, save: baseSave() });
  const listed = await slots.listSaveBackups('slot-1');
  assert.deepEqual(listed.map(item => item.id), [third, second, first]);
});

test('save import preserves arbitrary-precision decimal-string currency balances', async () => {
  await fresh();
  const valid = baseSave({ points: '900719925474099312345' });
  await slots.importSaveSlot('slot-1', JSON.stringify(valid));
  assert.equal((await getSlot()).points, '900719925474099312345');
});


test('loadSaveSession returns save data and active slot identity from one transaction', async () => {
  await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await slots.setActiveSaveSlot('slot-2');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(loaded.save.slotName, 'Second');
});

test('a slot switch after session load cannot redirect its next autosave', async () => {
  const database = await fresh();
  const loaded = await saveState.loadSaveSession();
  await slots.setActiveSaveSlot('slot-2');
  await assert.rejects(() => saveState.saveGame({ ...loaded.save, points: 999 }, loaded.slotId), /slot changed/);
  assert.equal((await database.get('slots', 'slot-2')).points, DEFAULT_SAVE.points);
  assert.equal((await database.get('slots', 'slot-1')).points, DEFAULT_SAVE.points);
});

test('loadSave remains backwards-compatible and returns only the save payload', async () => {
  await fresh();
  const loaded = await saveState.loadSave();
  assert.ok(Array.isArray(loaded.generatorCounts));
  assert.equal(loaded.slotId, undefined);
  assert.equal(loaded.save, undefined);
});

test('migration revision changes are visible to already-open tabs', async () => {
  const database = await fresh();
  const stale = await saveState.loadSaveSession();
  await database.put('slots', { ...stale.save, version: 8 }, stale.slotId);
  const migrated = await saveState.loadSaveSession();
  assert.equal(migrated.save.saveRevision, stale.save.saveRevision + 1);
  await assert.rejects(() => saveState.saveGame({ ...stale.save, points: 500 }, stale.slotId), /changed in another tab/);
});


test('global backup listing falls back when indexed timestamps contain invalid legacy values', async () => {
  const database = await fresh();
  const first = await database.add('backups', { slotId: 'slot-1', reason: 'missing-time', save: baseSave() });
  const second = await database.add('backups', { slotId: 'slot-1', reason: 'negative-time', createdAt: -1, save: baseSave() });
  const third = await database.add('backups', { slotId: 'slot-1', reason: 'valid-time', createdAt: 100, save: baseSave() });
  const listed = await slots.listSaveBackups();
  assert.deepEqual(listed.map(item => item.id), [third, second, first]);
});

test('global backup listing uses the index fast path only for numeric nonnegative timestamps', async () => {
  await fresh();
  const database = await db();
  await database.add('backups', { slotId: 'slot-1', createdAt: '100', save: baseSave() });
  const listed = await slots.listSaveBackups();
  assert.equal(listed.length, 1);
  assert.equal(typeof listed[0].createdAt, 'string');
});

test('strict save validation rejects fractional generator counts', async () => {
  const { isValidLiveSaveState } = await import('../src/database/save-normalization.js');
  const save = baseSave();
  save.generatorCounts[0] = 1.5;
  assert.equal(isValidLiveSaveState(save), false);
});



test('save import rejects a future inner payload version before opening a write transaction', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 999 });
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify({
    format: 'techy-clicker-save', schemaVersion: 2, save: future
  })), /valid Techy Clicker save/);
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
  assert.equal(await database.count('backups'), 0);
});

test('backup import rejects a future inner payload version without storing it', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 999 });
  await assert.rejects(() => slots.importSaveBackup('slot-1', JSON.stringify({
    format: 'techy-clicker-backup', schemaVersion: 1,
    backup: { reason: 'future', createdAt: 10, save: future }
  })), /valid save backup/);
  assert.equal(await database.count('backups'), 0);
});

test('legacy save payloads without an inner version remain importable', async () => {
  await fresh();
  const legacy = baseSave({ points: 321 });
  delete legacy.version;
  await slots.importSaveSlot('slot-1', JSON.stringify(legacy));
  assert.equal((await getSlot()).points, 321);
});

test('supported save payload versions are bounded by the current schema', async () => {
  const { isSupportedSavePayloadVersion, CURRENT_SAVE_VERSION } = await import('../src/database/save-normalization.js');
  assert.equal(isSupportedSavePayloadVersion(baseSave({ version: CURRENT_SAVE_VERSION })), true);
  assert.equal(isSupportedSavePayloadVersion(baseSave({ version: CURRENT_SAVE_VERSION + 1 })), false);
  assert.equal(isSupportedSavePayloadVersion(baseSave({ version: 4 })), true);
  assert.equal(isSupportedSavePayloadVersion({ points: 1, generatorCounts: [] }), true);
});


test('restoreSaveBackup refuses a stored future-version payload without changing live progress', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 777 }), 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ version: 999, points: 1 }), 10);
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /missing, damaged or belongs/);
  assert.equal((await getSlot()).points, 777);
});

test('exportSaveBackup refuses a stored future-version payload', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ version: 999, points: 1 }), 10);
  await assert.rejects(() => slots.exportSaveBackup('slot-1', backupId), /missing, damaged or belongs/);
});


test('checksum verification safely rejects cyclic or non-serializable backup payloads', async () => {
  const { checksumSaveData, hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  const cyclic = baseSave();
  cyclic.extra = cyclic;
  assert.throws(() => checksumSaveData(cyclic), /cannot be checksummed safely/);
  assert.equal(hasValidSaveChecksum(cyclic, 'fnv1a32:00000000'), false);
});

test('backup UI integrity checks cannot crash on cyclic legacy records', async () => {
  const { hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  const cyclic = baseSave();
  cyclic.extra = cyclic;
  assert.equal(hasValidSaveChecksum(cyclic, 'fnv1a32:00000000'), false);
});


test('exportSaveSlot refuses a stored future-version save without rewriting it', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 777 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => slots.exportSaveSlot('slot-1'), /invalid or unsupported data/);
  assert.equal((await getSlot()).version, 999);
  assert.equal((await getSlot()).points, 777);
});

test('createSaveBackup refuses future-version slot data instead of making a misleading recovery copy', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 777 }), 'slot-1');
  await assert.rejects(() => slots.createSaveBackup('slot-1'), /missing or contains invalid data/);
  assert.equal(await database.count('backups'), 0);
});

test('future-version backup records are classified as damaged in the recovery UI', async () => {
  const { isSupportedSavePayloadVersion } = await import('../src/database/save-normalization.js');
  assert.equal(isSupportedSavePayloadVersion(baseSave({ version: 999 })), false);
});


test('loadSaveSession preserves a future active slot and recovers supported legacy progress into a fresh slot', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 9876, saveRevision: 4 });
  await database.put('slots', future, 'slot-1');
  await database.put('state', baseSave({ version: 9, points: 123 }), 'current');
  const loaded = await saveState.loadSaveSession();
  assert.notEqual(loaded.slotId, 'slot-1');
  assert.equal(loaded.unsupportedSlotId, 'slot-1');
  assert.equal(loaded.save.points, 123);
  assert.deepEqual(await getSlot(), future);
  assert.equal(await database.get('state', 'current'), undefined);
});

test('loadSaveSession still migrates supported older save versions', async () => {
  const database = await fresh();
  const legacy = baseSave({ version: 4, points: 456 });
  await database.put('slots', legacy, 'slot-1');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.save.points, 456);
  assert.equal(loaded.save.version, 18);
  assert.equal((await getSlot()).version, 18);
});


test('saveGame refuses to overwrite a future-version slot from an older open tab', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 888, saveRevision: 0 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => saveState.saveGame(baseSave({ points: 1, saveRevision: 0 }), 'slot-1'), /updated by a newer or unsupported version/);
  assert.deepEqual(await getSlot(), future);
});


test('importSaveSlot refuses to replace a future-version target slot', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 1234 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 10 }))), /newer or unsupported save/);
  assert.deepEqual(await getSlot(), future);
  assert.equal(await database.count('backups'), 0);
});

test('restoreSaveBackup refuses to overwrite a future-version current slot', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 1234 });
  await database.put('slots', future, 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ points: 10 }), 10);
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /newer or unsupported save/);
  assert.deepEqual(await getSlot(), future);
});

test('resetDatabase refuses to downgrade a future-version save', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 1234 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => saveState.resetDatabase(), /newer or unsupported version/);
  assert.deepEqual(await getSlot(), future);
  assert.equal(await database.count('backups'), 0);
});


test('save exports include a checksum for the normalized payload', async () => {
  await fresh();
  const { checksumSaveData, hasValidSaveChecksum } = await import('../src/database/save-normalization.js');
  const envelope = JSON.parse(await slots.exportSaveSlot('slot-1'));
  assert.equal(envelope.format, 'techy-clicker-save');
  assert.equal(envelope.schemaVersion, 2);
  assert.equal(envelope.checksum, checksumSaveData(envelope.save));
  assert.equal(hasValidSaveChecksum(envelope.save, envelope.checksum), true);
});

test('save imports reject a tampered checksum before opening a write transaction', async () => {
  const database = await fresh();
  const before = await getSlot();
  const save = baseSave({ points: 444 });
  const { checksumSaveData } = await import('../src/database/save-normalization.js');
  const envelope = {
    format: 'techy-clicker-save',
    schemaVersion: 2,
    save,
    checksum: checksumSaveData(save)
  };
  envelope.save.points = 445;
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(envelope)), /valid Techy Clicker save/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 0);
});

test('save imports accept a matching checksum and retain the imported progress', async () => {
  await fresh();
  const save = baseSave({ points: 765 });
  const { checksumSaveData } = await import('../src/database/save-normalization.js');
  await slots.importSaveSlot('slot-1', JSON.stringify({
    format: 'techy-clicker-save',
    schemaVersion: 2,
    save,
    checksum: checksumSaveData(save)
  }));
  assert.equal((await getSlot()).points, 765);
});

test('save imports remain backward compatible with version-two envelopes without checksums', async () => {
  await fresh();
  await slots.importSaveSlot('slot-1', JSON.stringify({
    format: 'techy-clicker-save',
    schemaVersion: 2,
    save: baseSave({ points: 876 })
  }));
  assert.equal((await getSlot()).points, 876);
});

test('save imports reject malformed checksum types instead of ignoring them', async () => {
  await fresh();
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify({
    format: 'techy-clicker-save',
    schemaVersion: 2,
    save: baseSave({ points: 876 }),
    checksum: 42
  })), /valid Techy Clicker save/);
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
});

test('duplicateSaveSlot refuses to normalize a future-version source save', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 12345 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => slots.duplicateSaveSlot('slot-1', 'Future copy'), /newer or unsupported version/);
  assert.deepEqual(await getSlot(), future);
  assert.equal((await database.getAllKeys('slots')).length, 1);
});

test('duplicateSaveSlot leaves existing slots untouched when its source is missing', async () => {
  const database = await fresh();
  const before = await database.getAll('slots');
  await assert.rejects(() => slots.duplicateSaveSlot('missing-slot', 'Copy'), /Save slot not found/);
  assert.deepEqual(await database.getAll('slots'), before);
});

test('importSaveSlot refuses to replace a future-version target slot', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 98765, saveRevision: 7 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 1 }))), /newer or unsupported save/);
  assert.deepEqual(await getSlot(), future);
  assert.equal(await database.count('backups'), 0);
});

test('restoreSaveBackup refuses to replace a future-version target slot', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 98765, saveRevision: 7 });
  await database.put('slots', future, 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ points: 123 }), 100);
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /newer or unsupported save/);
  assert.deepEqual(await getSlot(), future);
  assert.equal(await database.count('backups'), 1);
});

test('resetDatabase refuses to erase a future-version save', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 98765, saveRevision: 7 });
  await database.put('slots', future, 'slot-1');
  await database.add('events', { type: 'keep-me', createdAt: 1 });
  await database.put('state', baseSave({ points: 321 }), 'current');
  await assert.rejects(() => saveState.resetDatabase(), /newer or unsupported version/);
  assert.deepEqual(await getSlot(), future);
  assert.equal(await database.count('backups'), 0);
  assert.equal(await database.count('events'), 1);
  assert.equal((await database.get('state', 'current')).points, 321);
});

test('importSaveBackup refuses to create orphaned backup history for a missing slot', async () => {
  const database = await fresh();
  const envelope = {
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 10, save: baseSave({ points: 321 }) }
  };
  await assert.rejects(() => slots.importSaveBackup('slot-missing', JSON.stringify(envelope)), /slot no longer exists/);
  assert.equal(await database.count('backups'), 0);
});

test('importSaveBackup stores recovery history without modifying the selected live save', async () => {
  const database = await fresh();
  const before = await getSlot();
  const backupId = await slots.importSaveBackup('slot-1', JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 10, save: baseSave({ points: 4321 }) }
  }));
  assert.equal((await getSlot()).points, before.points);
  assert.equal((await database.get('backups', backupId)).save.points, 4321);
});

test('save export checksum covers nested team and progression data', async () => {
  await fresh();
  const database = await db();
  const save = baseSave({ points: 50, team: { employees: ['nova'], resting: [], slots: 2, levels: { nova: 2 } } });
  await database.put('slots', save, 'slot-1');
  const envelope = JSON.parse(await slots.exportSaveSlot('slot-1'));
  envelope.save.team.levels.nova = 3;
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(envelope)), /valid Techy Clicker save/);
});

test('save export checksum covers generator counts as well as points', async () => {
  await fresh();
  const envelope = JSON.parse(await slots.exportSaveSlot('slot-1'));
  envelope.save.generatorCounts[0] += 1;
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(envelope)), /valid Techy Clicker save/);
});

test('failed future-version import and restore attempts do not advance save revisions', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 900, saveRevision: 12 });
  await database.put('slots', future, 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ points: 20 }), 10);
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 1 }))));
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId));
  assert.equal((await getSlot()).saveRevision, 12);
  assert.equal(await database.count('backups'), 1);
});

test('failed future-version reset leaves the legacy state untouched', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 900 });
  await database.put('slots', future, 'slot-1');
  const legacy = baseSave({ points: 100 });
  await database.put('state', legacy, 'current');
  await assert.rejects(() => saveState.resetDatabase());
  assert.deepEqual(await database.get('state', 'current'), legacy);
});


test('save revision normalization accepts only nonnegative safe integers', async () => {
  const { normalizeSaveRevision } = await import('../src/database/save-normalization.js');
  assert.equal(normalizeSaveRevision(0), 0);
  assert.equal(normalizeSaveRevision(7), 7);
  assert.equal(normalizeSaveRevision(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);
  for (const value of [-1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, 'not-a-number']) {
    assert.equal(normalizeSaveRevision(value), 0);
  }
});

test('nextSaveRevision increments safely up to the integer boundary', async () => {
  const { nextSaveRevision } = await import('../src/database/save-normalization.js');
  assert.equal(nextSaveRevision(0), 1);
  assert.equal(nextSaveRevision(7), 8);
  assert.equal(nextSaveRevision(Number.MAX_SAFE_INTEGER - 1), Number.MAX_SAFE_INTEGER);
});

test('nextSaveRevision refuses to overflow the safe integer boundary', async () => {
  const { nextSaveRevision } = await import('../src/database/save-normalization.js');
  assert.throws(() => nextSaveRevision(Number.MAX_SAFE_INTEGER), /revision limit has been reached/);
  assert.equal(nextSaveRevision(Number.MAX_SAFE_INTEGER + 1), 1);
});

test('saveGame preserves the slot when its revision counter is exhausted', async () => {
  const database = await fresh();
  const exhausted = baseSave({ points: 777, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('slots', exhausted, 'slot-1');
  await assert.rejects(() => saveState.saveGame(baseSave({ points: 999, saveRevision: Number.MAX_SAFE_INTEGER }), 'slot-1'), /revision limit has been reached/);
  assert.deepEqual(await getSlot(), exhausted);
});

test('saveGame still commits the final representable revision', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 10, saveRevision: Number.MAX_SAFE_INTEGER - 1 }), 'slot-1');
  const revision = await saveState.saveGame(baseSave({ points: 20, saveRevision: Number.MAX_SAFE_INTEGER - 1 }), 'slot-1');
  assert.equal(revision, Number.MAX_SAFE_INTEGER);
  assert.equal((await getSlot()).points, 20);
});

test('loadSaveSession refuses a required migration when the revision counter is exhausted', async () => {
  const database = await fresh();
  const legacy = baseSave({ version: 8, points: 123, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('slots', legacy, 'slot-1');
  await assert.rejects(() => saveState.loadSaveSession(), /revision limit has been reached/);
  assert.deepEqual(await getSlot(), legacy);
});

test('loadSaveSession refuses a repair when its revision counter cannot advance', async () => {
  const database = await fresh();
  const corrupt = baseSave({ points: -1, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('slots', corrupt, 'slot-1');
  await assert.rejects(() => saveState.loadSaveSession(), /revision limit has been reached/);
  assert.deepEqual(await getSlot(), corrupt);
});

test('resetDatabase preserves the save and creates no backup at revision exhaustion', async () => {
  const database = await fresh();
  const exhausted = baseSave({ points: 456, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('slots', exhausted, 'slot-1');
  await assert.rejects(() => saveState.resetDatabase(), /revision limit has been reached/);
  assert.deepEqual(await getSlot(), exhausted);
  assert.equal(await database.count('backups'), 0);
});

test('importSaveSlot checks revision capacity before adding a before-import backup', async () => {
  const database = await fresh();
  const exhausted = baseSave({ points: 456, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('slots', exhausted, 'slot-1');
  await assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 999 }))), /revision limit has been reached/);
  assert.deepEqual(await getSlot(), exhausted);
  assert.equal(await database.count('backups'), 0);
});

test('restoreSaveBackup checks revision capacity before adding a before-restore backup', async () => {
  const database = await fresh();
  const exhausted = baseSave({ points: 456, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('slots', exhausted, 'slot-1');
  const backupId = await addBackup('slot-1', baseSave({ points: 123 }), 10);
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /revision limit has been reached/);
  assert.deepEqual(await getSlot(), exhausted);
  assert.equal(await database.count('backups'), 1);
});

test('deleteAllSaveSlots checks every prior slot revision before clearing any data', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const exhausted = baseSave({ points: 789, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('slots', exhausted, 'slot-2');
  const backupId = await addBackup('slot-1', baseSave({ points: 10 }), 10);
  await assert.rejects(() => slots.deleteAllSaveSlots(), /revision limit has been reached/);
  assert.ok(await database.get('slots', 'slot-1'));
  assert.deepEqual(await database.get('slots', 'slot-2'), exhausted);
  assert.ok(await database.get('backups', backupId));
});

test('legacy-only startup migration begins a fresh revision history safely', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  const legacy = baseSave({ version: 8, points: 321, saveRevision: Number.MAX_SAFE_INTEGER });
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.save.points, 321);
  assert.equal(loaded.save.saveRevision, 0);
  assert.equal((await database.get('slots', 'slot-1')).saveRevision, 0);
  assert.equal(await database.get('state', 'current'), undefined);
});

test('revision exhaustion is independent per slot and does not block safe slots', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await database.put('slots', baseSave({ points: 50, saveRevision: Number.MAX_SAFE_INTEGER }), 'slot-2');
  const result = await saveState.saveGame(baseSave({ points: 75, saveRevision: 0 }), 'slot-1');
  assert.equal(result, 1);
  assert.equal((await getSlot()).points, 75);
  assert.equal((await database.get('slots', 'slot-2')).saveRevision, Number.MAX_SAFE_INTEGER);
});

test('normalizing a save retains the highest safe revision without rounding it', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const normalized = normalizeSaveData(baseSave({ saveRevision: Number.MAX_SAFE_INTEGER }));
  assert.equal(normalized.saveRevision, Number.MAX_SAFE_INTEGER);
});

test('revision exhaustion is reported before any reset event cleanup', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ saveRevision: Number.MAX_SAFE_INTEGER }), 'slot-1');
  await database.add('events', { type: 'preserve', createdAt: 10 });
  await assert.rejects(() => saveState.resetDatabase(), /revision limit has been reached/);
  assert.equal(await database.count('events'), 1);
});


test('setActiveSaveSlot refuses to activate a future-version slot', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Future', 'slot-future');
  const future = baseSave({ version: 999, points: 500 });
  await database.put('slots', future, 'slot-future');
  await assert.rejects(() => slots.setActiveSaveSlot('slot-future'), /newer or unsupported version/);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
  assert.deepEqual(await database.get('slots', 'slot-future'), future);
});

test('unsupported slot activation does not create or replace an active pointer', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999 }), 'slot-future');
  const before = await database.get('appMeta', 'activeSlotId');
  await assert.rejects(() => slots.setActiveSaveSlot('slot-future'), /Update the app before opening it/);
  assert.equal(await database.get('appMeta', 'activeSlotId'), before);
});

test('listSaveSlots exposes compatibility status without hiding future-version slots', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Future', 'slot-future');
  await database.put('slots', baseSave({ version: 999, points: 77 }), 'slot-future');
  const listed = await slots.listSaveSlots({ createDefault: false });
  assert.equal(listed.find(item => item.id === 'slot-1').supported, true);
  assert.equal(listed.find(item => item.id === 'slot-future').supported, false);
  assert.equal(listed.some(item => item.id === 'slot-future'), true);
});

test('createSaveBackup refuses to normalize a future-version live slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 77 }), 'slot-1');
  await assert.rejects(() => slots.createSaveBackup('slot-1'), /missing or contains invalid data/);
  assert.equal(await database.count('backups'), 0);
});

test('duplicateSaveSlot refuses to create a downgraded copy of a future-version slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 77 }), 'slot-1');
  await assert.rejects(() => slots.duplicateSaveSlot('slot-1', 'Unsafe copy'), /newer or unsupported version/);
  assert.deepEqual(await getSlot(), baseSave({ version: 999, points: 77 }));
  assert.equal((await database.getAllKeys('slots')).length, 1);
});


test('a rejected future-version activation does not block switching to a supported slot', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Future', 'slot-future');
  await database.put('slots', baseSave({ version: 999 }), 'slot-future');
  await assert.rejects(() => slots.setActiveSaveSlot('slot-future'), /newer or unsupported version/);
  await slots.setActiveSaveSlot('slot-1');
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('unsupported inactive slots remain deletable after another slot is active', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Future', 'slot-future');
  await database.put('slots', baseSave({ version: 999 }), 'slot-future');
  await slots.createSaveSlot('Second', 'slot-2');
  await slots.setActiveSaveSlot('slot-2');
  await slots.deleteSaveSlot('slot-future');
  assert.equal(await database.get('slots', 'slot-future'), undefined);
});

test('creating a supported slot after a future-version slot remains possible', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999 }), 'slot-1');
  const newId = await slots.createSaveSlot('Fresh Slot', 'slot-fresh');
  assert.ok(await database.get('slots', newId));
  assert.equal((await database.get('slots', newId)).version, DEFAULT_SAVE.version);
});


test('oversized save imports are rejected before opening a write transaction', async () => {
  const database = await fresh();
  const before = await getSlot();
  const oversized = ' '.repeat(10 * 1024 * 1024 + 1);
  await assert.rejects(() => slots.importSaveSlot('slot-1', oversized), /10 MB import limit/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 0);
});

test('oversized backup imports are rejected before opening a write transaction', async () => {
  const database = await fresh();
  const oversized = ' '.repeat(10 * 1024 * 1024 + 1);
  await assert.rejects(() => slots.importSaveBackup('slot-1', oversized), /10 MB import limit/);
  assert.equal(await database.count('backups'), 0);
});

test('save import enforces UTF-8 byte size rather than only JavaScript string length', async () => {
  await fresh();
  const multibyte = '😀'.repeat(2_700_000);
  assert.ok(multibyte.length < 10 * 1024 * 1024);
  await assert.rejects(() => slots.importSaveSlot('slot-1', multibyte), /10 MB import limit/);
});

test('backup import enforces UTF-8 byte size for multibyte input', async () => {
  await fresh();
  const multibyte = '界'.repeat(3_600_000);
  assert.ok(multibyte.length < 10 * 1024 * 1024);
  await assert.rejects(() => slots.importSaveBackup('slot-1', multibyte), /10 MB import limit/);
});


test('live save validation rejects future schema versions in memory', async () => {
  const { isValidLiveSaveState } = await import('../src/database/save-normalization.js');
  assert.equal(isValidLiveSaveState(baseSave({ version: 999 })), false);
  assert.equal(isValidLiveSaveState(baseSave({ version: DEFAULT_SAVE.version })), true);
});

test('saveGame rejects future-version in-memory payloads before touching the stored slot', async () => {
  await fresh();
  const before = await getSlot();
  await assert.rejects(() => saveState.saveGame(baseSave({ version: 999, points: 999 }), 'slot-1'), /Save data is invalid/);
  assert.deepEqual(await getSlot(), before);
});

test('slot IDs reject leading and trailing whitespace', async () => {
  await fresh();
  await assert.rejects(() => slots.createSaveSlot('Bad', ' slot-bad'), /valid save slot ID/);
  await assert.rejects(() => slots.createSaveSlot('Bad', 'slot-bad '), /valid save slot ID/);
});

test('slot IDs reject control characters and excessive length', async () => {
  await fresh();
  await assert.rejects(() => slots.createSaveSlot('Bad', 'slot-\u0000bad'), /valid save slot ID/);
  await assert.rejects(() => slots.createSaveSlot('Bad', 'x'.repeat(129)), /valid save slot ID/);
});

test('slot IDs continue to accept generated and stable identifiers', async () => {
  await fresh();
  const id = await slots.createSaveSlot('Valid', 'slot-safe_123');
  assert.equal(id, 'slot-safe_123');
  assert.ok(await getSlot(id));
});

test('new slot names remove control characters and collapse whitespace', async () => {
  await fresh();
  await slots.createSaveSlot('  Primary \n Slot\t  ', 'slot-clean');
  assert.equal((await getSlot('slot-clean')).slotName, 'Primary Slot');
});

test('slot names are capped at the supported display length', async () => {
  await fresh();
  await slots.createSaveSlot('A'.repeat(50), 'slot-long-name');
  assert.equal((await getSlot('slot-long-name')).slotName.length, 32);
});

test('blank slot names use the supplied fallback', async () => {
  await fresh();
  await slots.createSaveSlot('   ', 'slot-fallback');
  assert.equal((await getSlot('slot-fallback')).slotName, 'New Slot');
});

test('renaming a slot sanitizes control characters and repeated whitespace', async () => {
  await fresh();
  await slots.renameSaveSlot('slot-1', '  Main\u0000   Save\n');
  assert.equal((await getSlot()).slotName, 'Main Save');
});

test('duplicated slot names use the same safe display-name normalization', async () => {
  await fresh();
  const duplicate = await slots.duplicateSaveSlot('slot-1', 'Copy\t  1');
  assert.equal((await getSlot(duplicate)).slotName, 'Copy 1');
});

test('imported slot names are sanitized before persistence', async () => {
  await fresh();
  const payload = baseSave({ slotName: 'Imported\n\u0000 Save' });
  await slots.importSaveSlot('slot-imported-name', JSON.stringify(payload));
  assert.equal((await getSlot('slot-imported-name')).slotName, 'Imported Save');
});

test('restored slot names are sanitized before persistence', async () => {
  await fresh();
  const payload = baseSave({ slotName: 'Recovered\t  Save' });
  const backupId = await addBackup('slot-restored-name', payload, 10);
  await slots.restoreSaveBackup('slot-restored-name', backupId);
  assert.equal((await getSlot('slot-restored-name')).slotName, 'Recovered Save');
});


test('createSaveSlot rejects IDs with leading or trailing whitespace', async () => {
  const database = await fresh();
  await assert.rejects(() => slots.createSaveSlot('Bad', ' slot-bad'), /valid save slot ID/);
  await assert.rejects(() => slots.createSaveSlot('Bad', 'slot-bad '), /valid save slot ID/);
  assert.deepEqual(await database.getAllKeys('slots'), ['slot-1']);
});

test('createSaveSlot rejects control characters in slot IDs', async () => {
  const database = await fresh();
  for (const id of ['slot-\u0000x', 'slot-\u001fx', 'slot-\u007f']) {
    await assert.rejects(() => slots.createSaveSlot('Bad', id), /valid save slot ID/);
  }
  assert.deepEqual(await database.getAllKeys('slots'), ['slot-1']);
});

test('createSaveSlot rejects empty, non-string and oversized IDs', async () => {
  await fresh();
  for (const id of ['', null, 12, 'x'.repeat(129)]) {
    await assert.rejects(() => slots.createSaveSlot('Bad', id), /valid save slot ID/);
  }
});

test('renameSaveSlot validates its slot ID before reading a record', async () => {
  await fresh();
  await assert.rejects(() => slots.renameSaveSlot('slot-1\n', 'Renamed'), /valid save slot ID/);
});

test('setActiveSaveSlot rejects padded and control-character IDs without changing the pointer', async () => {
  const database = await fresh();
  for (const id of [' slot-2', 'slot-2 ', 'slot-\u0000x']) {
    await assert.rejects(() => slots.setActiveSaveSlot(id), /valid save slot ID/);
  }
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('duplicateSaveSlot rejects malformed source IDs before opening a transaction', async () => {
  const database = await fresh();
  await assert.rejects(() => slots.duplicateSaveSlot('slot-1\t', 'Copy'), /valid save slot ID/);
  assert.deepEqual(await database.getAllKeys('slots'), ['slot-1']);
});

test('deleteSaveSlot rejects malformed IDs without deleting any slot', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await assert.rejects(() => slots.deleteSaveSlot('slot-2\u007f'), /valid save slot ID/);
  assert.deepEqual((await database.getAllKeys('slots')).sort(), ['slot-1', 'slot-2']);
});

test('exportSaveSlot rejects malformed IDs before opening a readonly transaction', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveSlot('slot-1\u0000'), /valid save slot ID/);
});

test('importSaveSlot validates the target ID before parsing an input file', async () => {
  await fresh();
  await assert.rejects(() => slots.importSaveSlot('slot-1 ', '{broken'), /valid save slot ID/);
});

test('restoreSaveBackup rejects malformed target IDs before reading backup records', async () => {
  await fresh();
  await assert.rejects(() => slots.restoreSaveBackup('slot-1\n', 1), /valid save slot ID/);
});

test('createSaveBackup rejects malformed slot IDs before creating a snapshot', async () => {
  const database = await fresh();
  await assert.rejects(() => slots.createSaveBackup('slot-1\u0001'), /valid save slot ID/);
  assert.equal(await database.count('backups'), 0);
});

test('exportSaveBackup rejects malformed slot IDs before reading backup records', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveBackup(' slot-1', 1), /valid save slot ID/);
});

test('importSaveBackup rejects malformed slot IDs before parsing backup JSON', async () => {
  const database = await fresh();
  await assert.rejects(() => slots.importSaveBackup('slot-1\u007f', '{broken'), /valid save slot ID/);
  assert.equal(await database.count('backups'), 0);
});

test('deleteSaveBackup rejects malformed slot IDs without deleting backup history', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave(), 10);
  await assert.rejects(() => slots.deleteSaveBackup('slot-1\t', backupId), /valid save slot ID/);
  assert.ok(await database.get('backups', backupId));
});

test('listSaveBackups rejects malformed slot filters instead of silently returning empty data', async () => {
  await fresh();
  await assert.rejects(() => slots.listSaveBackups('slot-1\n'), /valid save slot ID/);
});

test('pruneSaveBackups rejects malformed slot filters before deleting records', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave(), 10);
  await assert.rejects(() => slots.pruneSaveBackups({ slotId: 'slot-1\u0000', keep: 1 }), /valid save slot ID/);
  assert.ok(await database.get('backups', backupId));
});

test('slot display names collapse whitespace and replace control characters', async () => {
  const database = await fresh();
  const id = await slots.createSaveSlot('  New\n\tSlot\u0000\u007f  ', 'slot-clean');
  assert.equal((await database.get('slots', id)).slotName, 'New Slot');
});

test('slot display names fall back safely when the supplied name contains only controls', async () => {
  const database = await fresh();
  const id = await slots.createSaveSlot('\n\t\u0000\u007f', 'slot-fallback');
  assert.equal((await database.get('slots', id)).slotName, 'New Slot');
});

test('renaming a slot applies the same display-name sanitization as creation', async () => {
  const database = await fresh();
  await slots.renameSaveSlot('slot-1', '  Main\n\tSlot\u0000  ');
  assert.equal((await database.get('slots', 'slot-1')).slotName, 'Main Slot');
});

test('slot display names remain bounded after whitespace and control cleanup', async () => {
  const database = await fresh();
  const id = await slots.createSaveSlot('A'.repeat(80), 'slot-long-name');
  assert.equal((await database.get('slots', id)).slotName.length, 32);
});


test('active slot identity helper accepts only bounded clean string IDs', async () => {
  const { isValidSaveSlotId } = await import('../src/database/save-slot-identity.js');
  assert.equal(isValidSaveSlotId('slot-1'), true);
  assert.equal(isValidSaveSlotId('custom_slot-2'), true);
  assert.equal(isValidSaveSlotId('x'.repeat(128)), true);
  for (const value of ['', ' slot-1', 'slot-1 ', 'slot-\u0000', 'slot-\u007f', 'x'.repeat(129), 1, null]) {
    assert.equal(isValidSaveSlotId(value), false);
  }
});

test('active slot identity resolver keeps a valid stored slot when it exists', async () => {
  const { resolveActiveSaveSlotId } = await import('../src/database/save-slot-identity.js');
  assert.equal(resolveActiveSaveSlotId('slot-2', ['slot-1', 'slot-2']), 'slot-2');
});

test('active slot identity resolver falls back to Slot 1 for malformed metadata', async () => {
  const { resolveActiveSaveSlotId } = await import('../src/database/save-slot-identity.js');
  assert.equal(resolveActiveSaveSlotId(' slot-2', ['slot-1', 'slot-2']), 'slot-1');
  assert.equal(resolveActiveSaveSlotId('slot-\u0000', ['slot-1', 'slot-2']), 'slot-1');
  assert.equal(resolveActiveSaveSlotId(42, ['slot-1', 'slot-2']), 'slot-1');
});

test('active slot identity resolver falls back when the stored slot no longer exists', async () => {
  const { resolveActiveSaveSlotId } = await import('../src/database/save-slot-identity.js');
  assert.equal(resolveActiveSaveSlotId('slot-deleted', ['slot-1', 'slot-2']), 'slot-1');
});

test('active slot identity resolver selects the first valid existing slot when Slot 1 is absent', async () => {
  const { resolveActiveSaveSlotId } = await import('../src/database/save-slot-identity.js');
  assert.equal(resolveActiveSaveSlotId('slot-deleted', ['bad\u0000id', 'slot-2', 'slot-3']), 'slot-2');
});

test('active slot identity resolver defaults to Slot 1 when no slot records exist', async () => {
  const { resolveActiveSaveSlotId } = await import('../src/database/save-slot-identity.js');
  assert.equal(resolveActiveSaveSlotId('slot-2', []), 'slot-1');
});

test('getActiveSaveSlotId resolves malformed metadata without mutating it', async () => {
  const database = await fresh();
  await database.put('appMeta', ' slot-2', 'activeSlotId');
  assert.equal(await slots.getActiveSaveSlotId(), 'slot-1');
  assert.equal(await database.get('appMeta', 'activeSlotId'), ' slot-2');
});

test('listSaveSlots marks the resolved fallback as active when metadata is malformed', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await database.put('appMeta', 'missing-slot', 'activeSlotId');
  const listed = await slots.listSaveSlots({ createDefault: false });
  assert.equal(listed.find(item => item.id === 'slot-1').active, true);
  assert.equal(listed.find(item => item.id === 'slot-2').active, false);
});

test('loadSaveSession repairs a whitespace-padded active pointer atomically', async () => {
  const database = await fresh();
  await database.put('appMeta', ' slot-2 ', 'activeSlotId');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-1');
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('loadSaveSession repairs an active pointer that references a deleted slot', async () => {
  const database = await fresh();
  await database.put('appMeta', 'slot-deleted', 'activeSlotId');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-1');
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('loadSaveSession selects the first remaining slot when Slot 1 is missing', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await slots.setActiveSaveSlot('slot-2');
  await slots.deleteSaveSlot('slot-1');
  await database.put('appMeta', 'invalid pointer', 'activeSlotId');
  await database.put('slots', baseSave({ points: 222 }), 'slot-2');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(loaded.save.points, 222);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-2');
});

test('saveGame repairs a malformed active pointer before committing to the fallback slot', async () => {
  const database = await fresh();
  await database.put('appMeta', 'slot-missing', 'activeSlotId');
  const revision = await saveState.saveGame(baseSave({ points: 345, saveRevision: 0 }), 'slot-1');
  assert.equal(revision, 1);
  assert.equal((await getSlot()).points, 345);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('resetDatabase repairs a malformed active pointer before resetting the fallback slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 678 }), 'slot-1');
  await database.put('appMeta', '\u0000invalid', 'activeSlotId');
  await saveState.resetDatabase();
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
  assert.equal((await slots.listSaveBackups('slot-1'))[0].save.points, 678);
});

test('deleteSaveSlot protects the resolved fallback slot when active metadata is malformed', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await database.put('appMeta', 'slot-gone', 'activeSlotId');
  await assert.rejects(() => slots.deleteSaveSlot('slot-1'), /Switch to another slot/);
  assert.ok(await database.get('slots', 'slot-1'));
  assert.ok(await database.get('slots', 'slot-2'));
});

test('getActiveSaveSlotId chooses an existing non-default slot when Slot 1 is absent', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await database.delete('slots', 'slot-1');
  await database.put('appMeta', 'slot-1', 'activeSlotId');
  assert.equal(await slots.getActiveSaveSlotId(), 'slot-2');
});

test('resetDatabase targets the first remaining slot when the active pointer is stale', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await database.delete('slots', 'slot-1');
  await database.put('slots', baseSave({ points: 654 }), 'slot-2');
  await database.put('appMeta', 'slot-1', 'activeSlotId');
  await saveState.resetDatabase();
  assert.equal((await database.get('slots', 'slot-2')).points, DEFAULT_SAVE.points);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-2');
});

test('saveGame does not write through an invalid in-memory schema version', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 999, saveRevision: 0 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => saveState.saveGame(future, 'slot-1'), /Save data is invalid/);
  assert.deepEqual(await getSlot(), future);
});

test('active pointer repair preserves a valid slot selection when multiple slots exist', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  await database.put('appMeta', 'slot-2', 'activeSlotId');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-2');
});


test('achievement state normalization drops malformed records and unknown statuses', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const normalized = normalizeAchievementStates({
    bad: null,
    list: [],
    unknown: { status: 'mystery' },
    claimable: { status: 'mystery', completedAt: 10 },
    claimed: { status: 'claimed', claimedAt: 20 }
  });
  assert.equal(normalized.bad, undefined);
  assert.equal(normalized.list, undefined);
  assert.equal(normalized.unknown, undefined);
  assert.equal(normalized.claimable.status, 'claimable');
  assert.equal(normalized.claimed.status, 'claimed');
});

test('achievement state normalization bounds rewards and timestamps', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const normalized = normalizeAchievementStates({
    first: {
      status: 'claimed',
      completedAt: -1,
      claimedAt: Infinity,
      reward: { gems: Infinity, saveRankExp: Number.MAX_SAFE_INTEGER + 1 },
      extra: 'discarded'
    }
  });
  assert.deepEqual(normalized.first, {
    status: 'claimed',
    completedAt: null,
    claimedAt: null,
    reward: { gems: 0, saveRankExp: 0 }
  });
});

test('achievement state normalization caps the number of persisted entries', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const entries = Object.fromEntries(Array.from({ length: 600 }, (_, index) => ['achievement-' + index, { status: 'claimed' }]));
  assert.equal(Object.keys(normalizeAchievementStates(entries)).length, 500);
});

test('event-read normalization supports legacy boolean markers and safe timestamps', async () => {
  const { normalizeEventReadState } = await import('../src/database/save-normalization.js');
  const normalized = normalizeEventReadState({
    legacy: true,
    current: { contentVersion: 'winter-2', readAt: 123 },
    invalid: { contentVersion: {}, readAt: -1 },
    malformed: []
  });
  assert.deepEqual(normalized.legacy, { contentVersion: '1', readAt: null });
  assert.deepEqual(normalized.current, { contentVersion: 'winter-2', readAt: 123 });
  assert.deepEqual(normalized.invalid, { contentVersion: '1', readAt: null });
  assert.equal(normalized.malformed, undefined);
});

test('event-read normalization caps IDs and content-version lengths', async () => {
  const { normalizeEventReadState } = await import('../src/database/save-normalization.js');
  const entries = Object.fromEntries(Array.from({ length: 250 }, (_, index) => ['event-' + index, { contentVersion: 'v'.repeat(100), readAt: 1 }]));
  const normalized = normalizeEventReadState(entries);
  assert.equal(Object.keys(normalized).length, 200);
  assert.equal(normalized['event-249'].contentVersion.length, 64);
});

test('save normalization bounds achievement IDs and deduplicates the legacy list', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const normalized = normalizeSaveData(baseSave({
    achievements: ['first', 'first', '', 'x'.repeat(129), 'second']
  }));
  assert.deepEqual(normalized.achievements, ['first', 'second']);
});

test('notification history is reduced to safe type and timestamp records', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const normalized = normalizeSaveData(baseSave({
    notificationHistory: [
      { type: 'event', createdAt: 100, extra: 'discarded' },
      { type: 'unknown', createdAt: 200, extra: 'discarded' },
      { type: 'event', createdAt: -1 },
      null
    ]
  }));
  assert.deepEqual(normalized.notificationHistory, [
    { type: 'event', createdAt: 100 },
    { type: 'system', createdAt: 200 }
  ]);
});

test('notification history retains only the latest one hundred valid records', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const history = Array.from({ length: 130 }, (_, index) => ({ type: 'event', createdAt: index }));
  const normalized = normalizeSaveData(baseSave({ notificationHistory: history }));
  assert.equal(normalized.notificationHistory.length, 100);
  assert.equal(normalized.notificationHistory[0].createdAt, 30);
  assert.equal(normalized.notificationHistory.at(-1).createdAt, 129);
});


test('achievement recovery does not turn null timestamps into claimed or claimable states', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const normalized = normalizeAchievementStates({
    unknown: { status: 'unknown', completedAt: null, claimedAt: null },
    empty: { completedAt: null, claimedAt: null }
  });
  assert.deepEqual(normalized, {});
});

test('achievement recovery preserves a claimable state with a null claim timestamp', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const normalized = normalizeAchievementStates({
    pending: { status: 'unknown', completedAt: 100, claimedAt: null }
  });
  assert.equal(normalized.pending.status, 'claimable');
  assert.equal(normalized.pending.completedAt, 100);
  assert.equal(normalized.pending.claimedAt, null);
});

test('achievement recovery recognizes a finite claim timestamp as claimed', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const normalized = normalizeAchievementStates({
    done: { status: 'unknown', completedAt: 100, claimedAt: 200 }
  });
  assert.equal(normalized.done.status, 'claimed');
  assert.equal(normalized.done.claimedAt, 200);
});


test('safe save record keys reject prototype-sensitive names and controls', async () => {
  const { isSafeSaveRecordKey } = await import('../src/database/save-normalization.js');
  for (const key of ['__proto__', 'prototype', 'constructor', 'bad\u0000key', 'bad\u001fkey', 'bad\u007fkey', '', 'x'.repeat(129), 5]) {
    assert.equal(isSafeSaveRecordKey(key), false);
  }
  for (const key of ['achievement-first', 'event_winter_2', 'minigame-stage-1', 'x'.repeat(128)]) {
    assert.equal(isSafeSaveRecordKey(key), true);
  }
});

test('achievement state normalization discards prototype-sensitive keys', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const input = JSON.parse('{"__proto__":{"status":"claimed","claimedAt":1},"constructor":{"status":"claimed","claimedAt":2},"prototype":{"status":"claimed","claimedAt":3},"safe":{"status":"claimed","claimedAt":4}}');
  const normalized = normalizeAchievementStates(input);
  assert.deepEqual(Object.keys(normalized), ['safe']);
  assert.equal(Object.hasOwn(normalized, '__proto__'), false);
  assert.equal(Object.prototype.polluted, undefined);
});

test('event-read normalization discards prototype-sensitive keys', async () => {
  const { normalizeEventReadState } = await import('../src/database/save-normalization.js');
  const input = JSON.parse('{"__proto__":true,"constructor":true,"prototype":true,"safe":true}');
  const normalized = normalizeEventReadState(input);
  assert.deepEqual(Object.keys(normalized), ['safe']);
  assert.equal(Object.hasOwn(normalized, '__proto__'), false);
  assert.equal(Object.prototype.polluted, undefined);
});

test('minigame record normalization rejects prototype-sensitive record IDs', async () => {
  const { normalizeMinigameRecords } = await import('../src/database/save-normalization.js');
  const input = JSON.parse('{"__proto__":{"bestScore":999},"constructor":{"bestScore":888},"prototype":{"bestScore":777},"safe":{"bestScore":12}}');
  const normalized = normalizeMinigameRecords(input);
  assert.deepEqual(Object.keys(normalized), ['safe']);
  assert.equal(normalized.safe.bestScore, 12);
  assert.equal(Object.prototype.polluted, undefined);
});

test('team level normalization filters reserved record names', async () => {
  const { normalizeTeamSave } = await import('../src/database/save-normalization.js');
  const levels = JSON.parse('{"__proto__":9,"constructor":8,"prototype":7,"employee-a":3}');
  const normalized = normalizeTeamSave({ levels });
  assert.deepEqual(normalized.levels, { 'employee-a': 3 });
  assert.equal(Object.prototype.polluted, undefined);
});

test('achievement list normalization filters reserved record names', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const normalized = normalizeSaveData(baseSave({ achievements: ['__proto__', 'constructor', 'prototype', 'safe-achievement'] }));
  assert.deepEqual(normalized.achievements, ['safe-achievement']);
});

test('nested save normalization cannot mutate Object.prototype through achievement states', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const achievementStates = JSON.parse('{"__proto__":{"polluted":true},"safe":{"status":"claimed","claimedAt":1}}');
  const normalized = normalizeSaveData(baseSave({ achievements: ['safe'], achievementStates }));
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(normalized.achievementStates.safe.status, 'claimed');
  assert.equal(Object.hasOwn(normalized.achievementStates, '__proto__'), false);
});

test('nested save normalization cannot mutate Object.prototype through event read state', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const eventReadState = JSON.parse('{"__proto__":{"polluted":true},"safe-event":true}');
  const normalized = normalizeSaveData(baseSave({ eventReadState }));
  assert.equal(Object.prototype.polluted, undefined);
  assert.deepEqual(normalized.eventReadState['safe-event'], { contentVersion: '1', readAt: null });
  assert.equal(Object.hasOwn(normalized.eventReadState, '__proto__'), false);
});

test('nested save normalization cannot mutate Object.prototype through minigame records', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const minigameRecords = JSON.parse('{"__proto__":{"polluted":true},"safe-game":{"bestScore":10}}');
  const normalized = normalizeSaveData(baseSave({ minigameRecords }));
  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(normalized.minigameRecords['safe-game'].bestScore, 10);
  assert.equal(Object.hasOwn(normalized.minigameRecords, '__proto__'), false);
});

test('safe achievement metadata survives normalization unchanged', async () => {
  const { normalizeAchievementStates } = await import('../src/database/save-normalization.js');
  const normalized = normalizeAchievementStates({ 'first-tap': { status: 'claimed', claimedAt: 123 } });
  assert.deepEqual(normalized['first-tap'], { status: 'claimed', completedAt: null, claimedAt: 123 });
});

test('safe event metadata survives normalization unchanged', async () => {
  const { normalizeEventReadState } = await import('../src/database/save-normalization.js');
  const normalized = normalizeEventReadState({ 'winter-event': { contentVersion: 'v2', readAt: 456 } });
  assert.deepEqual(normalized['winter-event'], { contentVersion: 'v2', readAt: 456 });
});

test('safe minigame metadata survives normalization unchanged', async () => {
  const { normalizeMinigameRecords } = await import('../src/database/save-normalization.js');
  const normalized = normalizeMinigameRecords({ 'arcade-run': { bestScore: 99, runs: 3 } });
  assert.equal(normalized['arcade-run'].bestScore, 99);
  assert.equal(normalized['arcade-run'].runs, 3);
});

test('save normalization retains ordinary team progression keys', async () => {
  const { normalizeTeamSave } = await import('../src/database/save-normalization.js');
  const normalized = normalizeTeamSave({ levels: { 'employee-a': 2, 'employee-b': 4 } });
  assert.deepEqual(normalized.levels, { 'employee-a': 2, 'employee-b': 4 });
});

test('record-key filtering is shared by all persisted object-map normalizers', async () => {
  const { isSafeSaveRecordKey } = await import('../src/database/save-normalization.js');
  const { normalizeAchievementStates, normalizeEventReadState, normalizeMinigameRecords, normalizeTeamSave } = await import('../src/database/save-normalization.js');
  const key = '__proto__';
  assert.equal(isSafeSaveRecordKey(key), false);
  assert.equal(Object.hasOwn(normalizeAchievementStates({ [key]: { status: 'claimed' } }), key), false);
  assert.equal(Object.hasOwn(normalizeEventReadState({ [key]: true }), key), false);
  assert.equal(Object.hasOwn(normalizeMinigameRecords({ [key]: { bestScore: 1 } }), key), false);
  assert.equal(Object.hasOwn(normalizeTeamSave({ levels: { [key]: 1 } }).levels, key), false);
});

test('prototype-sensitive IDs in imported JSON remain inert after full save normalization', async () => {
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const malicious = JSON.parse('{"achievements":["__proto__","constructor"],"achievementStates":{"__proto__":{"status":"claimed"}},"eventReadState":{"__proto__":true},"minigameRecords":{"__proto__":{"bestScore":100}},"team":{"levels":{"__proto__":10}}}');
  const normalized = normalizeSaveData({ ...baseSave(), ...malicious });
  assert.equal(Object.prototype.polluted, undefined);
  assert.deepEqual(normalized.achievements, []);
  assert.deepEqual(Object.keys(normalized.achievementStates), []);
  assert.deepEqual(Object.keys(normalized.eventReadState), []);
  assert.deepEqual(Object.keys(normalized.minigameRecords), []);
  assert.deepEqual(Object.keys(normalized.team.levels), []);
});


test('failed save import rolls back its before-import backup and slot replacement', async () => {
  const database = await fresh();
  const before = await getSlot();
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 900 }))), /Injected IndexedDB write failure/)
  );
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 0);
});

test('failed backup restore rolls back the before-restore snapshot and live slot write', async () => {
  const database = await fresh();
  const before = await getSlot();
  const backupId = await addBackup('slot-1', baseSave({ points: 55 }));
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => slots.restoreSaveBackup('slot-1', backupId), /Injected IndexedDB write failure/)
  );
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 1);
});

test('failed database reset preserves the current save events and recovery history', async () => {
  const database = await fresh();
  const before = await getSlot();
  await database.add('events', { type: 'preserve-me' });
  await addBackup('slot-1', baseSave({ points: 44 }));
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => saveState.resetDatabase(), /Injected IndexedDB write failure/)
  );
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('events'), 1);
  assert.equal(await database.count('backups'), 1);
});

test('failed delete-slot cleanup preserves both the slot and its backups', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const backupId = await addBackup('slot-2', baseSave({ points: 22 }));
  await withStoreMethodFailure('slots', 'delete', () =>
    assert.rejects(() => slots.deleteSaveSlot('slot-2'), /Injected IndexedDB write failure/)
  );
  assert.ok(await database.get('slots', 'slot-2'));
  assert.ok(await database.get('backups', backupId));
});

test('failed delete-all restores slots backups events and legacy state atomically', async () => {
  const database = await fresh();
  await addBackup('slot-1', baseSave({ points: 33 }));
  await database.add('events', { type: 'preserve-me' });
  await database.put('state', baseSave({ points: 11 }), 'legacy');
  const before = await getSlot();
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => slots.deleteAllSaveSlots(), /Injected IndexedDB write failure/)
  );
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 1);
  assert.equal(await database.count('events'), 1);
  assert.equal((await database.get('state', 'legacy'))?.points, 11);
});

test('failed slot duplication leaves no partial duplicate or unhandled transaction', async () => {
  const database = await fresh();
  await withStoreMethodFailure('slots', 'add', () =>
    assert.rejects(() => slots.duplicateSaveSlot('slot-1', 'Copy'), /Injected IndexedDB write failure/)
  );
  assert.equal((await database.getAllKeys('slots')).length, 1);
  assert.ok(await getSlot());
});

test('failed manual backup creation leaves the backup store unchanged', async () => {
  const database = await fresh();
  await withStoreMethodFailure('backups', 'add', () =>
    assert.rejects(() => slots.createSaveBackup('slot-1'), /Injected IndexedDB write failure/)
  );
  assert.equal(await database.count('backups'), 0);
});

test('failed imported-backup insertion leaves recovery history unchanged', async () => {
  const database = await fresh();
  const envelope = JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 10, save: baseSave({ points: 100 }) }
  });
  await withStoreMethodFailure('backups', 'add', () =>
    assert.rejects(() => slots.importSaveBackup('slot-1', envelope), /Injected IndexedDB write failure/)
  );
  assert.equal(await database.count('backups'), 0);
});

test('failed backup deletion leaves the selected recovery entry intact', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 90 }));
  await withStoreMethodFailure('backups', 'delete', () =>
    assert.rejects(() => slots.deleteSaveBackup('slot-1', backupId), /Injected IndexedDB write failure/)
  );
  assert.ok(await database.get('backups', backupId));
});

test('failed backup pruning rolls back earlier deletions in the same transaction', async () => {
  const database = await fresh();
  await addBackup('slot-1', baseSave({ points: 1 }), 1);
  await addBackup('slot-1', baseSave({ points: 2 }), 2);
  await addBackup('slot-1', baseSave({ points: 3 }), 3);
  await withStoreMethodFailure('backups', 'delete', () =>
    assert.rejects(() => slots.pruneSaveBackups({ slotId: 'slot-1', keep: 1 }), /Injected IndexedDB write failure/)
  );
  assert.equal(await database.count('backups'), 3);
});

test('failed slot rename preserves the previous slot metadata', async () => {
  await fresh();
  const before = await getSlot();
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => slots.renameSaveSlot('slot-1', 'Changed'), /Injected IndexedDB write failure/)
  );
  assert.equal((await getSlot()).slotName, before.slotName);
});

test('failed slot activation leaves the active pointer and slot inventory unchanged', async () => {
  const database = await fresh();
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => slots.setActiveSaveSlot('slot-new'), /Injected IndexedDB write failure/)
  );
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
  assert.equal(await database.get('slots', 'slot-new'), undefined);
});

test('failed autosave preserves the previous durable progress and revision', async () => {
  await fresh();
  const before = await getSlot();
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => saveState.saveGame(baseSave({ points: 999 }), 'slot-1'), /Injected IndexedDB write failure/)
  );
  assert.deepEqual(await getSlot(), before);
});

test('failed session migration preserves the original stored save', async () => {
  await fresh();
  const before = await getSlot();
  await withStoreMethodFailure('slots', 'put', () =>
    assert.rejects(() => saveState.loadSaveSession(), /Injected IndexedDB write failure/)
  );
  assert.deepEqual(await getSlot(), before);
});


test('createSaveSlot aborts cleanly when the slot insert fails', async () => {
  const database = await fresh();
  await assert.rejects(() => withStoreMethodFailure('slots', 'add', () => slots.createSaveSlot('Broken', 'slot-broken')), /Injected IndexedDB write failure/);
  assert.equal(await database.get('slots', 'slot-broken'), undefined);
  assert.deepEqual(await database.getAllKeys('slots'), ['slot-1']);
});

test('renameSaveSlot preserves the original name when its write fails', async () => {
  const database = await fresh();
  const before = await getSlot();
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => slots.renameSaveSlot('slot-1', 'Changed')), /Injected IndexedDB write failure/);
  assert.deepEqual(await getSlot(), before);
});

test('setActiveSaveSlot rolls back slot creation when the active pointer write fails', async () => {
  const database = await fresh();
  await assert.rejects(() => withStoreMethodFailure('appMeta', 'put', () => slots.setActiveSaveSlot('slot-new')), /Injected IndexedDB write failure/);
  assert.equal(await database.get('slots', 'slot-new'), undefined);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('duplicateSaveSlot creates no partial copy when its insert fails', async () => {
  const database = await fresh();
  await assert.rejects(() => withStoreMethodFailure('slots', 'add', () => slots.duplicateSaveSlot('slot-1', 'Copy')), /Injected IndexedDB write failure/);
  assert.deepEqual(await database.getAllKeys('slots'), ['slot-1']);
});

test('deleteSaveSlot restores its slot and backup when backup deletion fails', async () => {
  const database = await fresh();
  await slots.createSaveSlot('Second', 'slot-2');
  const backupId = await addBackup('slot-2', baseSave({ points: 55 }), 10);
  await assert.rejects(() => withStoreMethodFailure('backups', 'delete', () => slots.deleteSaveSlot('slot-2')), /Injected IndexedDB write failure/);
  assert.ok(await database.get('slots', 'slot-2'));
  assert.ok(await database.get('backups', backupId));
});

test('deleteAllSaveSlots leaves every store intact when slot clearing fails', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 44 }), 10);
  await database.add('events', { type: 'keep', createdAt: 1 });
  await assert.rejects(() => withStoreMethodFailure('slots', 'clear', () => slots.deleteAllSaveSlots()), /Injected IndexedDB write failure/);
  assert.ok(await database.get('slots', 'slot-1'));
  assert.ok(await database.get('backups', backupId));
  assert.equal(await database.count('events'), 1);
});

test('importSaveSlot does not alter progress when before-import backup creation fails', async () => {
  const database = await fresh();
  const before = await getSlot();
  await assert.rejects(() => withStoreMethodFailure('backups', 'add', () => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 999 })))), /Injected IndexedDB write failure/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 0);
});

test('importSaveSlot rolls back its before-import backup when the replacement write fails', async () => {
  const database = await fresh();
  const before = await getSlot();
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => slots.importSaveSlot('slot-1', JSON.stringify(baseSave({ points: 999 })))), /Injected IndexedDB write failure/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 0);
});

test('restoreSaveBackup preserves the live slot when recovery replacement fails', async () => {
  const database = await fresh();
  const before = await getSlot();
  const backupId = await addBackup('slot-1', baseSave({ points: 777 }), 10);
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => slots.restoreSaveBackup('slot-1', backupId)), /Injected IndexedDB write failure/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('backups'), 1);
});

test('createSaveBackup leaves no partial recovery record when insertion fails', async () => {
  const database = await fresh();
  await assert.rejects(() => withStoreMethodFailure('backups', 'add', () => slots.createSaveBackup('slot-1')), /Injected IndexedDB write failure/);
  assert.equal(await database.count('backups'), 0);
});

test('deleteSaveBackup retains the record when its deletion fails', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave(), 10);
  await assert.rejects(() => withStoreMethodFailure('backups', 'delete', () => slots.deleteSaveBackup('slot-1', backupId)), /Injected IndexedDB write failure/);
  assert.ok(await database.get('backups', backupId));
});

test('importSaveBackup creates no orphan record when insertion fails', async () => {
  const database = await fresh();
  const json = JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 10, save: baseSave({ points: 90 }) }
  });
  await assert.rejects(() => withStoreMethodFailure('backups', 'add', () => slots.importSaveBackup('slot-1', json)), /Injected IndexedDB write failure/);
  assert.equal(await database.count('backups'), 0);
});

test('pruneSaveBackups retains the full history when a delete fails', async () => {
  const database = await fresh();
  const first = await addBackup('slot-1', baseSave({ points: 1 }), 10);
  const second = await addBackup('slot-1', baseSave({ points: 2 }), 20);
  await assert.rejects(() => withStoreMethodFailure('backups', 'delete', () => slots.pruneSaveBackups({ slotId: 'slot-1', keep: 1 })), /Injected IndexedDB write failure/);
  assert.ok(await database.get('backups', first));
  assert.ok(await database.get('backups', second));
});

test('resetDatabase preserves progress and events when backup creation fails', async () => {
  const database = await fresh();
  const before = await getSlot();
  await database.add('events', { type: 'keep', createdAt: 1 });
  await assert.rejects(() => withStoreMethodFailure('backups', 'add', () => saveState.resetDatabase()), /Injected IndexedDB write failure/);
  assert.deepEqual(await getSlot(), before);
  assert.equal(await database.count('events'), 1);
  assert.equal(await database.count('backups'), 0);
});

test('saveGame preserves the prior slot when its payload write fails', async () => {
  const database = await fresh();
  const before = await getSlot();
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => saveState.saveGame(baseSave({ points: 999, saveRevision: 0 }), 'slot-1')), /Injected IndexedDB write failure/);
  assert.deepEqual(await getSlot(), before);
});

test('loadSaveSession preserves legacy and slot records when migration writes fail', async () => {
  const database = await fresh();
  const legacySlot = baseSave({ version: 8, points: 333, saveRevision: 0 });
  const legacyState = baseSave({ version: 8, points: 222 });
  await database.put('slots', legacySlot, 'slot-1');
  await database.put('state', legacyState, 'current');
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => saveState.loadSaveSession()));
  assert.deepEqual(await getSlot(), legacySlot);
  assert.deepEqual(await database.get('state', 'current'), legacyState);
});

test('failed save transactions can be followed by a successful write', async () => {
  const database = await fresh();
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => saveState.saveGame(baseSave({ points: 100, saveRevision: 0 }), 'slot-1')), /Injected IndexedDB write failure/);
  const revision = await saveState.saveGame(baseSave({ points: 200, saveRevision: 0 }), 'slot-1');
  assert.equal(revision, 1);
  assert.equal((await getSlot()).points, 200);
});


test('backup export rejects unsafe integer IDs', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveBackup('slot-1', Number.MAX_SAFE_INTEGER + 1), /valid backup ID/);
});

test('backup restore rejects unsafe integer IDs before reading history', async () => {
  await fresh();
  await assert.rejects(() => slots.restoreSaveBackup('slot-1', Number.MAX_SAFE_INTEGER + 1), /valid backup ID/);
});

test('backup deletion rejects unsafe integer IDs without changing history', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave(), 10);
  await assert.rejects(() => slots.deleteSaveBackup('slot-1', Number.MAX_SAFE_INTEGER + 1), /valid backup ID/);
  assert.ok(await database.get('backups', backupId));
});

test('backup APIs reject zero and negative identifiers', async () => {
  await fresh();
  for (const id of [0, -1, -100]) {
    await assert.rejects(() => slots.exportSaveBackup('slot-1', id), /valid backup ID/);
  }
});

test('backup APIs reject fractional identifiers', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveBackup('slot-1', 1.5), /valid backup ID/);
});

test('backup APIs reject non-finite identifiers', async () => {
  await fresh();
  for (const id of [NaN, Infinity, -Infinity]) {
    await assert.rejects(() => slots.exportSaveBackup('slot-1', id), /valid backup ID/);
  }
});

test('backup APIs reject booleans instead of coercing them into numeric IDs', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveBackup('slot-1', true), /valid backup ID/);
  await assert.rejects(() => slots.exportSaveBackup('slot-1', false), /valid backup ID/);
});

test('backup APIs reject objects instead of coercing their valueOf result', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveBackup('slot-1', { valueOf: () => 1 }), /valid backup ID/);
});

test('backup APIs reject empty and whitespace-padded string identifiers', async () => {
  await fresh();
  for (const id of ['', ' ', ' 1', '1 ']) {
    await assert.rejects(() => slots.exportSaveBackup('slot-1', id), /valid backup ID/);
  }
});

test('backup APIs reject unsafe numeric strings', async () => {
  await fresh();
  for (const id of ['9007199254740992', '1e309', '1.5']) {
    await assert.rejects(() => slots.exportSaveBackup('slot-1', id), /valid backup ID/);
  }
});

test('backup APIs reject null and undefined identifiers', async () => {
  await fresh();
  await assert.rejects(() => slots.exportSaveBackup('slot-1', null), /valid backup ID/);
  await assert.rejects(() => slots.exportSaveBackup('slot-1', undefined), /valid backup ID/);
});

test('backup APIs accept an existing backup ID passed as a numeric string', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 25 }), 10);
  const exported = JSON.parse(await slots.exportSaveBackup('slot-1', String(backupId)));
  assert.equal(exported.backup.save.points, 25);
});

test('backup APIs accept an existing backup ID passed as a number', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 26 }), 10);
  const exported = JSON.parse(await slots.exportSaveBackup('slot-1', backupId));
  assert.equal(exported.backup.save.points, 26);
});

test('backup creation always returns a positive safe integer identifier', async () => {
  await fresh();
  const backupId = await slots.createSaveBackup('slot-1');
  assert.equal(Number.isSafeInteger(backupId), true);
  assert.ok(backupId > 0);
});

test('backup import always returns a positive safe integer identifier', async () => {
  await fresh();
  const backupId = await slots.importSaveBackup('slot-1', JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    backup: { reason: 'manual', createdAt: 10, save: baseSave() }
  }));
  assert.equal(Number.isSafeInteger(backupId), true);
  assert.ok(backupId > 0);
});

test('backup restore accepts a canonical numeric string and preserves slot metadata', async () => {
  const database = await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 456 }), 10);
  await slots.restoreSaveBackup('slot-1', String(backupId));
  assert.equal((await getSlot()).points, 456);
  assert.equal((await database.get('slots', 'slot-1')).slotName, 'Slot 1');
});


test('backup IDs require canonical decimal strings without alternate number syntax', async () => {
  await fresh();
  for (const id of ['01', '001', '1.0', '1e0', '+1', '0x1', ' 1 ']) {
    await assert.rejects(() => slots.exportSaveBackup('slot-1', id), /valid backup ID/);
  }
});

test('backup IDs preserve canonical numeric strings from database controls', async () => {
  await fresh();
  const backupId = await addBackup('slot-1', baseSave({ points: 88 }), 10);
  assert.equal(JSON.parse(await slots.exportSaveBackup('slot-1', String(backupId))).backup.save.points, 88);
});

test('backup ID validation rejects decimal strings that round to safe integers', async () => {
  await fresh();
  for (const id of ['1.000000', '2.5', '3.0001']) {
    await assert.rejects(() => slots.exportSaveBackup('slot-1', id), /valid backup ID/);
  }
});


test('loadSaveSession falls back from a future active slot to an existing compatible slot', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 9999, saveRevision: 12 });
  await database.put('slots', future, 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  await database.put('slots', baseSave({ points: 222 }), 'slot-2');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(loaded.unsupportedSlotId, 'slot-1');
  assert.equal(loaded.save.points, 222);
  assert.deepEqual(await database.get('slots', 'slot-1'), future);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-2');
});

test('loadSaveSession selects the first compatible slot and skips other future slots', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 1000 }), 'slot-1');
  await slots.createSaveSlot('Future', 'slot-2');
  await slots.createSaveSlot('Compatible', 'slot-3');
  await database.put('slots', baseSave({ version: 999, points: 2000 }), 'slot-2');
  await database.put('slots', baseSave({ points: 3000 }), 'slot-3');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-3');
  assert.equal(loaded.unsupportedSlotId, 'slot-1');
  assert.equal(loaded.save.points, 3000);
});

test('loadSaveSession creates a fresh slot from supported legacy state when no compatible slot exists', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 9999, saveRevision: 5 });
  const legacy = baseSave({ version: 9, points: 444, saveRevision: 99 });
  await database.put('slots', future, 'slot-1');
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.notEqual(loaded.slotId, 'slot-1');
  assert.match(loaded.slotId, /^slot-/);
  assert.equal(loaded.unsupportedSlotId, 'slot-1');
  assert.equal(loaded.save.points, 444);
  assert.equal(loaded.save.saveRevision, 0);
  assert.deepEqual(await database.get('slots', 'slot-1'), future);
  assert.equal(await database.get('slots', loaded.slotId).then(Boolean), true);
  assert.equal(await database.get('state', 'current'), undefined);
  assert.equal(await database.get('appMeta', 'activeSlotId'), loaded.slotId);
});

test('legacy migration into a fresh slot still writes when its schema is already current', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  const legacy = baseSave({ version: 9, points: 555, saveRevision: 0 });
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.notEqual(loaded.slotId, 'slot-1');
  assert.equal((await database.get('slots', loaded.slotId)).points, 555);
});

test('loadSaveSession preserves a future legacy-state record when it opens another compatible slot', async () => {
  const database = await fresh();
  const futureLegacy = baseSave({ version: 999, points: 8888 });
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  await database.put('state', futureLegacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.deepEqual(await database.get('state', 'current'), futureLegacy);
});

test('loadSaveSession refuses two future-version save sources without deleting either', async () => {
  const database = await fresh();
  const futureSlot = baseSave({ version: 999, points: 9999 });
  const futureLegacy = baseSave({ version: 1000, points: 8888 });
  await database.put('slots', futureSlot, 'slot-1');
  await database.put('state', futureLegacy, 'current');
  await assert.rejects(() => saveState.loadSaveSession(), /newer or unsupported version/);
  assert.deepEqual(await database.get('slots', 'slot-1'), futureSlot);
  assert.deepEqual(await database.get('state', 'current'), futureLegacy);
});

test('loadSaveSession refuses a future active slot when no compatible slot or legacy save exists', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 9999 });
  await database.put('slots', future, 'slot-1');
  await assert.rejects(() => saveState.loadSaveSession(), /newer or unsupported version/);
  assert.deepEqual(await database.get('slots', 'slot-1'), future);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
});

test('future active slot fallback does not modify the compatible save before migration', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 9999 });
  const compatible = baseSave({ version: 8, points: 333, saveRevision: 4 });
  await database.put('slots', future, 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  await database.put('slots', compatible, 'slot-2');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(loaded.save.saveRevision, 5);
  assert.deepEqual(await database.get('slots', 'slot-1'), future);
  assert.equal((await database.get('slots', 'slot-2')).points, 333);
});

test('future active slot fallback preserves the future legacy record while keeping compatible progress', async () => {
  const database = await fresh();
  const futureLegacy = baseSave({ version: 999, points: 7777 });
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  await database.put('slots', baseSave({ points: 222 }), 'slot-2');
  await database.put('state', futureLegacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.save.points, 222);
  assert.deepEqual(await database.get('state', 'current'), futureLegacy);
});

test('future active slot fallback rolls back pointer changes if new-slot creation fails', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 9999 });
  const legacy = baseSave({ version: 9, points: 444 });
  await database.put('slots', future, 'slot-1');
  await database.put('state', legacy, 'current');
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => saveState.loadSaveSession()), /Injected IndexedDB write failure/);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
  assert.deepEqual(await database.get('slots', 'slot-1'), future);
  assert.deepEqual(await database.get('state', 'current'), legacy);
  assert.equal((await database.getAllKeys('slots')).length, 1);
});

test('future active slot fallback rolls back pointer changes if metadata write fails', async () => {
  const database = await fresh();
  const future = baseSave({ version: 999, points: 9999 });
  const legacy = baseSave({ version: 9, points: 444 });
  await database.put('slots', future, 'slot-1');
  await database.put('state', legacy, 'current');
  await assert.rejects(() => withStoreMethodFailure('appMeta', 'put', () => saveState.loadSaveSession()), /Injected IndexedDB write failure/);
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
  assert.deepEqual(await database.get('slots', 'slot-1'), future);
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('loadSaveSession reports no unsupported slot when the active save is compatible', async () => {
  await fresh();
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-1');
  assert.equal(loaded.unsupportedSlotId, null);
});

test('loadSaveSession repairs a malformed pointer before selecting a future slot fallback', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  await database.put('appMeta', ' slot-missing ', 'activeSlotId');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(loaded.unsupportedSlotId, 'slot-1');
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-2');
});

test('loadSaveSession keeps a future slot visible after opening a compatible fallback', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  await saveState.loadSaveSession();
  const listed = await slots.listSaveSlots({ createDefault: false });
  assert.equal(listed.find(item => item.id === 'slot-1').supported, false);
  assert.equal(listed.find(item => item.id === 'slot-2').active, true);
});

test('fresh-slot recovery can immediately autosave to the generated compatible slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  await database.put('state', baseSave({ version: 9, points: 444 }), 'current');
  const loaded = await saveState.loadSaveSession();
  const revision = await saveState.saveGame({ ...loaded.save, points: 500 }, loaded.slotId);
  assert.equal(revision, 1);
  assert.equal((await database.get('slots', loaded.slotId)).points, 500);
  assert.deepEqual((await database.get('slots', 'slot-1')).version, 999);
});

test('fresh-slot recovery retains the unsupported slot name and payload without normalization', async () => {
  const database = await fresh();
  const future = { ...baseSave({ version: 999, points: 9999 }), slotName: 'Future Slot', extraFutureField: { keep: true } };
  await database.put('slots', future, 'slot-1');
  await database.put('state', baseSave({ version: 9, points: 444 }), 'current');
  const loaded = await saveState.loadSaveSession();
  const preserved = await database.get('slots', 'slot-1');
  assert.equal(loaded.unsupportedSlotId, 'slot-1');
  assert.deepEqual(preserved, future);
  assert.deepEqual(preserved.extraFutureField, { keep: true });
});


test('loadSaveSession removes a legacy copy when gameplay payloads match despite metadata differences', async () => {
  const database = await fresh();
  const slot = baseSave({ points: 100, saveRevision: 4 });
  const legacy = { ...baseSave({ points: 100, saveRevision: 99 }), slotName: 'Legacy Name', createdAt: 1, lastSeen: 2 };
  await database.put('slots', slot, 'slot-1');
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.equal(await database.get('state', 'current'), undefined);
});

test('loadSaveSession preserves legacy progress when points differ from the active slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  const legacy = baseSave({ points: 200 });
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('loadSaveSession preserves legacy progress when generator counts differ', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ generatorCounts: [1, 0] }), 'slot-1');
  const legacy = baseSave({ generatorCounts: [0, 5] });
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('loadSaveSession preserves legacy progress when achievements differ', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ achievements: ['first-tap'] }), 'slot-1');
  const legacy = baseSave({ achievements: ['first-generator'] });
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('loadSaveSession preserves legacy team progression when it differs from the active slot', async () => {
  const database = await fresh();
  const slot = baseSave({ team: { employees: ['alex'], resting: [], slots: 2, levels: { alex: 1 } } });
  delete slot.worldState.teams;
  await database.put('slots', slot, 'slot-1');
  const legacy = baseSave({ team: { employees: ['alex'], resting: [], slots: 2, levels: { alex: 4 } } });
  delete legacy.worldState.teams;
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('loadSaveSession preserves legacy event read progress when it differs from the active slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ eventReadState: { 'event-a': true } }), 'slot-1');
  const legacy = baseSave({ eventReadState: { 'event-b': true } });
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('loadSaveSession preserves legacy minigame records when they differ from the active slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ minigameRecords: { 'arcade-a': { bestScore: 10, runs: 1 } } }), 'slot-1');
  const legacy = baseSave({ minigameRecords: { 'arcade-a': { bestScore: 99, runs: 5 } } });
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('loadSaveSession preserves unknown legacy extension data when it differs from the slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  const legacy = { ...baseSave({ points: 100 }), legacyExtension: { recoverable: true } };
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('future active slot fallback preserves distinct legacy progress beside a compatible slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  await database.put('slots', baseSave({ points: 100 }), 'slot-2');
  const legacy = baseSave({ points: 200 });
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(loaded.save.points, 100);
  assert.deepEqual(await database.get('state', 'current'), legacy);
});

test('future active slot fallback removes an identical supported legacy duplicate', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ version: 999, points: 9999 }), 'slot-1');
  await slots.createSaveSlot('Compatible', 'slot-2');
  const compatible = baseSave({ points: 100, saveRevision: 4 });
  const legacy = { ...baseSave({ points: 100, saveRevision: 99 }), createdAt: 1, lastSeen: 2 };
  await database.put('slots', compatible, 'slot-2');
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-2');
  assert.equal(await database.get('state', 'current'), undefined);
});

test('legacy-only startup migration removes the source only after the slot write completes', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  const legacy = baseSave({ version: 8, points: 321 });
  await database.put('state', legacy, 'current');
  await assert.rejects(() => withStoreMethodFailure('slots', 'put', () => saveState.loadSaveSession()), /Injected IndexedDB write failure/);
  assert.deepEqual(await database.get('state', 'current'), legacy);
  assert.equal(await database.get('slots', 'slot-1'), undefined);
});

test('legacy-only startup migration writes the current schema into the default slot', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  const legacy = baseSave({ version: 9, points: 321 });
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.slotId, 'slot-1');
  assert.equal((await database.get('slots', 'slot-1')).points, 321);
  assert.equal(await database.get('state', 'current'), undefined);
});

test('active slot and legacy source are compared after normalization before duplicate cleanup', async () => {
  const database = await fresh();
  const slot = baseSave({ points: 123, generatorCounts: [1] });
  const legacy = { ...baseSave({ points: 123, generatorCounts: [1] }), saveRevision: 50, slotName: 'Old Name' };
  await database.put('slots', slot, 'slot-1');
  await database.put('state', legacy, 'current');
  await saveState.loadSaveSession();
  assert.equal(await database.get('state', 'current'), undefined);
});

test('loadSaveSession never deletes an unsupported legacy save while using another supported slot', async () => {
  const database = await fresh();
  const futureLegacy = baseSave({ version: 999, points: 8888 });
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  await database.put('state', futureLegacy, 'current');
  await saveState.loadSaveSession();
  assert.deepEqual(await database.get('state', 'current'), futureLegacy);
});

test('legacy source preservation keeps the selected slot revision migration-safe', async () => {
  const database = await fresh();
  const slot = baseSave({ points: 100, saveRevision: 6 });
  const legacy = baseSave({ points: 200, saveRevision: 8 });
  await database.put('slots', slot, 'slot-1');
  await database.put('state', legacy, 'current');
  const loaded = await saveState.loadSaveSession();
  assert.equal(loaded.save.saveRevision, 7);
  assert.equal((await database.get('slots', 'slot-1')).saveRevision, 7);
  assert.deepEqual(await database.get('state', 'current'), legacy);
});


test('resetDatabase backs up distinct legacy progress beside the active slot', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  const legacy = baseSave({ points: 200 });
  await database.put('state', legacy, 'current');
  await saveState.resetDatabase();
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 2);
  assert.equal(backups.find(item => item.reason === 'before-reset').save.points, 100);
  assert.equal(backups.find(item => item.reason === 'before-reset-legacy').save.points, 200);
  assert.equal(await database.get('state', 'current'), undefined);
});

test('resetDatabase backs up distinct legacy generator progress separately', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ generatorCounts: [1, 0] }), 'slot-1');
  await database.put('state', baseSave({ generatorCounts: [0, 5] }), 'current');
  await saveState.resetDatabase();
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 2);
  assert.deepEqual(backups.find(item => item.reason === 'before-reset-legacy').save.generatorCounts.slice(0, 2), [0, 5]);
});

test('resetDatabase backs up distinct legacy achievement progress separately', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ achievements: ['first-tap'] }), 'slot-1');
  await database.put('state', baseSave({ achievements: ['first-generator'] }), 'current');
  await saveState.resetDatabase();
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 2);
  assert.deepEqual(backups.find(item => item.reason === 'before-reset-legacy').save.achievements, ['first-generator']);
});

test('resetDatabase creates only one backup when legacy progress duplicates the active slot', async () => {
  const database = await fresh();
  const slot = baseSave({ points: 100, saveRevision: 4 });
  const legacy = { ...baseSave({ points: 100, saveRevision: 99 }), slotName: 'Old Name', createdAt: 1, lastSeen: 2 };
  await database.put('slots', slot, 'slot-1');
  await database.put('state', legacy, 'current');
  await saveState.resetDatabase();
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 1);
  assert.equal(backups[0].reason, 'before-reset');
});

test('resetDatabase compares legacy and active progress without metadata-only differences', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 100, saveRevision: 1 }), 'slot-1');
  await database.put('state', { ...baseSave({ points: 100, saveRevision: 50 }), slotName: 'Legacy', createdAt: 1 }, 'current');
  await saveState.resetDatabase();
  assert.equal(await database.count('backups'), 1);
});

test('resetDatabase preserves a future legacy save while resetting a supported active slot', async () => {
  const database = await fresh();
  const futureLegacy = baseSave({ version: 999, points: 8888 });
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  await database.put('state', futureLegacy, 'current');
  await saveState.resetDatabase();
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
  assert.deepEqual(await database.get('state', 'current'), futureLegacy);
  assert.equal(await database.count('backups'), 1);
});

test('resetDatabase refuses a future legacy save when no supported slot exists', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  const futureLegacy = baseSave({ version: 999, points: 8888 });
  await database.put('state', futureLegacy, 'current');
  await assert.rejects(() => saveState.resetDatabase(), /newer or unsupported version/);
  assert.deepEqual(await database.get('state', 'current'), futureLegacy);
  assert.equal(await database.get('slots', 'slot-1'), undefined);
});

test('resetDatabase backs up legacy-only progress before clearing its source', async () => {
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  const legacy = baseSave({ version: 9, points: 321 });
  await database.put('state', legacy, 'current');
  await saveState.resetDatabase();
  assert.equal((await database.get('backups', 1)).save.points, 321);
  assert.equal(await database.get('state', 'current'), undefined);
  assert.equal((await database.get('slots', 'slot-1')).points, DEFAULT_SAVE.points);
});

test('resetDatabase preserves legacy-only backup checksums', async () => {
  const { checksumSaveData } = await import('../src/database/save-normalization.js');
  const database = await fresh();
  await database.delete('slots', 'slot-1');
  const legacy = baseSave({ version: 9, points: 321 });
  await database.put('state', legacy, 'current');
  await saveState.resetDatabase();
  const backup = (await slots.listSaveBackups('slot-1'))[0];
  assert.equal(backup.checksum, checksumSaveData(backup.save));
});

test('resetDatabase retains distinct legacy backup reasons and payloads', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 10 }), 'slot-1');
  await database.put('state', baseSave({ points: 20 }), 'current');
  await saveState.resetDatabase();
  const backups = await slots.listSaveBackups('slot-1');
  assert.deepEqual(new Set(backups.map(item => item.reason)), new Set(['before-reset', 'before-reset-legacy']));
});

test('resetDatabase keeps the active slot pointer stable while preserving a legacy backup', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 10 }), 'slot-1');
  await database.put('state', baseSave({ points: 20 }), 'current');
  await saveState.resetDatabase();
  assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-1');
  assert.equal((await getSlot()).points, DEFAULT_SAVE.points);
  assert.equal(await database.count('backups'), 2);
});

test('resetDatabase increments the active revision once when it backs up distinct legacy data', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 10, saveRevision: 4 }), 'slot-1');
  await database.put('state', baseSave({ points: 20 }), 'current');
  await saveState.resetDatabase();
  assert.equal((await getSlot()).saveRevision, 5);
});

test('resetDatabase trims both new backups under the normal per-slot retention limit', async () => {
  const database = await fresh();
  for (let i = 0; i < 19; i++) await addBackup('slot-1', baseSave({ points: i }), i + 1);
  await database.put('slots', baseSave({ points: 100 }), 'slot-1');
  await database.put('state', baseSave({ points: 200 }), 'current');
  await saveState.resetDatabase();
  const backups = await slots.listSaveBackups('slot-1');
  assert.equal(backups.length, 20);
  assert.ok(backups.some(item => item.reason === 'before-reset'));
  assert.ok(backups.some(item => item.reason === 'before-reset-legacy'));
});

test('resetDatabase does not clear future legacy data when the active slot is valid', async () => {
  const database = await fresh();
  const futureLegacy = baseSave({ version: 999, points: 3333 });
  await database.put('slots', baseSave({ points: 44 }), 'slot-1');
  await database.put('state', futureLegacy, 'current');
  await saveState.resetDatabase();
  assert.deepEqual(await database.get('state', 'current'), futureLegacy);
});

test('resetDatabase keeps distinct legacy data recoverable even when current slot metadata differs', async () => {
  const database = await fresh();
  await database.put('slots', baseSave({ points: 55, slotName: 'Main' }), 'slot-1');
  const legacy = baseSave({ points: 66, slotName: 'Old' });
  await database.put('state', legacy, 'current');
  await saveState.resetDatabase();
  const legacyBackup = (await slots.listSaveBackups('slot-1')).find(item => item.reason === 'before-reset-legacy');
  assert.equal(legacyBackup.save.points, 66);
  assert.equal(legacyBackup.save.slotName, 'Old');
});


test('live autosaves and resets are mirrored to the selected platform save backend', async () => {
  await fresh();
  const revision = await saveState.saveGame(baseSave({ points: 9876, saveRevision: 0 }), 'slot-1');
  let snapshot = await readPlatformSaveSlots();
  assert.equal(snapshot.activeSlotId, 'slot-1');
  assert.equal(snapshot.slots.length, 1);
  assert.equal(snapshot.slots[0].save.points, 9876);
  assert.equal(snapshot.slots[0].save.saveRevision, revision);

  await saveState.resetDatabase();
  snapshot = await readPlatformSaveSlots();
  assert.equal(snapshot.activeSlotId, 'slot-1');
  assert.equal(snapshot.slots[0].save.points, DEFAULT_SAVE.points);
  assert.equal(snapshot.slots[0].save.saveRevision, revision + 1);
});


test('concurrent platform syncs cannot let an older slow write overwrite a newer save', async () => {
  const database = await fresh();
  const previousCapacitor = globalThis.Capacitor;
  let stored = null;
  let writeCount = 0;
  let announceFirstWrite;
  let releaseFirstWrite;
  const firstWriteStarted = new Promise(resolve => { announceFirstWrite = resolve; });
  const firstWriteGate = new Promise(resolve => { releaseFirstWrite = resolve; });
  globalThis.Capacitor = {
    getPlatform: () => 'android',
    Plugins: {
      SaveStorage: {
        async read() { return stored == null ? { found: false } : { found: true, value: stored }; },
        async write({ value }) {
          writeCount += 1;
          if (writeCount === 1) {
            announceFirstWrite();
            await firstWriteGate;
          }
          stored = value;
          return { written: true };
        },
        async remove() { stored = null; return { deleted: true }; }
      }
    }
  };
  try {
    await database.put('slots', baseSave({ points: 111 }), 'slot-1');
    const olderSync = syncPlatformSaveSlotsFromIndexedDb();
    await firstWriteStarted;

    await database.put('slots', baseSave({ points: 222 }), 'slot-1');
    const newerSync = syncPlatformSaveSlotsFromIndexedDb();
    releaseFirstWrite();
    await Promise.all([olderSync, newerSync]);

    const finalSnapshot = JSON.parse(stored);
    assert.equal(finalSnapshot.slots[0].save.points, 222);
    assert.equal(writeCount, 2);
  } finally {
    releaseFirstWrite();
    if (previousCapacitor === undefined) delete globalThis.Capacitor;
    else globalThis.Capacitor = previousCapacitor;
  }
});


test('platform storage restores all valid save slots after the local IndexedDB slot cache is cleared', async () => {
  const previousCapacitor = globalThis.Capacitor;
  let stored = null;
  globalThis.Capacitor = {
    getPlatform: () => 'android',
    Plugins: {
      SaveStorage: {
        async read() { return stored == null ? { found: false } : { found: true, value: stored }; },
        async write({ value }) { stored = value; return { written: true }; },
        async remove() { stored = null; return { deleted: true }; }
      }
    }
  };
  try {
    await writePlatformSaveSlots({
      activeSlotId: 'slot-2',
      slots: [
        { id: 'slot-1', save: baseSave({ points: 100, saveRevision: 4 }) },
        { id: 'slot-2', save: baseSave({ points: 900, saveRevision: 8 }) }
      ]
    });
    const database = await fresh();
    const clear = database.transaction(['slots', 'appMeta'], 'readwrite');
    clear.objectStore('slots').clear();
    clear.objectStore('appMeta').delete('activeSlotId');
    await clear.done;

    const result = await initializePlatformSaveStorage();
    assert.equal(result.slotCount, 2);
    assert.equal((await database.get('slots', 'slot-1')).points, 100);
    assert.equal((await database.get('slots', 'slot-2')).points, 900);
    assert.equal(await database.get('appMeta', 'activeSlotId'), 'slot-2');
  } finally {
    if (previousCapacitor === undefined) delete globalThis.Capacitor;
    else globalThis.Capacitor = previousCapacitor;
  }
});

test('durable deletion tombstones prevent intentionally deleted slots from being restored', async () => {
  const previousCapacitor = globalThis.Capacitor;
  let stored = null;
  globalThis.Capacitor = {
    getPlatform: () => 'android',
    Plugins: {
      SaveStorage: {
        async read() { return stored == null ? { found: false } : { found: true, value: stored }; },
        async write({ value }) { stored = value; return { written: true }; },
        async remove() { stored = null; return { deleted: true }; }
      }
    }
  };
  try {
    const database = await fresh();
    await slots.createSaveSlot('Second slot', 'slot-2');
    await writePlatformSaveSlots({
      activeSlotId: 'slot-1',
      slots: [
        { id: 'slot-1', save: baseSave({ points: 100, saveRevision: 4 }) },
        { id: 'slot-2', save: baseSave({ points: 900, saveRevision: 8 }) }
      ]
    });
    await slots.deleteSaveSlot('slot-2');
    let snapshot = await readPlatformSaveSlots();
    assert.ok(snapshot.deletedSlotIds.includes('slot-2'));
    assert.equal(snapshot.slots.some(item => item.id === 'slot-2'), false);

    const clear = database.transaction(['slots', 'appMeta'], 'readwrite');
    clear.objectStore('slots').clear();
    clear.objectStore('appMeta').delete('activeSlotId');
    await clear.done;
    await initializePlatformSaveStorage();
    assert.equal(await database.get('slots', 'slot-2'), undefined);
    assert.equal((await database.get('slots', 'slot-1')).points, DEFAULT_SAVE.points);
  } finally {
    if (previousCapacitor === undefined) delete globalThis.Capacitor;
    else globalThis.Capacitor = previousCapacitor;
  }
});

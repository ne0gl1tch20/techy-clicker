import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const slots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
const slotIdentity = await readFile(new URL('../src/database/save-slot-identity.js', import.meta.url), 'utf8');
const saveState = await readFile(new URL('../src/database/save-state.js', import.meta.url), 'utf8');
const normalization = await readFile(new URL('../src/database/save-normalization.js', import.meta.url), 'utf8');
const progression = await readFile(new URL('../src/core/progression.js', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const managerSource = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
const saveSlotViews = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
const slotFileHandlerStart = managerSource.indexOf("$('#save-slot-import-file')?.addEventListener");
const backupFileHandlerStart = managerSource.indexOf("$('#save-backup-import-file')?.addEventListener");
const slotFileHandler = managerSource.slice(slotFileHandlerStart, backupFileHandlerStart);
const backupFileHandler = managerSource.slice(backupFileHandlerStart);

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
  assert.match(remove, /transaction\(\['slots', 'appMeta', 'backups'\], 'readwrite'\)/);
  assert.match(remove, /await metadata\.get\('activeSlotId'\)/);
  assert.match(remove, /if \(id === active\)/);
  assert.match(remove, /await slots\.delete\(id\)/);
  assert.match(remove, /await transaction\.done/);
});

test('gameplay autosaves commit the active slot payload in a single IndexedDB transaction', () => {
  const save = saveState.slice(saveState.indexOf('export async function saveGame'), saveState.indexOf('export async function resetDatabase'));
  assert.match(save, /database\.transaction\(\['slots', 'appMeta'\], 'readwrite'\)/);
  assert.match(save, /metadata\.get\('activeSlotId'\)/);
  assert.match(save, /resolveActiveSaveSlotId\(storedActiveSlotId, slotIds\)/);
  assert.match(save, /expectedSlotId && activeSlotId !== expectedSlotId/);
  assert.match(save, /await slots\.put\([\s\S]*?activeSlotId\)/);
  assert.match(save, /await transaction\.done/);
});

test('save normalization merges legacy Save Slot progression into the single Save Rank record', () => {
  assert.match(normalization, /const legacySlot = merged\.slotProgression/);
  assert.match(normalization, /rank\.rank = legacySlotRank/);
  assert.match(normalization, /rank\.lifetimeExp = Math\.max/);
  assert.match(normalization, /delete merged\.slotProgression/);
  assert.match(progression, /export function normalizeSaveRank/);
  assert.match(progression, /export function getSaveRankBonuses/);
});

test('resetting a slot atomically backs up and resets the active slot while clearing events', () => {
  const reset = saveState.slice(saveState.indexOf('export async function resetDatabase'));
  assert.ok(reset.includes("database.transaction(['slots', 'appMeta', 'backups', 'events', 'state'], 'readwrite')"));
  assert.ok(reset.includes("metadata.get('activeSlotId')"));
  assert.ok(reset.includes('resolveActiveSaveSlotId(storedActiveSlotId, slotIds)'));
  assert.ok(reset.includes("await slots.get(activeSlotId)"));
  assert.ok(reset.includes("await backups.add({"));
  assert.ok(reset.includes("reason: 'before-reset'"));
  assert.ok(reset.includes('const snapshot = normalizeSaveData(current)'));
  assert.ok(reset.includes('save: snapshot'));
  assert.ok(reset.includes('checksum: checksumSaveData(snapshot)'));
  assert.ok(reset.includes("await slots.put({"));
  assert.ok(reset.includes("await events.clear()"));
  assert.ok(reset.includes("legacyState.getAllKeys()"));
  assert.ok(reset.includes("legacyState.delete(legacyKeys[index])"));;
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
  assert.match(load, /metadata\.get\('activeSlotId'\)/);
  assert.match(load, /resolveActiveSaveSlotId\(storedActiveSlotId, slotIds\)/);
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
  assert.ok(exportBlock.includes('schemaVersion: SAVE_EXPORT_SCHEMA_VERSION'));
  assert.ok(slots.includes('const SAVE_EXPORT_SCHEMA_VERSION = 2'));
  assert.ok(exportBlock.includes('const snapshot = normalizeSaveData(save)'));
  assert.ok(exportBlock.includes('save: snapshot'));
  assert.ok(exportBlock.includes('checksum: checksumSaveData(snapshot)'));
});

test('save import rejects malformed and future schemas before opening a write transaction', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(imported.includes("JSON.parse(json)"));
  assert.ok(imported.includes('parsed.schemaVersion > SAVE_EXPORT_SCHEMA_VERSION'));
  assert.ok(imported.includes('isValidSavePayload(rawSave)'));
  assert.ok(imported.includes('parsed?.format && !isEnvelope'));
  assert.ok(imported.indexOf('parsed.schemaVersion > SAVE_EXPORT_SCHEMA_VERSION') < imported.indexOf("database.transaction(['slots', 'backups'], 'readwrite')"));
  assert.ok(imported.includes('normalizeSaveData(rawSave)'));
});

test('recovery paths validate backup payloads and keep backup plus replacement in one transaction', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function listSaveBackups'));
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(restore.includes('tx.abort()'));
  assert.ok(restore.includes('isValidSavePayload(backup.save)'));
  assert.ok(restore.includes("reason: 'before-restore'"));
  assert.ok(imported.includes("reason: 'before-import'"));
  assert.ok(imported.includes('await tx.done'));
});


test('deleting a save slot removes its backup history atomically', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.ok(remove.includes("database.transaction(['slots', 'appMeta', 'backups'], 'readwrite')"));
  assert.ok(remove.includes("transaction.objectStore('backups')"));
  assert.ok(remove.includes('getBackupsForSlot(backups, id)'));
  assert.ok(remove.includes('for (const backup of slotBackups) await backups.delete(backup.id)'));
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


test('slot IDs are validated before database operations', () => {
  assert.ok(slots.includes('function validateSlotId(id)'));
  assert.ok(slots.includes('if (!isValidSaveSlotId(id))'));
  assert.ok(slots.includes("import { isValidSaveSlotId, resolveActiveSaveSlotId }"));
  for (const name of ['createSaveSlot', 'renameSaveSlot', 'setActiveSaveSlot', 'duplicateSaveSlot', 'deleteSaveSlot', 'exportSaveSlot', 'importSaveSlot']) {
    const start = slots.indexOf('export async function ' + name);
    assert.ok(start >= 0, name + ' exists');
    assert.ok(slots.slice(start, start + 180).includes('validateSlotId(id)'), name + ' validates ID');
  }
});

test('slot names are trimmed and bounded to the UI metadata limit', () => {
  assert.ok(slots.includes('const MAX_SLOT_NAME_LENGTH = 32'));
  assert.ok(slots.includes('function normalizeSlotName(name'));
  assert.ok(slots.includes("replace(/[\\u0000-\\u001f\\u007f]/g, ' ')"));
  assert.ok(slots.includes("replace(/\\s+/g, ' ')"));
  assert.ok(slots.includes('clean(name).slice(0, MAX_SLOT_NAME_LENGTH)'));
});

test('renaming a missing slot aborts and settles its transaction before throwing', () => {
  const rename = slots.slice(slots.indexOf('export async function renameSaveSlot'), slots.indexOf('export async function setActiveSaveSlot'));
  assert.ok(rename.includes('transaction.abort()'));
  assert.ok(rename.includes('try { await transaction.done; } catch {}'));
  assert.ok(rename.includes("throw new Error('Save slot not found.')"));
});

test('deleting a nonexistent slot is rejected without deleting orphan backups', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.ok(remove.includes('if (!keys.includes(id))'));
  assert.ok(remove.includes("throw new Error('Save slot not found.')"));
  assert.ok(remove.includes('transaction.abort()'));
});

test('slot deletion removes only backups belonging to the selected slot', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.ok(remove.includes('const slotBackups = await getBackupsForSlot(backups, id)'));
  assert.ok(remove.includes('for (const backup of slotBackups) await backups.delete(backup.id)'));
});

test('delete-all clears legacy progress and recovery backups while recreating Slot 1', () => {
  const removeAll = slots.slice(slots.indexOf('export async function deleteAllSaveSlots'), slots.indexOf('export async function exportSaveSlot'));
  assert.ok(removeAll.includes("['slots', 'events', 'appMeta', 'backups', 'state']"));
  assert.ok(removeAll.includes("tx.objectStore('backups').clear()"));
  assert.ok(removeAll.includes("tx.objectStore('state').clear()"));
  assert.ok(removeAll.includes("'slot-1'"));
  assert.ok(removeAll.includes("tx.objectStore('appMeta').put('slot-1', 'activeSlotId')"));
});

test('import rejects unknown envelope formats instead of treating them as raw saves', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(imported.includes("parsed?.format && !isEnvelope"));
  assert.ok(imported.includes("This file is not a Techy Clicker save."));
});

test('save payload validation rejects negative points and invalid generator counts', () => {
  assert.ok(normalization.includes('export function isValidSavePayload(save)'));
  assert.ok(normalization.includes('typeof save.points === \'number\''));
  assert.ok(normalization.includes('save.points >= 0'));
  assert.ok(normalization.includes('save.generatorCounts.every'));
  assert.ok(normalization.includes('export function isValidLiveSaveState(save)'));
  assert.ok(normalization.includes('save.generatorCounts.every(value => Number.isSafeInteger(value))'));
  assert.ok(saveState.includes('isValidLiveSaveState(state)'));
  assert.ok(normalization.includes('Number.isFinite(value) && value >= 0'));
  assert.ok(normalization.includes('export function isValidLiveSaveState(save)'));
  assert.ok(saveState.includes('isValidLiveSaveState(state)'));
  assert.ok(normalization.includes('value <= Number.MAX_SAFE_INTEGER'));
  assert.ok(normalization.includes('currencyStateValue(toCurrencyBigInt(merged.points))'));
});

test('imports and restores cap backup history at twenty entries per slot', () => {
  assert.ok(slots.includes('const MAX_BACKUPS_PER_SLOT = 20'));
  assert.ok(slots.includes('async function trimSlotBackups'));
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function listSaveBackups'));
  assert.ok(imported.includes('await trimSlotBackups(backups, id)'));
  assert.ok(restore.includes('await trimSlotBackups(backups, slotId)'));
});

test('reset backup history is bounded independently for the active slot', () => {
  assert.ok(saveState.includes('const MAX_BACKUPS_PER_SLOT = 20'));
  assert.ok(saveState.includes('async function trimResetBackups'));
  const reset = saveState.slice(saveState.indexOf('export async function resetDatabase'));
  assert.ok(reset.includes('await trimResetBackups(backups, activeSlotId)'));
});

test('backup listing has stable newest-first ordering when timestamps tie', () => {
  const listing = slots.slice(slots.indexOf('export async function listSaveBackups'), slots.indexOf('export async function pruneSaveBackups'));
  assert.ok(listing.includes('backups.sort(compareBackupsNewestFirst)'));
});

test('backup pruning validates slot filters and clamps retention to one through one hundred', () => {
  const prune = slots.slice(slots.indexOf('export async function pruneSaveBackups'), slots.indexOf('export async function getActiveSaveSlotId'));
  assert.ok(prune.includes('if (slotId !== null) validateSlotId(slotId)'));
  assert.ok(prune.includes('Math.max(1, Math.min(100'));
  assert.ok(prune.includes('Number.isFinite(requested)'));
});

test('backup restoration validates numeric backup IDs before database lookup', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function listSaveBackups'));
  assert.ok(slots.includes('function validateBackupId(backupId)'));
  assert.ok(slots.includes('Number.isSafeInteger(id)'));
  assert.ok(restore.includes('backupId = validateBackupId(backupId)'));
  assert.ok(restore.includes('await backups.get(backupId)'));
});

test('backup restoration rejects malformed payloads with the shared save validator', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function listSaveBackups'));
  assert.ok(restore.includes('!isValidSavePayload(backup.save)'));
  assert.ok(restore.includes('tx.abort()'));
});

test('duplicate and imported slot names preserve the same bounded metadata contract', () => {
  const duplicate = slots.slice(slots.indexOf('export async function duplicateSaveSlot'), slots.indexOf('export async function deleteSaveSlot'));
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(duplicate.includes('normalizeSlotName(name'));
  assert.ok(imported.includes('normalizeSlotName(save.slotName'));
});

test('delete-all operation is atomic across saves, events, backups, legacy state and active pointer', () => {
  const removeAll = slots.slice(slots.indexOf('export async function deleteAllSaveSlots'), slots.indexOf('export async function exportSaveSlot'));
  assert.ok(removeAll.includes("database.transaction(['slots', 'events', 'appMeta', 'backups', 'state'], 'readwrite')"));
  assert.ok(removeAll.includes('await tx.done'));
});


test('save checksum helpers provide deterministic corruption detection', () => {
  assert.ok(normalization.includes('export function checksumSaveData(save)'));
  assert.ok(normalization.includes('export function hasValidSaveChecksum(save, checksum)'));
  assert.ok(normalization.includes('fnv1a32:'));
  assert.ok(normalization.includes('checksum === checksumSaveData(save)'));
});

test('backup restore verifies stored checksums but continues to accept legacy records', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function exportSaveBackup'));
  assert.ok(restore.includes('backup.checksum !== undefined'));
  assert.ok(restore.includes('hasValidSaveChecksum(backup.save, backup.checksum)'));
});

test('backup export verifies stored checksums before producing a portable file', () => {
  const exported = slots.slice(slots.indexOf('export async function exportSaveBackup'), slots.indexOf('export async function importSaveBackup'));
  assert.ok(exported.includes('hasValidSaveChecksum(backup.save, backup.checksum)'));
  assert.ok(exported.includes('checksum: checksumSaveData(snapshot)'));
});

test('backup import verifies optional checksums and recomputes a checksum for stored data', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveBackup'), slots.indexOf('export async function deleteSaveBackup'));
  assert.ok(imported.includes('source.checksum !== undefined'));
  assert.ok(imported.includes('hasValidSaveChecksum(source.save, source.checksum)'));
  assert.ok(imported.includes('checksum: checksumSaveData(snapshot)'));
});

test('before-import and before-restore recovery snapshots are checksummed', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  const restored = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function exportSaveBackup'));
  assert.ok(imported.includes('checksum: checksumSaveData(snapshot)'));
  assert.ok(restored.includes('checksum: checksumSaveData(snapshot)'));
});

test('reset recovery snapshots are checksummed after normalization', () => {
  const reset = saveState.slice(saveState.indexOf('export async function resetDatabase'));
  assert.ok(reset.includes('const snapshot = normalizeSaveData(current)'));
  assert.ok(reset.includes('checksum: checksumSaveData(snapshot)'));
});

test('backup browser marks checksummed, legacy and damaged records distinctly', async () => {
  const render = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  assert.ok(render.includes("const hasChecksum = Object.prototype.hasOwnProperty.call(backup, 'checksum')"));
  assert.ok(render.includes("? 'DAMAGED' : hasChecksum ? 'VERIFIED' : 'LEGACY'"));
  assert.ok(saveSlotViews.includes("'data-integrity':backup.integrity.toLowerCase()"));
});

test('damaged backups disable restore and export while keeping deletion available', async () => {
  const render = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  assert.ok(render.includes("restorable:supported&&integrity!=='DAMAGED'"));
  assert.ok(render.includes("exportable:integrity!=='DAMAGED'"));
  assert.ok(saveSlotViews.includes("'data-backup-delete':String(backup.id)"));
  assert.ok(saveSlotViews.includes('save-backup-integrity'));
  assert.ok(saveSlotViews.includes('disabled:!backup.restorable'));
  assert.ok(saveSlotViews.includes('disabled:!backup.exportable'));
});


test('manual backup creation snapshots the slot atomically and enforces integrity', () => {
  const create = slots.slice(slots.indexOf('export async function createSaveBackup'), slots.indexOf('export async function exportSaveBackup'));
  assert.ok(create.includes("database.transaction(['slots', 'backups'], 'readwrite')"));
  assert.ok(create.includes('await slots.get(slotId)'));
  assert.ok(create.includes('isValidSavePayload(current)'));
  assert.ok(create.includes('checksum: checksumSaveData(snapshot)'));
  assert.ok(create.includes('await trimSlotBackups(backups, slotId)'));
  assert.ok(create.includes('await tx.done'));
});

test('autosave reports success or failure to operations that must not proceed on stale data', () => {
  const persist = main.slice(main.indexOf('async function persist()'), main.indexOf('const shopRenderers'));
  assert.ok(persist.includes('return true;'));
  assert.ok(persist.includes('return false;'));
});

test('manual backup creation is available from each slot and uses the active slot snapshot', () => {
  const render = managerSource.slice(managerSource.indexOf('async function renderSaveSlots'), managerSource.indexOf('function bindSlotActions'));
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  assert.ok(saveSlotViews.includes('data-slot-backup-create'));
  assert.ok(saveSlotViews.includes('CREATE BACKUP'));
  assert.ok(bind.includes("await createSaveBackup(id, 'manual')"));
  assert.ok(bind.includes('await persistRequired()'));
  assert.ok(bind.includes("await createSaveBackup(id, 'manual')"));
});


test('session startup never overwrites the current migrated save schema version', async () => {
  const session = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
  assert.ok(!session.includes('state.version = 5'));
});

test('critical save actions require a successful persist before destructive actions', () => {
  assert.ok(main.includes('return true;'));
  assert.ok(main.includes('return false;'));
  assert.ok(managerSource.includes('await deleteAllSaveSlots(); location.reload();'));
  assert.ok(!managerSource.includes('await persistRequired(); await deleteAllSaveSlots()'));
  assert.ok(managerSource.includes('if (id === await getActiveSaveSlotId()) await persistRequired();'));
});


test('save imports reject future inner schema versions instead of normalizing them down', () => {
  assert.ok(normalization.includes('export function isSupportedSavePayloadVersion(save)'));
  assert.ok(normalization.includes('save.version <= CURRENT_SAVE_VERSION'));
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  const backupImport = slots.slice(slots.indexOf('export async function importSaveBackup'), slots.indexOf('export async function deleteSaveBackup'));
  assert.ok(imported.includes('!isSupportedSavePayloadVersion(rawSave)'));
  assert.ok(backupImport.includes('!isSupportedSavePayloadVersion(source.save)'));
});


test('stored future-version backups cannot be restored or exported', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function exportSaveBackup'));
  const exported = slots.slice(slots.indexOf('export async function exportSaveBackup'), slots.indexOf('export async function importSaveBackup'));
  assert.ok(restore.includes('!isSupportedSavePayloadVersion(backup.save)'));
  assert.ok(exported.includes('!isSupportedSavePayloadVersion(backup.save)'));
});

test('save export refuses a future inner save version', () => {
  const exported = slots.slice(slots.indexOf('export async function exportSaveSlot'), slots.indexOf('export async function importSaveSlot'));
  assert.ok(exported.includes('!isSupportedSavePayloadVersion(save)'));
});

test('backup UI marks future schema versions as damaged and disables recovery actions', async () => {
  const manager = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  assert.ok(manager.includes('!isSupportedSavePayloadVersion(backup.save)'));
  assert.ok(manager.includes("restorable:supported&&integrity!=='DAMAGED'"));
  assert.ok(manager.includes("exportable:integrity!=='DAMAGED'"));
  assert.ok(saveSlotViews.includes('disabled:!backup.restorable'));
  assert.ok(saveSlotViews.includes('disabled:!backup.exportable'));
});


test('startup refuses to normalize or overwrite future-version save payloads', () => {
  const load = saveState.slice(saveState.indexOf('export async function loadSaveSession'), saveState.indexOf('export async function saveGame'));
  assert.ok(load.includes('!isSupportedSavePayloadVersion(saved)'));
  assert.ok(load.includes('transaction.abort()'));
  assert.ok(load.includes('newer or unsupported version of Techy Clicker'));
  assert.ok(load.indexOf('!isSupportedSavePayloadVersion(saved)') < load.indexOf('normalizeSaveData(saved)'));
});


test('autosave refuses to overwrite a slot whose schema is newer than the running app', () => {
  const save = saveState.slice(saveState.indexOf('export async function saveGame'), saveState.indexOf('export async function resetDatabase'));
  assert.ok(save.includes('!isSupportedSavePayloadVersion(existing)'));
  assert.ok(save.includes('transaction.abort()'));
  assert.ok(save.includes('updated by a newer or unsupported version'));
});


test('import restore and reset cannot overwrite future-version current slots', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  const restored = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function createSaveBackup'));
  const reset = saveState.slice(saveState.indexOf('export async function resetDatabase'));
  assert.ok(imported.includes('current && !isSupportedSavePayloadVersion(current)'));
  assert.ok(restored.includes('current && !isSupportedSavePayloadVersion(current)'));
  assert.ok(reset.includes('current && !isSupportedSavePayloadVersion(current)'));
  assert.ok(reset.includes('transaction.abort()'));
});


test('slot activation aborts when the selected save belongs to a newer version', () => {
  const activate = slots.slice(slots.indexOf('export async function setActiveSaveSlot'), slots.indexOf('export async function duplicateSaveSlot'));
  assert.ok(activate.includes('const existing = await slots.get(id)'));
  assert.ok(activate.includes('!isSupportedSavePayloadVersion(existing)'));
  assert.ok(activate.includes('transaction.abort()'));
  assert.ok(activate.includes('metadata.put(id, \'activeSlotId\')'));
});

test('slot inventory exposes compatibility without deleting unsupported saves', () => {
  const list = slots.slice(slots.indexOf('export async function listSaveSlots'), slots.indexOf('export async function createSaveSlot'));
  assert.ok(list.includes('supported: isSupportedSavePayloadVersion(save)'));
});

test('save slot UI labels unsupported entries and disables unsafe actions', () => {
  const render = managerSource.slice(managerSource.indexOf('async function renderSaveSlots'), managerSource.indexOf('function bindSlotActions'));
  assert.ok(render.includes('slot.supported !== false'));
  assert.ok(render.includes("'UNSUPPORTED VERSION'"));
  assert.ok(render.includes('isSupportedSavePayloadVersion(backup.save)'));
  assert.ok(saveSlotViews.includes('disabled: slot.active||!slot.supported'));
  assert.ok(render.includes('data-slot-export='));
  assert.ok(render.includes('data-slot-import='));
  assert.ok(render.includes('data-slot-backup-create='));
});

test('future-version slot cards receive a distinct protected visual state', () => {
  assert.ok(saveSlotViews.includes("slot.supported?'':' is-unsupported'"));
});

test('first-launch slot picker excludes unsupported entries from selection', async () => {
  const launcher = await readFile(new URL('../src/core/launcher.js', import.meta.url), 'utf8');
  assert.ok(launcher.includes('const usableSlots = slots.filter(slot => slot.supported)'));
  assert.ok(launcher.includes("slot.supported !== false"));
  assert.ok(launcher.includes("active || !supported ? 'disabled' : ''"));
  assert.ok(launcher.includes('targetSlot?.supported'));
  assert.ok(launcher.includes("slots.find(slot => slot.supported)?.id || null"));
});

test('unsupported first-launch slots remain manageable without allowing unsafe exports', async () => {
  const launcher = await readFile(new URL('../src/core/launcher.js', import.meta.url), 'utf8');
  const render = launcher.slice(launcher.indexOf('const refreshSlots = async () =>'), launcher.indexOf("slotCreate?.addEventListener"));
  assert.ok(render.includes("t('UNSUPPORTED VERSION')"));
  assert.ok(render.includes("supported ? '' : 'disabled'"));
  assert.ok(render.includes('data-launcher-slot-delete='));
});

test('manual backup creation rejects future-version slot payloads before writing a backup', () => {
  const create = slots.slice(slots.indexOf('export async function createSaveBackup'), slots.indexOf('export async function exportSaveBackup'));
  assert.ok(create.includes('!isSupportedSavePayloadVersion(current)'));
  assert.ok(create.includes('tx.abort()'));
});


test('unsupported active slots disable backup restoration but preserve safe backup exports', () => {
  const render = managerSource.slice(managerSource.indexOf('async function renderSaveSlots'), managerSource.indexOf('function bindSlotActions'));
  assert.ok(render.includes("restorable:supported&&integrity!=='DAMAGED'"));
  assert.ok(saveSlotViews.includes('disabled:!backup.restorable'));
  assert.ok(saveSlotViews.includes('disabled:!backup.exportable'));
});

test('backup restore and export use independent capability flags', () => {
  const render = managerSource.slice(managerSource.indexOf('async function renderSaveSlots'), managerSource.indexOf('function bindSlotActions'));
  assert.ok(saveSlotViews.includes('disabled:!backup.restorable'));
  assert.ok(saveSlotViews.includes('disabled:!backup.exportable'));
});

test('backup deletion remains available for damaged and unsupported recovery entries', () => {
  const render = managerSource.slice(managerSource.indexOf('async function renderSaveSlots'), managerSource.indexOf('function bindSlotActions'));
  assert.ok(saveSlotViews.includes("'data-backup-delete':String(backup.id)"));
});

test('unsupported slots may still import a backup file into their recovery history', () => {
  const render = managerSource.slice(managerSource.indexOf('async function renderSaveSlots'), managerSource.indexOf('function bindSlotActions'));
  assert.ok(saveSlotViews.includes('data-slot-backup-import'));
  assert.ok(saveSlotViews.includes("'data-slot-backup-import':slot.id"));
  const importButton = saveSlotViews.slice(saveSlotViews.indexOf("'data-slot-backup-import':slot.id"), saveSlotViews.indexOf("'data-slot-backup-import':slot.id") + 80);
  assert.ok(!importButton.includes('disabled'));
});

test('slot switching checks whether the current slot is supported before requiring persistence', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('const currentSlot = (await listSaveSlots({ createDefault: false })).find(slot => slot.id === activeSlotId)'));
  assert.ok(bind.includes('if (currentSlot?.supported !== false) await persistRequired()'));
  assert.ok(bind.indexOf('if (currentSlot?.supported !== false) await persistRequired()') < bind.indexOf('await setActiveSaveSlot(id)'));
});

test('switching away from an unsupported active slot never attempts to autosave its unknown schema', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  const switching = bind.slice(bind.indexOf('else if (button.dataset.slotSwitch)'), bind.indexOf('else if (button.dataset.slotRename)'));
  assert.ok(switching.includes('currentSlot?.supported !== false'));
  assert.ok(!switching.includes('await persistRequired(); await setActiveSaveSlot'));
});

test('switching away from a supported active slot still requires a successful persist', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  const switching = bind.slice(bind.indexOf('else if (button.dataset.slotSwitch)'), bind.indexOf('else if (button.dataset.slotRename)'));
  assert.ok(switching.includes('await persistRequired()'));
});

test('the target slot remains protected by the atomic activation API', () => {
  const activate = slots.slice(slots.indexOf('export async function setActiveSaveSlot'), slots.indexOf('export async function duplicateSaveSlot'));
  assert.ok(activate.includes('!isSupportedSavePayloadVersion(existing)'));
  assert.ok(activate.includes('transaction.abort()'));
  assert.ok(activate.includes("metadata.put(id, 'activeSlotId')"));
});

test('delete-all remains available when the active slot cannot be persisted', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  const action = bind.slice(bind.indexOf("$('#save-slot-delete-all')"), bind.indexOf("$('#save-slot-create')"));
  assert.ok(action.includes('await deleteAllSaveSlots()'));
  assert.ok(!action.includes('persistRequired'));
});

test('delete-all retains its explicit confirmation before removing unsupported saves', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  const action = bind.slice(bind.indexOf("$('#save-slot-delete-all')"), bind.indexOf("$('#save-slot-create')"));
  assert.ok(action.includes('if (!confirm('));
  assert.ok(action.includes('await deleteAllSaveSlots()'));
});

test('ordinary save reset still requires a successful active-slot persist', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  const action = bind.slice(bind.indexOf("$('#reset-save')"), bind.indexOf("$('#full-app-reset')"));
  assert.ok(action.includes('await persistRequired()'));
  assert.ok(action.includes('await resetDatabase()'));
});

test('backup restore requires persistence only when restoring the currently active slot', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  const action = bind.slice(bind.indexOf('else if (button.dataset.backupRestore)'), bind.indexOf('else if (button.dataset.backupExport)'));
  assert.ok(action.includes('if (slotId === await getActiveSaveSlotId()) await persistRequired()'));
});

test('unsupported slot metadata remains editable without rewriting its save payload', () => {
  const bind = managerSource.slice(managerSource.indexOf('function bindSlotActions'), managerSource.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('await renameSaveSlot(id,name)'));
  const rename = slots.slice(slots.indexOf('export async function renameSaveSlot'), slots.indexOf('export async function setActiveSaveSlot'));
  assert.ok(rename.includes('save.slotName = normalizeSlotName(name'));
  assert.ok(!rename.includes('normalizeSaveData(save)'));
});

test('unsupported inactive slots remain deletable after switching to a supported slot', () => {
  const remove = slots.slice(slots.indexOf('export async function deleteSaveSlot'), slots.indexOf('export async function deleteAllSaveSlots'));
  assert.ok(remove.includes("if (id === active)"));
  assert.ok(remove.includes('await slots.delete(id)'));
  assert.ok(!remove.includes('isSupportedSavePayloadVersion'));
});

test('first-launch slot selection and in-game slot switching share the supported-slot boundary', async () => {
  const launcher = await readFile(new URL('../src/core/launcher.js', import.meta.url), 'utf8');
  assert.ok(launcher.includes('slots.filter(slot => slot.supported)'));
  assert.ok(managerSource.includes('currentSlot?.supported !== false'));
  assert.ok(slots.includes('!isSupportedSavePayloadVersion(existing)'));
});


test('portable imports enforce a ten-megabyte UTF-8 size limit before parsing', () => {
  assert.ok(slots.includes('const MAX_SAVE_IMPORT_BYTES = 10 * 1024 * 1024'));
  assert.ok(slots.includes('function validateImportText(json, label)'));
  assert.ok(slots.includes('json.length > MAX_SAVE_IMPORT_BYTES'));
  assert.ok(slots.includes('new TextEncoder().encode(json).byteLength > MAX_SAVE_IMPORT_BYTES'));
  const importSave = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  const importBackup = slots.slice(slots.indexOf('export async function importSaveBackup'), slots.indexOf('export async function deleteSaveBackup'));
  assert.ok(importSave.includes("validateImportText(json, 'save')"));
  assert.ok(importBackup.includes("validateImportText(json, 'backup')"));
});

test('save file selection rejects oversized files before reading their text', () => {
  const slotImport = slotFileHandler;
  assert.ok(slotImport.includes('file.size > MAX_SAVE_IMPORT_BYTES'));
  assert.ok(slotImport.indexOf('file.size > MAX_SAVE_IMPORT_BYTES') < slotImport.indexOf('file.text()'));
});

test('backup file selection rejects oversized files before reading their text', () => {
  const backupImport = backupFileHandler;
  assert.ok(backupImport.includes('file.size > MAX_SAVE_IMPORT_BYTES'));
  assert.ok(backupImport.indexOf('file.size > MAX_SAVE_IMPORT_BYTES') < backupImport.indexOf('file.text()'));
});

test('Base64 import bounds raw and normalized strings before atob decoding', () => {
  assert.ok(managerSource.includes('const MAX_BASE64_SAVE_CHARS = Math.ceil(MAX_SAVE_IMPORT_BYTES / 3) * 4'));
  assert.ok(managerSource.includes('source.length > MAX_BASE64_SAVE_CHARS + 1024'));
  assert.ok(managerSource.includes('normalized.length > MAX_BASE64_SAVE_CHARS'));
  assert.ok(managerSource.indexOf('source.length > MAX_BASE64_SAVE_CHARS + 1024') < managerSource.indexOf('atob(normalized)'));
});


test('save import checks size before invoking JSON.parse', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(imported.indexOf("validateImportText(json, 'save')") < imported.indexOf('JSON.parse(json)'));
});

test('backup import checks size before invoking JSON.parse', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveBackup'), slots.indexOf('export async function deleteSaveBackup'));
  assert.ok(imported.indexOf("validateImportText(json, 'backup')") < imported.indexOf('JSON.parse(json)'));
});

test('save file size is checked before persisting live progress or reading file contents', () => {
  const handler = slotFileHandler;
  const sizeCheck = handler.indexOf('file.size > MAX_SAVE_IMPORT_BYTES');
  assert.ok(sizeCheck >= 0);
  assert.ok(sizeCheck < handler.indexOf('persistRequired()'));
  assert.ok(sizeCheck < handler.indexOf('file.text()'));
});

test('backup file size is checked before reading file contents', () => {
  const handler = managerSource.slice(managerSource.indexOf("$('#save-backup-import-file')"), managerSource.indexOf('setupMusicManager'));
  const sizeCheck = handler.indexOf('file.size > MAX_SAVE_IMPORT_BYTES');
  assert.ok(sizeCheck >= 0);
  assert.ok(sizeCheck < handler.indexOf('file.text()'));
});

test('oversized import errors identify the ten-megabyte limit', () => {
  assert.ok(slots.includes('exceeds the 10 MB import limit'));
  assert.ok(managerSource.includes('Save file exceeds the 10 MB import limit'));
  assert.ok(managerSource.includes('Backup file exceeds the 10 MB import limit'));
  assert.ok(managerSource.includes('The Base64 save exceeds the 10 MB import limit'));
});

test('Base64 raw-size validation happens before whitespace removal and pattern matching', () => {
  const decode = managerSource.slice(managerSource.indexOf('function decodeSaveFromBase64'), managerSource.indexOf('async function renderSaveSlots'));
  assert.ok(decode.indexOf('source.length > MAX_BASE64_SAVE_CHARS + 1024') < decode.indexOf("source.replace(/^data:.*?,/, '')"));
  assert.ok(decode.indexOf('source.length > MAX_BASE64_SAVE_CHARS + 1024') < decode.indexOf('/^[A-Za-z0-9+/]*={0,2}$/'));
});

test('save and backup import handlers clear file inputs after failed size checks', () => {
  const slotHandler = slotFileHandler;
  const backupHandler = backupFileHandler;
  assert.ok(slotHandler.includes('finally{event.target.value=\'\';}'));
  assert.ok(backupHandler.includes("event.target.value = ''"));
});

test('save import byte validation rejects multibyte payloads beyond the cap', () => {
  assert.ok(slots.includes('new TextEncoder().encode(json).byteLength > MAX_SAVE_IMPORT_BYTES'));
});


test('live autosave validation includes the supported schema-version guard', () => {
  assert.ok(normalization.includes('isValidSavePayload(save) && isSupportedSavePayloadVersion(save)'));
  assert.ok(normalization.includes('save.generatorCounts.every(value => Number.isSafeInteger(value))'));
  assert.ok(saveState.includes('if (!isValidLiveSaveState(state))'));
});

test('slot IDs reject whitespace padding and control characters', () => {
  assert.ok(slotIdentity.includes('id === id.trim()'));
  assert.ok(slotIdentity.includes('/[\\u0000-\\u001f\\u007f]/.test(id)'));
  assert.ok(slotIdentity.includes('id.length <= 128'));
});

test('slot display names strip control characters and normalize whitespace', () => {
  const normalizer = slots.slice(slots.indexOf('function normalizeSlotName'), slots.indexOf('function validateBackupId'));
  assert.ok(normalizer.includes("replace(/[\\u0000-\\u001f\\u007f]/g, ' ')"));
  assert.ok(normalizer.includes('replace(/\\s+/g, \' \')'));
  assert.ok(normalizer.includes('slice(0, MAX_SLOT_NAME_LENGTH)'));
});

test('portable save export checksums the exact normalized snapshot once', () => {
  const exported = slots.slice(slots.indexOf('export async function exportSaveSlot'), slots.indexOf('export async function importSaveSlot'));
  assert.ok(exported.includes('const snapshot = normalizeSaveData(save)'));
  assert.ok(exported.includes('save: snapshot'));
  assert.ok(exported.includes('checksum: checksumSaveData(snapshot)'));
  assert.equal((exported.match(/normalizeSaveData\(save\)/g) || []).length, 1);
});


test('save normalization delegates achievement and event-read state to bounded helpers', () => {
  assert.ok(normalization.includes('merged.achievementStates = normalizeAchievementStates(merged.achievementStates)'));
  assert.ok(normalization.includes('merged.eventReadState = normalizeEventReadState(merged.eventReadState)'));
  assert.ok(normalization.includes('export function normalizeAchievementStates(value)'));
  assert.ok(normalization.includes('export function normalizeEventReadState(value)'));
});

test('achievement metadata keeps only supported statuses and bounded reward fields', () => {
  const helper = normalization.slice(normalization.indexOf('export function normalizeAchievementStates'), normalization.indexOf('export function normalizeEventReadState'));
  assert.ok(helper.includes("['claimable', 'claimed'].includes(entry.status)"));
  assert.ok(helper.includes('Object.entries(value).slice(-500)'));
  assert.ok(helper.includes('currencyStateValue(toCurrencyBigInt(entry.reward.gems))'));
  assert.ok(helper.includes('Number.isSafeInteger(Number(entry.reward.saveRankExp))'));
});

test('event-read metadata bounds entry count and normalizes content versions', () => {
  const helper = normalization.slice(normalization.indexOf('export function normalizeEventReadState'), normalization.indexOf('export function normalizeTeamSave'));
  assert.ok(helper.includes('Object.entries(value).slice(-200)'));
  assert.ok(helper.includes("typeof entry.contentVersion === 'string' || typeof entry.contentVersion === 'number'"));
  assert.ok(helper.includes(".slice(0, 64)"));
});

test('notification normalization limits fields, action targets and reward values', async () => {
  const helper = await readFile(new URL('../src/core/notifications.js', import.meta.url), 'utf8');
  const normalizer = helper.slice(helper.indexOf('export function normalizeNotificationState'), helper.indexOf('export function normalizeNotificationPreferences'));
  assert.ok(normalizer.includes('value.slice(-MAX_NOTIFICATIONS)'));
  assert.ok(normalizer.includes('item.id.slice(0, 128)'));
  assert.ok(normalizer.includes("action: actionPage ? { page: actionPage } : null"));
  assert.ok(normalizer.includes('safeReward(item.rewards.gems)'));
  assert.ok(normalizer.includes('safeExp(item.rewards.saveRankExp)'));
});


test('achievement recovery distinguishes absent timestamps from real completion times', () => {
  const helper = normalization.slice(normalization.indexOf('export function normalizeAchievementStates'), normalization.indexOf('export function normalizeEventReadState'));
  assert.ok(helper.includes("value === null || value === undefined || value === '' ? null"));
  assert.ok(helper.includes('const completedAt = safeTimestamp(entry.completedAt)'));
  assert.ok(helper.includes('const claimedAt = safeTimestamp(entry.claimedAt)'));
});

test('notification normalization removes duplicate IDs while retaining the newest entry', async () => {
  const helper = await readFile(new URL('../src/core/notifications.js', import.meta.url), 'utf8');
  const normalizer = helper.slice(helper.indexOf('export function normalizeNotificationState'), helper.indexOf('export function normalizeNotificationPreferences'));
  assert.ok(normalizer.includes('const unique = new Map()'));
  assert.ok(normalizer.includes('unique.delete(item.id)'));
  assert.ok(normalizer.includes('unique.set(item.id, item)'));
  assert.ok(normalizer.includes('return [...unique.values()].slice(-MAX_NOTIFICATIONS)'));
});


test('multi-store save-slot mutations abort and settle on unexpected failures', () => {
  for (const name of ['importSaveSlot', 'restoreSaveBackup', 'createSaveBackup', 'importSaveBackup', 'deleteSaveSlot', 'deleteAllSaveSlots', 'pruneSaveBackups']) {
    const start = slots.indexOf('export async function ' + name);
    const end = slots.indexOf('\nexport async function ', start + 1);
    const body = slots.slice(start, end < 0 ? slots.length : end);
    assert.ok(body.includes('catch (error)'), name + ' catches request failures');
    assert.ok(body.includes('await tx.done') || body.includes('await transaction.done'), name + ' settles the transaction');
    assert.ok(body.includes('tx.abort()') || body.includes('transaction.abort()'), name + ' aborts partial writes');
  }
});

test('save-state transactions roll back unexpected request failures', () => {
  for (const name of ['loadSaveSession', 'saveGame', 'resetDatabase']) {
    const start = saveState.indexOf('export async function ' + name);
    const end = saveState.indexOf('\nexport async function ', start + 1);
    const body = saveState.slice(start, end < 0 ? saveState.length : end);
    assert.ok(body.includes('catch (error)'), name + ' catches request failures');
    assert.ok(body.includes('await transaction.done'), name + ' settles the transaction');
    assert.ok(body.includes('transaction.abort()'), name + ' aborts partial writes');
  }
});

test('transaction rollback handlers rethrow the original operation error', () => {
  assert.ok(slots.includes('throw error;'));
  assert.ok(saveState.includes('throw error;'));
});

test('backup restore creates its safety snapshot atomically before replacing the slot', () => {
  const start = slots.indexOf('export async function restoreSaveBackup');
  const end = slots.indexOf('\nexport async function createSaveBackup', start);
  const restore = slots.slice(start, end);
  assert.match(restore, /transaction\(\['slots', 'backups'\], 'readwrite'\)/);
  assert.match(restore, /reason: 'before-restore'/);
  assert.match(restore, /checksum: checksumSaveData\(snapshot\)/);
  assert.ok(restore.indexOf('await backups.add(') < restore.indexOf('await slots.put('));
  assert.match(restore, /await trimSlotBackups\(backups, slotId\)/);
  assert.match(restore, /tx.abort\(\)/);
  assert.match(restore, /throw error/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const normalization = await readFile(new URL('../src/database/save-normalization.js', import.meta.url), 'utf8');
const slots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
const state = await readFile(new URL('../src/database/save-state.js', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const session = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
const managers = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');

test('save schema version advances to fifteen for world-specific teams and Wish pools', () => {
  assert.ok(normalization.includes('CURRENT_SAVE_VERSION = 15'));
});

test('normalization preserves a safe nonnegative integer revision', () => {
  assert.ok(normalization.includes('export function normalizeSaveRevision(value)'));
  assert.ok(normalization.includes('Number.isSafeInteger(revision) && revision >= 0 ? revision : 0'));
  assert.ok(normalization.includes('export function nextSaveRevision(value)'));
  assert.ok(normalization.includes('revision >= Number.MAX_SAFE_INTEGER'));
});

test('new save slots initialize revision zero', () => {
  const create = slots.slice(slots.indexOf('export async function createSaveSlot'), slots.indexOf('export async function renameSaveSlot'));
  assert.ok(create.includes('saveRevision: 0'));
});

test('newly activated slots initialize revision zero', () => {
  const activate = slots.slice(slots.indexOf('export async function setActiveSaveSlot'), slots.indexOf('export async function duplicateSaveSlot'));
  assert.ok(activate.includes('saveRevision: 0'));
});

test('duplicated slots begin an independent revision history', () => {
  const duplicate = slots.slice(slots.indexOf('export async function duplicateSaveSlot'), slots.indexOf('export async function deleteSaveSlot'));
  assert.ok(duplicate.includes('saveRevision: 0'));
});

test('importing into an existing slot increments its current revision', () => {
  const imported = slots.slice(slots.indexOf('export async function importSaveSlot'), slots.indexOf('export async function restoreSaveBackup'));
  assert.ok(imported.includes('const nextRevision = current ? nextSaveRevision(current.saveRevision) : 0'));
  assert.ok(imported.includes('saveRevision: nextRevision'));
});

test('restoring into an existing slot increments its current revision', () => {
  const restore = slots.slice(slots.indexOf('export async function restoreSaveBackup'), slots.indexOf('export async function exportSaveBackup'));
  assert.ok(restore.includes('const nextRevision = current ? nextSaveRevision(current.saveRevision) : 0'));
  assert.ok(restore.includes('saveRevision: nextRevision'));
});

test('resetting an existing slot increments its revision', () => {
  const reset = state.slice(state.indexOf('export async function resetDatabase'));
  assert.ok(reset.includes('const nextRevision = current ? nextSaveRevision(current.saveRevision) : 0'));
  assert.ok(reset.includes('saveRevision: nextRevision'));
});

test('delete-all advances beyond the highest prior slot revision', () => {
  const removeAll = slots.slice(slots.indexOf('export async function deleteAllSaveSlots'), slots.indexOf('export async function exportSaveSlot'));
  assert.ok(removeAll.includes('const previousSaves = await slots.getAll()'));
  assert.ok(removeAll.includes('const highestRevision = Math.max(0, ...previousSaves.map'));
  assert.ok(removeAll.includes('const nextRevision = nextSaveRevision(highestRevision)'));
  assert.ok(removeAll.includes('saveRevision: nextRevision'));
});

test('saveGame checks the revision inside the same write transaction', () => {
  const save = state.slice(state.indexOf('export async function saveGame'), state.indexOf('export async function resetDatabase'));
  assert.ok(save.includes('currentRevision'));
  assert.ok(save.includes('expectedRevision'));
  assert.ok(save.includes('expectedRevision !== currentRevision'));
  assert.ok(save.includes('transaction.abort()'));
});

test('saveGame increments and returns the committed revision', () => {
  const save = state.slice(state.indexOf('export async function saveGame'), state.indexOf('export async function resetDatabase'));
  assert.ok(save.includes('const nextRevision = nextSaveRevision(currentRevision)'));
  assert.ok(save.includes('saveRevision: nextRevision'));
  assert.ok(save.includes('return nextRevision'));
});

test('loadSaveSession captures the active pointer and save under one transaction', () => {
  const load = state.slice(state.indexOf('export async function loadSaveSession'), state.indexOf('export async function loadSave()'));
  assert.ok(load.includes("database.transaction(['slots', 'appMeta', 'state'], 'readwrite')"));
  assert.ok(load.includes("metadata.get('activeSlotId')"));
  assert.ok(load.includes('resolveActiveSaveSlotId(storedActiveSlotId, slotIds)'));
  assert.ok(load.includes('return { save: merged, slotId: activeSlotId, unsupportedSlotId }'));
});

test('loadSave remains a backwards-compatible save-only wrapper', () => {
  const load = state.slice(state.indexOf('export async function loadSave()'), state.indexOf('export async function saveGame'));
  assert.ok(load.includes('(await loadSaveSession()).save'));
});

test('game startup uses the atomic session result instead of rereading the active pointer', () => {
  assert.ok(session.includes('const loaded = loadSaveSession ? await loadSaveSession()'));
  assert.ok(session.includes('setActiveSaveSlotId(loaded.slotId)'));
  assert.ok(!session.includes('setActiveSaveSlotId(await getActiveSaveSlotId())'));
});

test('main persist uses the slot identity captured at session load', () => {
  assert.ok(main.includes('let activeSaveSlotId = null'));
  assert.ok(main.includes('const expectedSlotId = activeSaveSlotId || await getActiveSaveSlotId()'));
  assert.ok(main.includes('setActiveSaveSlotId: value => { activeSaveSlotId = value; }'));
});

test('queued saves refresh only the revision token while preserving their gameplay snapshot', () => {
  assert.ok(main.includes('const queuedSnapshot = { ...snapshot, saveRevision:'));
  assert.ok(main.includes('const revision = await saveGame(queuedSnapshot, expectedSlotId)'));
  assert.ok(main.includes('if (state) state.saveRevision = revision'));
});

test('revision conflicts are shown to the player instead of hidden behind a generic error', () => {
  assert.ok(state.includes('Save changed in another tab. Reload this save slot before continuing.'));
  assert.ok(main.includes("toast(error?.message || 'Could not save locally')"));
});

test('active file imports reload the running game after updating its stored save', () => {
  assert.ok(managers.includes('if (id === await getActiveSaveSlotId())'));
  assert.ok(managers.includes('The game will reload to apply it.'));
});

test('active Base64 imports also reload the running game after updating its stored save', () => {
  assert.ok(managers.includes('Save imported from Base64 text. The game will reload to apply it.'));
});

test('developer JSON imports serialize behind pending autosaves and refresh active save state', () => {
  assert.ok(main.includes('importSaveSlot: importDevSaveSlot'));
  assert.ok(main.includes('const operation = saveQueue.catch(() => {}).then(async () => {'));
  assert.ok(main.includes('if (slotId === activeSaveSlotId)'));
  assert.ok(main.includes('const loaded = await loadSaveSession()'));
  assert.ok(main.includes('state = loaded.save'));
  assert.ok(main.includes('activeSaveSlotId = loaded.slotId'));
});

test('Save Data Editor JSON cannot overwrite the live storage revision with a stale exported value', () => {\n  const developerTools = readFile(new URL('../src/core/developer-tools.js', import.meta.url), 'utf8');\n  return developerTools.then(source => {\n    assert.ok(source.includes('saveRevision:state.saveRevision'));\n    assert.ok(source.includes('The editor JSON is a gameplay-data payload, not an authority for the storage revision.'));\n  });\n});\n\ntest('autosaves wait for an active developer import instead of writing a stale snapshot', () => {
  const persist = main.slice(main.indexOf('async function persist()'), main.indexOf('const shopRenderers'));
  assert.ok(persist.includes('if (devSaveImportPromise)'));
  assert.ok(persist.includes('await devSaveImportPromise.catch(() => {})'));
  assert.ok(persist.includes('return persist()'));
});

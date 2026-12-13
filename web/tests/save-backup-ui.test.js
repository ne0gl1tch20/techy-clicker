import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const manager = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('save manager imports backup listing and restore APIs', () => {
  assert.ok(manager.includes('listSaveBackups, restoreSaveBackup'));
});

test('save slot rendering loads each slot backup list', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('Promise.all(slots.map(slot => listSaveBackups(slot.id)))'));
});

test('save slot cards show the current backup count', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('data-slot-backups='));
  assert.ok(render.includes('backups.length'));
});

test('backup panels start collapsed and expose accessible expanded state', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('aria-expanded="false"'));
  assert.ok(render.includes('class="save-backup-list hidden"'));
  assert.ok(render.includes('role="region"'));
});

test('backup panel displays an empty state when no backups exist', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes("t('No backups found for this slot.')"));
});

test('backup rows show their reason and a safely formatted timestamp', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('backup.reason || \'Recovery\''));
  assert.ok(render.includes('new Date(Number(backup.createdAt)).toLocaleString()'));
  assert.ok(render.includes('t(\'Unknown date\')'));
});

test('backup rows show a safe points summary', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('Number.isFinite(Number(backup.save?.points))'));
  assert.ok(render.includes('TP</small>'));
});

test('backup row text and slot identifiers are escaped before insertion', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('safeText(t(backup.reason ||'));
  assert.ok(render.includes('data-backup-slot="${safeText(slot.id)}"'));
  assert.ok(render.includes('data-slot-backups-panel="${safeText(slot.id)}"'));
});

test('backup restore controls are explicit buttons with numeric backup IDs', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('type="button" data-backup-restore="${Number(backup.id)}"'));
});

test('backup panel toggling updates both visibility and aria-expanded', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes("button.dataset.slotBackups"));
  assert.ok(bind.includes("panel.classList.toggle('hidden', !opening)"));
  assert.ok(bind.includes("button.setAttribute('aria-expanded', String(opening))"));
});

test('restore action validates its slot and backup identifiers', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('const slotId = button.dataset.backupSlot'));
  assert.ok(bind.includes('Number.isInteger(backupId) || backupId <= 0'));
  assert.ok(bind.includes('Invalid backup selection.'));
});

test('restore action verifies the selected backup still belongs to the selected slot', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('(await listSaveBackups(slotId)).find(item => Number(item.id) === backupId)'));
  assert.ok(bind.includes('This backup no longer exists.'));
});

test('restore action requires confirmation and explains that current progress is backed up', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes("if (!confirm(t('Restore this backup from {date}? Your current save will be backed up first.'"));
});

test('restore action persists current gameplay state before applying the backup', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.indexOf('await persist();') < bind.indexOf('await restoreSaveBackup(slotId, backupId)'));
});

test('restore action calls the transactional restore API with the exact slot and backup IDs', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('await restoreSaveBackup(slotId, backupId)'));
});

test('restoring the active slot reloads the game so restored state is applied', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('if (slotId === await getActiveSaveSlotId()) reload()'));
});

test('restoring an inactive slot refreshes the save slot manager without reloading gameplay', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('else await renderSaveSlots()'));
});

test('backup restore errors flow through the existing action error handler', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('} catch(error) { alert(error.message); }'));
});

test('backup panel has responsive row layout and distinct restore controls', () => {
  assert.ok(styles.includes('.save-backup-list{display:grid'));
  assert.ok(styles.includes('.save-backup-row{display:flex'));
  assert.ok(styles.includes('.save-backup-row button{'));
  assert.ok(styles.includes('.save-backup-empty{'));
});

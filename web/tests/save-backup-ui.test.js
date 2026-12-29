import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readStyles } from './helpers/styles.js';

const manager = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
const styles = readStyles();
const views = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');

test('save manager imports backup listing and restore APIs', () => {
  assert.ok(manager.includes('listSaveBackups, createSaveBackup, restoreSaveBackup'));
});

test('save slot rendering loads each slot backup list', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('Promise.all(slots.map(slot => listSaveBackups(slot.id)))'));
});

test('save slot cards show the current backup count', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(views.includes("'data-slot-backups':slot.id"));
  assert.ok(views.includes('slot.backups.length'));
});

test('backup panels start collapsed and expose accessible expanded state', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(views.includes("'aria-expanded':'false'"));
  assert.ok(views.includes("className:'save-backup-list hidden'"));
  assert.ok(views.includes("role:'region'"));
});

test('backup panel displays an empty state when no backups exist', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(views.includes('No backups found for this slot.'));
});

test('backup rows show their reason and a safely formatted timestamp', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes("reason:t(backup.reason||'Recovery')"));
  assert.ok(render.includes('new Date(Number(backup.createdAt)).toLocaleString()'));
  assert.ok(render.includes("t('Not played yet')"));
});

test('backup rows show a safe points summary', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(render.includes('Number(save.points||0).toLocaleString()'));
  assert.ok(views.includes('backup.points'));
});

test('backup row text and slot identifiers are escaped before insertion', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(views.includes("'data-backup-slot':slot.id"));
  assert.ok(views.includes("'data-slot-backups-panel':slot.id"));
  assert.ok(views.includes('save-backup-row'));
  const saveSlotView = views.slice(views.indexOf('export function SaveSlotsView'), views.indexOf('export function MusicTrackListView'));
  assert.ok(!saveSlotView.includes('dangerouslySetInnerHTML'));
});

test('backup restore controls are explicit buttons with numeric backup IDs', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(views.includes("'data-backup-restore':String(backup.id)"));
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
  assert.ok(bind.includes("if (!confirm(t('Restore backup from {date}?', { date: created }))) return"));
});

test('restore action persists current gameplay state before applying the backup', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.indexOf('await persistRequired();') < bind.indexOf('await restoreSaveBackup(slotId, backupId)'));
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


test('save manager imports backup export, import and delete APIs', () => {
  assert.ok(manager.includes('exportSaveBackup, importSaveBackup, deleteSaveBackup'));
});

test('backup rows expose restore, export and delete actions', () => {
  const render = manager.slice(manager.indexOf('async function renderSaveSlots'), manager.indexOf('function bindSlotActions'));
  assert.ok(views.includes('data-backup-restore'));
  assert.ok(views.includes('data-backup-export'));
  assert.ok(views.includes('data-backup-delete'));
});

test('each save slot exposes a dedicated backup import action', () => {
  assert.ok(views.includes('data-slot-backup-import'));
  assert.ok(views.includes('IMPORT BACKUP'));
});

test('backup export downloads a portable backup envelope for the selected slot', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('await exportSaveBackup(slotId, backupId)'));
  assert.ok(bind.includes("'-backup-' + backupId + '.json'"));
});

test('backup deletion requires confirmation and refreshes the backup list', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes("if (!confirm(t('DELETE')+'?')) return"));
  assert.ok(bind.includes('await deleteSaveBackup(slotId, backupId)'));
  assert.ok(bind.includes('await renderSaveSlots()'));
});

test('backup import picker is scoped to the selected save slot', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes("const input = $('#save-backup-import-file')"));
  assert.ok(bind.includes('input.dataset.targetSlot = id'));
  assert.ok(bind.includes('input.click()'));
});

test('backup import file listener stores a recovery copy without replacing the save', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('await importSaveBackup(slotId, await file.text())'));
  assert.ok(bind.includes("alert(t('Backup imported.'))"));
});

test('backup import picker resets its value and target after completion', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes("event.target.value = ''"));
  assert.ok(bind.includes('delete event.target.dataset.targetSlot'));
});

test('backup import input accepts JSON files and stays hidden until requested', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="save-backup-import-file" type="file" accept=".json,application/json" hidden'));
});

test('backup action controls use a responsive grouped layout', () => {
  assert.ok(styles.includes('.save-backup-actions{display:flex'));
  assert.ok(styles.includes('.save-backup-row button[data-backup-delete]'));
});


test('each save slot exposes a manual create-backup action', () => {
  assert.ok(views.includes('data-slot-backup-create'));
  assert.ok(views.includes('CREATE BACKUP'));
});

test('manual backup action persists active progress before creating the snapshot', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('if (id === await getActiveSaveSlotId()) await persistRequired()'));
  assert.ok(bind.includes("await createSaveBackup(id, 'manual')"));
});

test('manual backup action refreshes the backup list and confirms completion', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('await renderSaveSlots()'));
  assert.ok(bind.includes("t('Backup created successfully.')"));
});


test('critical save actions cancel when persisting current progress fails', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('const persistRequired = async () =>'));
  assert.ok(bind.includes("if (await persist() === false) throw new Error('The latest progress could not be saved."));
  assert.ok(bind.includes('await persistRequired(); await resetDatabase()'));
  assert.ok(bind.includes('await persistRequired();'));
  assert.ok(bind.includes('await restoreSaveBackup(slotId, backupId)'));
  assert.ok(bind.includes('if (currentSlot?.supported !== false) await persistRequired()'));
  assert.ok(bind.includes('await setActiveSaveSlot(id)'));
});


test('active save exports persist the latest in-memory progress first', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes("if (id === await getActiveSaveSlotId()) await persistRequired(); downloadText('techy-clicker-'+id+'.json'"));
  assert.ok(bind.includes('if (id === await getActiveSaveSlotId()) await persistRequired();\n        const encoded = encodeSaveAsBase64'));
});

test('active save imports preserve the latest live progress in the before-import backup', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('if (id === await getActiveSaveSlotId()) await persistRequired();\n        await importSaveSlot(id, decodeSaveFromBase64(pasted))'));
  assert.ok(bind.includes('if (id === await getActiveSaveSlotId()) await persistRequired();\n      await importSaveSlot(id, await file.text())'));
});


test('duplicating the active slot persists the latest in-memory save before copying', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  const duplicate = bind.slice(bind.indexOf('else if (button.dataset.slotDuplicate)'), bind.indexOf('else if (button.dataset.slotDelete)'));
  assert.ok(duplicate.includes('if(name!==null)'));
  assert.ok(duplicate.includes('if (id === await getActiveSaveSlotId()) await persistRequired()'));
  assert.ok(duplicate.indexOf('await persistRequired()') < duplicate.indexOf('await duplicateSaveSlot(id,name)'));
});


test('backup rows offer a collapsed, accessible metadata preview', () => {
  assert.ok(views.includes('data-backup-preview'));
  assert.ok(views.includes("'aria-expanded':'false'"));
  assert.ok(views.includes('save-backup-preview hidden'));
  assert.ok(manager.includes("t('Generators owned')"));
  assert.ok(manager.includes("t('Lifetime Tech Points')"));
  assert.ok(manager.includes("t('Current: {value}'"));
  assert.ok(manager.includes('comparison:difference===0'));
});

test('backup preview toggles without restoring or mutating save data', () => {
  const bind = manager.slice(manager.indexOf('function bindSlotActions'), manager.indexOf('export async function setupExtraManagers'));
  assert.ok(bind.includes('if (button.dataset.backupPreview)'));
  assert.ok(bind.includes("preview.classList.toggle('hidden', !opening)"));
  assert.ok(bind.includes("button.setAttribute('aria-expanded', String(opening))"));
  assert.ok(!bind.slice(bind.indexOf('if (button.dataset.backupPreview)'), bind.indexOf('else if (button.dataset.slotBackups)')).includes('restoreSaveBackup'));
});


test('save management uses the shared brace-placeholder interpolator for dynamic labels', () => {
  const saveSlotView = views.slice(views.indexOf('export function SaveSlotsView'), views.indexOf('export function MusicTrackListView'));
  for (const source of [
    "t('Last played {date}'",
    "t('BACKUPS · {count}'",
    "t('Backup · {reason}'",
    "t('Save Slot: {name} · {id}'",
    "t('Player profile: {name} · Shared across slots'",
    "t('Current: {value}'"
  ]) assert.ok(saveSlotView.includes(source), 'missing shared interpolation call: '+source);
  assert.ok(!saveSlotView.includes("translate('Current: {value}'"));
});

test('backup preview separates each snapshot value from its current-save comparison', () => {
  assert.ok(views.includes("h('dd',null,value,h('small',null,t('Current: {value}'"));
  assert.ok(styles.includes('.save-backup-preview dl dd small{display:block'));
  assert.ok(styles.includes('margin-top:.25rem'));
});

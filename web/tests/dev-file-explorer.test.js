import assert from 'node:assert/strict';
import test from 'node:test';
import { createDevFileSystem } from '../src/core/dev-file-explorer.js';

function fixture() {
  const settings = { language: 'en', reducedMotion: false, particles: true, haptics: true };
  const profile = { setupComplete: true, accountId: 'TC-LOCKED', displayName: 'Player', bio: '', avatar: 'star', banner: 'mint', profilePicture: 'indexeddb:profile-picture' };
  const calls = [];
  const backups = [{ id: 4, slotId: 'slot-1', reason: 'before-import', createdAt: 100, save: { points: 12 } }];
  const database = { version: 5, objectStoreNames: ['settings', 'slots', 'backups'], count: async () => 1, getAllKeys: async () => ['activeSlotId'], get: async () => 'slot-1' };
  const fs = createDevFileSystem({
    db: async () => database,
    loadSettings: async () => structuredClone(settings),
    saveSettings: async value => { Object.assign(settings, value); calls.push(['settings', value]); },
    listSaveSlots: async () => [{ id: 'slot-1', name: 'Main', active: true }],
    exportSaveSlot: async () => JSON.stringify({ format: 'techy-clicker-save', save: { points: 12, generatorCounts: [] } }, null, 2),
    importSaveSlot: async (id, value) => calls.push(['save', id, value]),
    listSaveBackups: async () => backups,
    getLauncherProfile: () => structuredClone(profile),
    updateLauncherProfile: async changes => { Object.assign(profile, changes); calls.push(['profile', changes]); },
    getLauncherProfilePicture: async () => 'data:image/png;base64,AAAA',
    getLogs: () => [{ level: 'warn', message: 'test' }]
  });
  return { fs, settings, profile, calls };
}

test('developer file explorer exposes the app-owned storage folders', () => {
  const { fs } = fixture();
  assert.deepEqual(fs.folders, ['Preferences', 'Profiles', 'Saves', 'Backups', 'App Data', 'Diagnostics']);
});

test('preferences can be read and edited only through known preference keys', async () => {
  const { fs, settings } = fixture();
  const before = JSON.parse(await fs.read('Preferences/settings.json'));
  assert.equal(before.language, 'en');
  await fs.write('Preferences/settings.json', JSON.stringify({ language: 'fil', reducedMotion: true }));
  assert.equal(settings.language, 'fil');
  assert.equal(settings.reducedMotion, true);
  await assert.rejects(() => fs.write('Preferences/settings.json', '{"unknownPreference":true}'), /Unknown preference/);
  await assert.rejects(() => fs.write('Preferences/settings.json', '{"__proto__":{"polluted":true}}'), /Unsafe property/);
});

test('profile editor protects account identity and updates only editable fields', async () => {
  const { fs, profile, calls } = fixture();
  const value = JSON.parse(await fs.read('Profiles/player-profile.json'));
  assert.equal(value.accountId, 'TC-LOCKED');
  value.displayName = 'Edited Player';
  await fs.write('Profiles/player-profile.json', JSON.stringify(value));
  assert.equal(profile.displayName, 'Edited Player');
  assert.equal(calls.at(-1)[0], 'profile');
  value.accountId = 'TC-CHANGED';
  await assert.rejects(() => fs.write('Profiles/player-profile.json', JSON.stringify(value)), /identity and setup state are protected/);
});

test('save edits are delegated to validated import and backup files stay read-only', async () => {
  const { fs, calls } = fixture();
  const save = await fs.read('Saves/slot-1.json');
  await fs.write('Saves/slot-1.json', save);
  assert.equal(calls.at(-1)[0], 'save');
  assert.equal(calls.at(-1)[1], 'slot-1');
  assert.match((await fs.list('Backups'))[0].path, /^Backups\//);
  await assert.rejects(() => fs.write('Backups/backup-4.json', '{}'), /read-only/);
});

test('profile picture replacement accepts supported image data URLs', async () => {
  const { fs, calls } = fixture();
  const files = await fs.list('Profiles');
  const image = files.find(file => file.kind === 'image');
  assert.ok(image);
  await fs.write(image.path, 'data:image/png;base64,BBBB');
  assert.equal(calls.at(-1)[0], 'profile');
  await assert.rejects(() => fs.write(image.path, 'javascript:alert(1)'), /PNG, JPEG or WebP/);
});

test('app data and diagnostics are browsable but read-only', async () => {
  const { fs } = fixture();
  const appData = await fs.list('App Data');
  assert.ok(appData.some(file => file.name === 'storage-index.json'));
  assert.match(await fs.read('Diagnostics/runtime-logs.json'), /"warn"/);
  await assert.rejects(() => fs.write('App Data/app-meta.json', '{}'), /read-only/);
});

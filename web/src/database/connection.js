// IndexedDB connection and schema lifecycle. Keep this module free of game-domain rules.
import { openDB } from 'idb';

const DB_NAME = 'techy-clicker-local';
const DB_VERSION = 6;
let databasePromise;

export async function db() {
  if (!databasePromise) {
    let pending;
    let cached;
    pending = openDB(DB_NAME, DB_VERSION, {
      upgrade(database, oldVersion, _newVersion, transaction) {
        if (!database.objectStoreNames.contains('state')) database.createObjectStore('state');
        if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings');
        if (!database.objectStoreNames.contains('events')) database.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
        if (!database.objectStoreNames.contains('slots')) database.createObjectStore('slots');
        if (!database.objectStoreNames.contains('appMeta')) database.createObjectStore('appMeta');
        if (!database.objectStoreNames.contains('backups')) database.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
        if (!database.objectStoreNames.contains('musicTracks')) database.createObjectStore('musicTracks', { keyPath: 'id' });
        if (!database.objectStoreNames.contains('musicPlaylists')) database.createObjectStore('musicPlaylists', { keyPath: 'id' });

        // Indexes are added during the version upgrade so existing installs gain
        // efficient per-slot backup access without losing their stored backups.
        const backupStore = transaction.objectStore('backups');
        if (!backupStore.indexNames.contains('slotId')) backupStore.createIndex('slotId', 'slotId', { unique: false });
        if (!backupStore.indexNames.contains('createdAt')) backupStore.createIndex('createdAt', 'createdAt', { unique: false });

        const meta = transaction.objectStore('appMeta');
        const activeSlot = meta.get('activeSlotId');
        activeSlot.onsuccess = () => { if (!activeSlot.result) meta.put('slot-1', 'activeSlotId'); };
        if (oldVersion < 3) {
          const legacy = transaction.objectStore('state').get('current');
          legacy.onsuccess = () => {
            if (legacy.result) transaction.objectStore('slots').put(legacy.result, 'slot-1');
          };
        }
      },
      blocked(currentVersion, blockedVersion) {
        // This tab's open request is waiting for an older connection in another tab.
        console.warn('Techy Clicker database upgrade is waiting for another open tab.', {
          currentVersion, blockedVersion
        });
      },
      blocking() {
        // Another tab is requesting a schema upgrade. Release this connection
        // so the upgrade can proceed instead of leaving it blocked indefinitely.
        const stale = cached;
        if (databasePromise === cached) databasePromise = undefined;
        if (stale) void stale.then(connection => connection.close()).catch(() => {});
      },
      terminated() {
        if (databasePromise === cached) databasePromise = undefined;
      }
    });
    cached = pending.catch(error => {
      if (databasePromise === cached) databasePromise = undefined;
      throw error;
    });
    databasePromise = cached;
  }
  return databasePromise;
}

export async function closeDatabase() {
  if (typeof process !== 'undefined' && process.env?.NODE_TEST_CONTEXT) {
    const storage = await import('../core/save-storage.js');
    storage.resetTestSaveStorage();
  }
  const pending = databasePromise;
  databasePromise = undefined;
  if (!pending) return;
  try {
    const connection = await pending;
    connection.close();
  } catch {
    // A failed or interrupted open has no live connection to close.
  }
}

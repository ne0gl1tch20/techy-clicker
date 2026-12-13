// IndexedDB connection and schema lifecycle. Keep this module free of game-domain rules.
import { openDB } from 'idb';

const DB_NAME = 'techy-clicker-local';
const DB_VERSION = 5;
let database;

export async function db() {
  if (!database) database = openDB(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion, _newVersion, transaction) {
      if (!database.objectStoreNames.contains('state')) database.createObjectStore('state');
      if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings');
      if (!database.objectStoreNames.contains('events')) database.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
      if (!database.objectStoreNames.contains('slots')) database.createObjectStore('slots');
      if (!database.objectStoreNames.contains('appMeta')) database.createObjectStore('appMeta');
      if (!database.objectStoreNames.contains('backups')) database.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
      if (!database.objectStoreNames.contains('musicTracks')) database.createObjectStore('musicTracks', { keyPath: 'id' });
      if (!database.objectStoreNames.contains('musicPlaylists')) database.createObjectStore('musicPlaylists', { keyPath: 'id' });
      const meta = transaction.objectStore('appMeta');
      const activeSlot = meta.get('activeSlotId');
      activeSlot.onsuccess = () => { if (!activeSlot.result) meta.put('slot-1', 'activeSlotId'); };
      if (oldVersion < 3) {
        const legacy = transaction.objectStore('state').get('current');
        legacy.onsuccess = () => {
          if (legacy.result) transaction.objectStore('slots').put(legacy.result, 'slot-1');
        };
      }
    }
  });
  return database;
}

export async function closeDatabase() {
  if (database) { database.close(); database = undefined; }
}

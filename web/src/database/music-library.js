// Imported music tracks and playlists use dedicated stores, independent from player save slots.
import { db } from './connection.js';

export async function getMusicTracks() {
  const database = await db();
  return database.getAll('musicTracks');
}

export async function saveMusicTrack(track) {
  const database = await db();
  await database.put('musicTracks', track);
}

export async function deleteMusicTrack(id) {
  const database = await db();
  await database.delete('musicTracks', id);
}


export async function getMusicPlaylists() {
  const database = await db();
  return database.getAll('musicPlaylists');
}

export async function saveMusicPlaylist(playlist) {
  const database = await db();
  await database.put('musicPlaylists', playlist);
}

export async function deleteMusicPlaylist(id) {
  const database = await db();
  await database.delete('musicPlaylists', id);
}

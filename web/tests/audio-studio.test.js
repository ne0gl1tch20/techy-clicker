import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEmbeddedTags } from '../src/core/audio-metadata.js';
import { readStyles } from './helpers/styles.js';

const source = path => readFileSync(resolve(path), 'utf8');

function id3Frame(id, value) {
  const text = new TextEncoder().encode(value);
  const payload = new Uint8Array(text.length + 1);
  payload[0] = 3;
  payload.set(text, 1);
  const frame = new Uint8Array(10 + payload.length);
  for (let i = 0; i < 4; i++) frame[i] = id.charCodeAt(i);
  new DataView(frame.buffer).setUint32(4, payload.length);
  frame.set(payload, 10);
  return frame;
}

test('reads embedded ID3 title and artist tags from MP3 files', () => {
  const frames = [id3Frame('TIT2', 'Night Drive'), id3Frame('TPE1', 'Example Artist'), id3Frame('TALB', 'After Hours')];
  const size = frames.reduce((sum, frame) => sum + frame.length, 0);
  const bytes = new Uint8Array(10 + size);
  bytes.set([0x49, 0x44, 0x33, 3, 0, 0, (size >> 21) & 127, (size >> 14) & 127, (size >> 7) & 127, size & 127]);
  let offset = 10;
  for (const frame of frames) { bytes.set(frame, offset); offset += frame.length; }
  assert.deepEqual(parseEmbeddedTags(bytes.buffer, 'fallback.mp3'), {
    title: 'Night Drive', artist: 'Example Artist', album: 'After Hours'
  });
});

test('falls back to the file name when embedded title metadata is absent', () => {
  const result = parseEmbeddedTags(new Uint8Array(16).buffer, 'ambient-loop.ogg');
  assert.equal(result.title, 'ambient-loop');
  assert.equal(result.artist, '');
});

test('music library persists named playlists and uses Android audio focus', () => {
  const connection = source('src/database/connection.js');
  const music = source('src/database/music-library.js');
  const manager = source('src/core/extra-managers.js');
  const native = source('native/android/SharedAudioPlugin.java');
  assert.match(connection, /DB_VERSION = 6/);
  assert.match(connection, /musicPlaylists/);
  assert.match(music, /getMusicPlaylists/);
  assert.match(music, /saveMusicPlaylist/);
  assert.match(manager, /getMusicPlaylists/);
  assert.match(manager, /music-playlist-create/);
  assert.match(manager, /music-add-library-track/);
  assert.match(manager, /music-library-track/);
  assert.match(manager, /activePlaylistId/);
  assert.match(manager, /requestAudioFocus/);
  assert.match(manager, /audioFocusChanged/);
  assert.match(manager, /continue-after-audio-focus-loss/);
  assert.doesNotMatch(manager.slice(manager.indexOf('async function setupAudioFocus'), manager.indexOf('async function requestMusicFocus')), /audio\\.pause\\(/);
  assert.match(manager, /backgroundMute = false/);
  assert.match(manager, /backgroundMuteModeVersion===2/);
  assert.match(manager, /audio-focus-not-granted-continuing-playback/);
  assert.match(manager, /resumeAfterBackground/);
  assert.match(native, /AudioManager\\.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK/);
  assert.match(native, /setWillPauseWhenDucked\\(false\\)/);
  assert.match(native, /requestAudioFocus/);
  assert.match(native, /abandonAudioFocus/);
  const html = source('index.html');
  assert.match(html, /id="music-background-mute" type="checkbox">/);
  assert.match(html, /Background muting is optional/);
});

test('audio mixer volume controls stack title, description and full-width slider', () => {
  const html = source('index.html');
  const styles = readStyles();
  assert.ok(html.includes('class="setting-row music-range-setting"><span><b>Background music volume</b><small>Music playback level</small></span><input id="music-volume"'));
  assert.ok(html.includes('class="setting-row music-range-setting"><span><b>Sound effects volume</b><small>Reserved mixer level for game effects</small></span><input id="sfx-volume"'));
  assert.ok(styles.includes('.music-range-setting{display:grid;grid-template-columns:minmax(0,1fr)'));
  assert.ok(styles.includes('.music-range-setting input[type="range"]{appearance:auto;-webkit-appearance:slider-horizontal;width:100%'));
});

test('hexadecimal sound test auditions only real in-game and Wish effects', () => {
  const html = source('index.html');
  const audio = source('src/ui/audio.js');
  const settings = source('src/interactions/settings.js');
  assert.match(html, /id="sound-test-prev"/);
  assert.match(html, /id="sound-test-value"[^>]*>00</);
  assert.match(html, /id="sound-test-next"/);
  assert.match(html, /id="sound-test-play"/);
  assert.doesNotMatch(html, /Browse the hexadecimal sound bank/);
  assert.match(settings, /Number\(value\) % 17/);
  assert.match(audio, /const soundTestBank = \[/);
  assert.match(audio, /phase: 'launch'/);
  assert.match(audio, /phase: 'impact'/);
  assert.match(audio, /phase: 'reveal', rarity: 5/);
  assert.match(audio, /function playSoundTest\(code\)/);
  assert.match(audio, /oscillator\.type = 'sine'/);
  assert.doesNotMatch(audio, /oscillator\.type = 'square'|type: 'square'/);
  assert.doesNotMatch(audio, /waveforms =|0A-FF generate/);
  assert.match(audio, /return \{ getUISfxVolume, playUISound, playSoundTest/);
});


test('Wish cutscene schedules a dedicated explosion layer at the visual impact beat', () => {
  const cinematicAudio = source('src/ui/cinematic-audio.js');
  const wishCinematic = source('src/ui/wish-cinematic.js');
  assert.ok(cinematicAudio.includes("phase==='explosion'"));
  assert.ok(cinematicAudio.includes("tone(42,0,.95,.16,35,0,'sawtooth')"));
  assert.ok(cinematicAudio.includes("later(()=>playWish('explosion',rarity),3820)"));
  assert.ok(wishCinematic.includes('cinematicAudio?.scheduleWishSequence?.(maxRarity)'));
  assert.ok(wishCinematic.includes("cinematicAudio?.playWish?.('impact', maxRarity)"));
  assert.ok(wishCinematic.includes("if (reduceMotion) cinematicAudio?.playWish?.('explosion', maxRarity)"));
});
test('Prestige card recommends affordable purchase and announces new affordability', async () => {
  const renderer = source('src/ui/game-renderer.js');
  const styles = source('src/styles/05-home-gameplay.css');
  assert.ok(renderer.includes("t('RECOMMENDED')"));
  assert.ok(renderer.includes("card.classList.toggle('is-recommended', affordable)"));
  assert.ok(renderer.includes("toast(t('Prestige is now ready to buy!'))"));
  assert.ok(renderer.includes('previousPrestigeAffordable === false && affordable'));
  assert.ok(styles.includes('#prestige-card.is-recommended'));
  assert.ok(styles.includes('.prestige-recommended-badge'));
  const localeFiles = (await import('node:fs/promises')).readdir;
  const names = (await localeFiles(new URL('../src/locales/', import.meta.url))).filter(name => name.endsWith('.json'));
  assert.equal(names.length, 23);
  for (const name of names) {
    const locale = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../src/locales/' + name, import.meta.url), 'utf8'));
    assert.ok(locale.RECOMMENDED, name + ': missing RECOMMENDED');
    assert.ok(locale['Prestige is now ready to buy!'], name + ': missing localized Prestige toast');
  }
});

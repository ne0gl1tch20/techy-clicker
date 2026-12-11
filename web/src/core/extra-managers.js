import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  listSaveSlots, createSaveSlot, renameSaveSlot, setActiveSaveSlot,
  duplicateSaveSlot, deleteSaveSlot, exportSaveSlot, importSaveSlot,
  getActiveSaveSlotId, db, getMusicTracks, saveMusicTrack, deleteMusicTrack
} from './database.js';

const SharedAudio = registerPlugin('SharedAudio');

const $ = (s, root = document) => root.querySelector(s);
const MUSIC_KEY = 'techy-clicker-music-v1';
const SUPPORTED = /\.(mp3|wav|ogg|flac|m4a)$/i;
let audio;
let tracks = [];
let activeTrackId = null;
let repeatMode = 'all';
let shuffle = false;
let musicVolume = 0.65;
let sfxVolume = 0.8;
let fadeTimer = null;
let backgroundMute = true;
let setupDone = false;

function safeText(value) { return String(value ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function saveMusicPrefs() {
  localStorage.setItem(MUSIC_KEY, JSON.stringify({ activeTrackId, repeatMode, shuffle, musicVolume, sfxVolume, backgroundMute, position: audio?.currentTime || 0 }));
}
function fadeTo(target, duration = 450) {
  clearInterval(fadeTimer);
  const start = audio.volume, began = performance.now();
  fadeTimer = setInterval(() => {
    const t = Math.min(1, (performance.now() - began) / duration);
    audio.volume = Math.max(0, Math.min(1, start + (target - start) * t));
    if (t >= 1) clearInterval(fadeTimer);
  }, 25);
}
function activeTrack() { return tracks.find(track => track.id === activeTrackId) || null; }
function renderTracks() {
  const list = $('#music-track-list');
  if (!list) return;
  list.innerHTML = tracks.map((track, index) => `<div class="music-track ${track.id === activeTrackId ? 'is-active' : ''}" data-track="${safeText(track.id)}"><button class="music-track-play" data-play-track="${safeText(track.id)}" aria-label="Play ${safeText(track.name)}">${track.id === activeTrackId && !audio.paused ? 'Ⅱ' : '▶'}</button><span class="music-track-meta"><b>${safeText(track.name)}</b><small>${safeText(track.type || 'Audio')} · ${track.duration ? Math.floor(track.duration / 60) + ':' + String(Math.floor(track.duration % 60)).padStart(2,'0') : 'Duration unknown'}</small></span><button class="music-track-up" data-move-up="${safeText(track.id)}" ${index===0?'disabled':''}>↑</button><button class="music-track-down" data-move-down="${safeText(track.id)}" ${index===tracks.length-1?'disabled':''}>↓</button><button data-remove-track="${safeText(track.id)}" aria-label="Remove track">×</button></div>`).join('') || '<p class="about-description">Your playlist is empty. Import a local audio file to begin.</p>';
  const current = activeTrack();
  $('#music-now-playing').textContent = current ? current.name : 'Nothing playing';
  $('#music-repeat').textContent = 'REPEAT · ' + repeatMode.toUpperCase();
  $('#music-shuffle').classList.toggle('selected', shuffle);
}
async function refreshTracks() { tracks = (await getMusicTracks()).sort((a,b)=>(a.order||0)-(b.order||0)); renderTracks(); }\nasync function importPendingSharedAudio() {
  try {
    const result = await SharedAudio.getPendingFiles();
    const pending = result.files || [];
    if (!pending.length) return;
    for (const item of pending) {
      if (!SUPPORTED.test(item.name || '')) continue;
      const response = await fetch(Capacitor.convertFileSrc(item.path));
      if (!response.ok) throw new Error('Could not read shared audio file ' + item.name);
      const blob = await response.blob();
      const track = { id: 'music-' + crypto.randomUUID(), name: String(item.name).replace(/\.[^.]+$/, ''), type: item.mime || blob.type || 'Audio', size: blob.size, blob, order: tracks.length, addedAt: Date.now(), duration: 0 };
      await saveMusicTrack(track);
      const probe = new Audio(URL.createObjectURL(blob));
      probe.addEventListener('loadedmetadata', async () => { track.duration = probe.duration; await saveMusicTrack(track); URL.revokeObjectURL(probe.src); await refreshTracks(); }, { once: true });
    }
    await SharedAudio.clearPendingFiles();
    await refreshTracks();
  } catch (error) {
    console.warn('Shared audio import could not finish.', error);
  }
}

async function playTrack(id, resume = false) {
  const track = tracks.find(item => item.id === id);
  if (!track) return;
  const previous = activeTrack();
  if (previous?.id === id && !audio.paused) { audio.pause(); renderTracks(); saveMusicPrefs(); return; }
  fadeTo(0, 160);
  setTimeout(() => {
    if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(track.blob);
    activeTrackId = id;
    audio.load();
    audio.onloadedmetadata = () => {
      if (!resume) audio.currentTime = 0;
      audio.volume = 0;
      audio.play().then(() => fadeTo(musicVolume, 500)).catch(() => {});
      renderTracks();
      saveMusicPrefs();
    };
  }, 170);
}
function nextTrack() {
  if (!tracks.length) return;
  const index = tracks.findIndex(track => track.id === activeTrackId);
  const next = shuffle ? tracks[Math.floor(Math.random() * tracks.length)] : tracks[(index + 1) % tracks.length];
  if (repeatMode === 'one' && !shuffle) { audio.currentTime = 0; audio.play(); return; }
  if (index === tracks.length - 1 && repeatMode === 'off' && !shuffle) { audio.pause(); return; }
  playTrack(next.id);
}
function downloadText(name, content) {
  const url = URL.createObjectURL(new Blob([content], {type:'application/json'}));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function renderSaveSlots() {
  const slots = await listSaveSlots(), active = await getActiveSaveSlotId(), target = $('#save-slot-list');
  if (!target) return;
  target.innerHTML = slots.map(slot => `<article class="save-slot-card ${slot.id===active?'is-active':''}"><div class="save-slot-heading"><div><b>${safeText(slot.name)}</b><small>${slot.id===active?'ACTIVE SLOT':'LOCAL SAVE SLOT'} · ${slot.lastPlayed ? 'Last played '+new Date(slot.lastPlayed).toLocaleString() : 'Not played yet'}</small></div><strong>${Math.floor(slot.points).toLocaleString()} TP</strong></div><div class="save-slot-actions"><button data-slot-switch="${safeText(slot.id)}" ${slot.id===active?'disabled':''}>SWITCH</button><button data-slot-rename="${safeText(slot.id)}">RENAME</button><button data-slot-duplicate="${safeText(slot.id)}">DUPLICATE</button><button data-slot-export="${safeText(slot.id)}">EXPORT</button><button data-slot-import="${safeText(slot.id)}">IMPORT</button><button data-slot-delete="${safeText(slot.id)}" ${slot.id===active||slots.length===1?'disabled':''}>DELETE</button></div></article>`).join('');
}
function bindSlotActions(persist, reload) {
  $('#save-slot-create')?.addEventListener('click', async () => {
    const name = prompt('Name your new save slot:', 'New Slot'); if (name === null) return;
    try { await createSaveSlot(name); await renderSaveSlots(); } catch (error) { alert(error.message); }
  });
  $('#save-slot-list')?.addEventListener('click', async event => {
    const button = event.target.closest('button'); if (!button) return;
    const id = Object.entries(button.dataset)[0]?.[1]; if (!id) return;
    try {
      if (button.dataset.slotSwitch) { await persist(); await setActiveSaveSlot(id); location.reload(); }
      else if (button.dataset.slotRename) { const name=prompt('New slot name:'); if(name!==null){await renameSaveSlot(id,name);await renderSaveSlots();} }
      else if (button.dataset.slotDuplicate) { const name=prompt('Name for the copy:','Backup copy'); if(name!==null){await duplicateSaveSlot(id,name);await renderSaveSlots();} }
      else if (button.dataset.slotDelete) { if(confirm('Delete this save slot permanently?')){await deleteSaveSlot(id);await renderSaveSlots();} }
      else if (button.dataset.slotExport) { downloadText('techy-clicker-'+id+'.json',await exportSaveSlot(id)); }
      else if (button.dataset.slotImport) { const input=$('#save-slot-import-file'); input.dataset.targetSlot=id; input.click(); }
    } catch(error) { alert(error.message); }
  });
  $('#save-slot-import-file')?.addEventListener('change', async event => {
    const file=event.target.files?.[0], id=event.target.dataset.targetSlot;
    if(!file||!id)return;
    try { await importSaveSlot(id,await file.text()); await renderSaveSlots(); alert('Save imported. A backup of the previous slot was kept.'); }
    catch(error){alert('Import failed: '+error.message);}
    finally{event.target.value='';}
  });
}
export async function setupExtraManagers({ persist, setPage }) {
  if (setupDone) return; setupDone = true;
  const database = await db();
  if (!database.objectStoreNames.contains('musicTracks')) return;
  audio = new Audio(); audio.preload = 'metadata'; audio.loop = false;\n  audio.addEventListener('error', () => alert('This audio file could not be played. It may be damaged or use an unsupported codec.'));
  let prefs = {}; try { prefs = JSON.parse(localStorage.getItem(MUSIC_KEY) || '{}'); } catch {}
  activeTrackId=prefs.activeTrackId||null; repeatMode=prefs.repeatMode||'all'; shuffle=!!prefs.shuffle;
  musicVolume=Number.isFinite(prefs.musicVolume)?prefs.musicVolume:.65;
  sfxVolume=Number.isFinite(prefs.sfxVolume)?prefs.sfxVolume:.8;
  backgroundMute=prefs.backgroundMute!==false;
  await refreshTracks();
  await importPendingSharedAudio();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) importPendingSharedAudio(); });
  window.addEventListener('focus', importPendingSharedAudio);
  if(activeTrackId && tracks.some(t=>t.id===activeTrackId)) {
    const position=Number(prefs.position)||0;
    await playTrack(activeTrackId,true);
    audio.addEventListener('loadedmetadata',()=>{audio.currentTime=Math.min(position,audio.duration||position);},{once:true});
  }
  audio.addEventListener('ended',nextTrack);
  audio.addEventListener('timeupdate',()=>{const duration=audio.duration||0;$('#music-time').textContent=duration?Math.floor(audio.currentTime/60)+':'+String(Math.floor(audio.currentTime%60)).padStart(2,'0')+' / '+Math.floor(duration/60)+':'+String(Math.floor(duration%60)).padStart(2,'0'):'--:--';});
  $('#open-save-slots')?.addEventListener('click',async()=>{await renderSaveSlots();setPage('slots');});
  $('#open-music-studio')?.addEventListener('click',()=>setPage('music'));
  bindSlotActions(persist,()=>location.reload());
  $('#music-import')?.addEventListener('change',async event=>{
    const files=Array.from(event.target.files||[]);
    for(const file of files){
      if(!SUPPORTED.test(file.name)){alert('Unsupported audio file: '+file.name);continue;}
      if(file.size>250*1024*1024){alert('File is larger than the 250 MB import limit.');continue;}
      const id='music-'+crypto.randomUUID();
      const track={id,name:file.name.replace(/\.[^.]+$/,''),type:file.type||file.name.split('.').pop().toUpperCase(),size:file.size,blob:file,order:tracks.length,addedAt:Date.now(),duration:0};
      await saveMusicTrack(track);
      const probe=new Audio(URL.createObjectURL(file));
      probe.addEventListener('loadedmetadata',async()=>{track.duration=probe.duration;await saveMusicTrack(track);URL.revokeObjectURL(probe.src);await refreshTracks();},{once:true});\n      probe.addEventListener('error',async()=>{await deleteMusicTrack(id);URL.revokeObjectURL(probe.src);await refreshTracks();alert('This file could not be decoded as supported audio.');},{once:true});
    }
    await refreshTracks(); event.target.value='';
  });
  $('#music-track-list')?.addEventListener('click',async event=>{
    const b=event.target.closest('button');if(!b)return;
    if(b.dataset.playTrack)await playTrack(b.dataset.playTrack);
    if(b.dataset.removeTrack){if(confirm('Remove this track from your library?')){await deleteMusicTrack(b.dataset.removeTrack);if(activeTrackId===b.dataset.removeTrack){audio.pause();activeTrackId=null;}await refreshTracks();saveMusicPrefs();}}
    const move=b.dataset.moveUp||b.dataset.moveDown;
    if(move){const i=tracks.findIndex(t=>t.id===move),j=i+(b.dataset.moveUp?-1:1);if(j>=0&&j<tracks.length){[tracks[i].order,tracks[j].order]=[tracks[j].order,tracks[i].order];await saveMusicTrack(tracks[i]);await saveMusicTrack(tracks[j]);await refreshTracks();}}
  });
  $('#music-play')?.addEventListener('click',()=>activeTrackId?playTrack(activeTrackId):tracks[0]&&playTrack(tracks[0].id));
  $('#music-next')?.addEventListener('click',nextTrack);
  $('#music-repeat')?.addEventListener('click',()=>{repeatMode=repeatMode==='all'?'one':repeatMode==='one'?'off':'all';renderTracks();saveMusicPrefs();});
  $('#music-shuffle')?.addEventListener('click',()=>{shuffle=!shuffle;renderTracks();saveMusicPrefs();});
  $('#music-volume')?.addEventListener('input',event=>{musicVolume=Number(event.target.value)/100;if(!audio.paused)audio.volume=musicVolume;saveMusicPrefs();});
  $('#sfx-volume')?.addEventListener('input',event=>{sfxVolume=Number(event.target.value)/100;saveMusicPrefs();});
  $('#music-background-mute')?.addEventListener('change',event=>{backgroundMute=event.target.checked;saveMusicPrefs();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){saveMusicPrefs();if(backgroundMute)fadeTo(0,250);}else if(!audio.paused)fadeTo(musicVolume,500);});
  window.addEventListener('pagehide',saveMusicPrefs);
  const musicImport=$('#music-import');
  if(musicImport){musicImport.disabled=false;musicImport.title='Import after first launch setup is complete';}
  const volume=$('#music-volume');if(volume)volume.value=String(Math.round(musicVolume*100));
  const sfx=$('#sfx-volume');if(sfx)sfx.value=String(Math.round(sfxVolume*100));
  const mute=$('#music-background-mute');if(mute)mute.checked=backgroundMute;
  await renderSaveSlots();renderTracks();
}

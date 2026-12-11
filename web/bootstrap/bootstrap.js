import { Capacitor, registerPlugin } from '@capacitor/core';
const SharedAudio = registerPlugin('SharedAudio');
const BundleUpdater = registerPlugin('BundleUpdater');
const $ = selector => document.querySelector(selector);
const PROFILE_KEY = 'techy-clicker-launcher-v1';
const DEBUG_KEY = 'techy-clicker-debug';
const logs = [];
let debug = new URLSearchParams(location.search).get('debug') === '1' || localStorage.getItem(DEBUG_KEY) === 'true';
let profile = null, avatar='◈', banner='aurora', slot='slot-1';
const log=(level,message)=>{const row={time:new Date().toLocaleTimeString(),level,message:String(message)};logs.push(row);if(logs.length>250)logs.shift();if(debug){$('#debug-panel').classList.remove('hidden');$('#logs').textContent=logs.map(x=>'['+x.time+'] '+x.level+' '+x.message).join('\n');$('#logs').scrollTop=$('#logs').scrollHeight;}};
const id=()=> 'TC-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
function showError(error){$('#download-step').classList.remove('hidden');$('#profile-step').classList.add('hidden');$('#error-panel').classList.remove('hidden');$('#error-message').textContent=error.message||String(error);$('#download-title').textContent='Download paused';$('#download-message').textContent='Your profile is safe. The game has not launched because its resources are incomplete. Check your connection and retry.';$('#progress-label').textContent='Download failed · use RETRY DOWNLOAD to try again';$('#retry-download').textContent='RETRY DOWNLOAD';log('ERROR',error.message||String(error));}
async function setupProfile(){
  try{const stored=await SharedAudio.getLauncherProfile();if(stored.value){profile=JSON.parse(stored.value);localStorage.setItem(PROFILE_KEY,stored.value);}}catch{}
  if(!profile){try{profile=JSON.parse(localStorage.getItem(PROFILE_KEY)||'null')}catch{}}
  if(profile?.setupComplete){$('#profile-step').classList.add('hidden');$('#download-step').classList.remove('hidden');$('#download-title').textContent='Welcome back';$('#download-message').textContent='Your profile is saved. Resume downloading the game resources.';$('#retry-download').textContent='RESUME DOWNLOAD';}
  const accountId=profile?.accountId||id();
  avatar=profile?.avatar||avatar; banner=profile?.banner||banner; slot=profile?.activeSlotId||slot;
  $('#account-id').textContent=accountId;
  $('#display-name').value=profile?.displayName||'';
  $('#preview-name').textContent=profile?.displayName||'New Player';
  $('#preview-avatar').textContent=avatar;
  $('#profile-preview').dataset.banner=banner;
  document.querySelectorAll('[data-avatar]').forEach(x=>x.classList.toggle('selected',x.dataset.avatar===avatar));
  document.querySelectorAll('[data-banner]').forEach(x=>x.classList.toggle('selected',x.dataset.banner===banner));
  document.querySelectorAll('[data-slot]').forEach(x=>x.classList.toggle('selected',x.dataset.slot===slot));
  $('#display-name').addEventListener('input',e=>$('#preview-name').textContent=e.target.value.trim()||'New Player');
  $('#avatars').addEventListener('click',e=>{const b=e.target.closest('[data-avatar]');if(!b)return;avatar=b.dataset.avatar;document.querySelectorAll('[data-avatar]').forEach(x=>x.classList.toggle('selected',x===b));$('#preview-avatar').textContent=avatar;});
  $('#banners').addEventListener('click',e=>{const b=e.target.closest('[data-banner]');if(!b)return;banner=b.dataset.banner;document.querySelectorAll('[data-banner]').forEach(x=>x.classList.toggle('selected',x===b));$('#profile-preview').dataset.banner=banner;});
  $('#slots').addEventListener('click',e=>{const b=e.target.closest('[data-slot]');if(!b)return;slot=b.dataset.slot;document.querySelectorAll('[data-slot]').forEach(x=>x.classList.toggle('selected',x===b));});
  $('#start-download').addEventListener('click',async()=>{const name=$('#display-name').value.trim();if(!name){$('#display-name').focus();return;}profile={schemaVersion:1,accountId,displayName:name,avatar,banner,activeSlotId:slot,setupComplete:true,createdAt:Date.now()};const serialized=JSON.stringify(profile);localStorage.setItem(PROFILE_KEY,serialized);try{await SharedAudio.setLauncherProfile({value:serialized});}catch(error){log('WARN','Native profile backup unavailable: '+(error.message||String(error)));}localStorage.setItem('techy-clicker-suppress-daily-popup-once','true');$('#profile-step').classList.add('hidden');$('#download-step').classList.remove('hidden');log('PROFILE','Saved local profile '+name+' · '+accountId);log('SAVE','Selected '+slot);log('CONFIRM','Player confirmed START DOWNLOAD');downloadResources();});
}
async function downloadResources(){
  $('#error-panel').classList.add('hidden');$('#retry-download').disabled=true;$('#error-retry').disabled=true;$('#retry-download').textContent='DOWNLOADING…';$('#download-title').textContent='Downloading game resources';$('#download-message').textContent='Keep the app open while the game files are downloaded and verified.';$('#progress-label').textContent='Checking update manifest…';
  try{
    if(!navigator.onLine)throw new Error('No internet connection. Connect and retry the download.');
    if(!Capacitor.isNativePlatform())throw new Error('The native downloader is unavailable in this preview.');
    const response=await fetch('https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json',{cache:'no-store',headers:{Accept:'application/json'}});
    if(!response.ok)throw new Error('Update manifest returned HTTP '+response.status);
    const manifest=await response.json();
    if(manifest.enabled!==true||!manifest.version||!manifest.url||! /^[a-f0-9]{64}$/i.test(manifest.sha256||''))throw new Error('No valid game resource bundle is published yet.');
    const url=new URL(manifest.url);if(url.protocol!=='https:'||url.hostname!=='ne0gl1tch20.github.io'||!url.pathname.startsWith('/techy-clicker/updates/'))throw new Error('The resource URL is not trusted.');
    if(!Capacitor.isNativePlatform()||!Capacitor.isPluginAvailable('BundleUpdater'))throw new Error('The native resource installer is not available in this build.');
    const status=await BundleUpdater.getStatus();
    if(status.version&&status.version!=='builtin'&&status.serverPath&&status.serverPath!=='public'){ $('#progress-label').textContent='Resources already installed · opening game…';location.reload();return; }
    log('MANIFEST','Found resource bundle v'+manifest.version);
    const listener=await BundleUpdater.addListener('downloadProgress',event=>{const pct=Number(event.percent);const fill=$('#progress-fill');if(pct>=0){fill.style.width=Math.min(100,pct)+'%';}const mb=n=>(Number(n||0)/1048576).toFixed(1)+' MB';const line=event.phase==='downloading'?(pct>=0?Math.round(pct)+'% · ':'')+mb(event.downloadedBytes)+(event.totalBytes>0?' / '+mb(event.totalBytes):' downloaded'):event.phase==='verifying'?'Verifying SHA-256 checksum…':event.phase==='installing'?'Installing game resources…':'Connecting to resource server…';$('#progress-label').textContent=line;log(event.phase?.toUpperCase()||'DOWNLOAD',line);});
    try{await BundleUpdater.install({url:manifest.url,version:manifest.version,sha256:manifest.sha256});}
    finally{await listener.remove();}
    $('#progress-fill').style.width='100%';$('#progress-label').textContent='Installed · launching game…';log('SUCCESS','Resource bundle installed; restarting into game');setTimeout(()=>location.reload(),500);
  }catch(error){showError(error);}
  finally{$('#retry-download').disabled=false;$('#error-retry').disabled=false;if(!$('#error-panel').classList.contains('hidden'))$('#retry-download').textContent='RETRY DOWNLOAD';}
}
$('#retry-download').addEventListener('click',downloadResources);
$('#error-retry').addEventListener('click',downloadResources);
$('#edit-profile').addEventListener('click',()=>{$('#download-step').classList.add('hidden');$('#profile-step').classList.remove('hidden');});
$('#copy-logs').addEventListener('click',()=>navigator.clipboard?.writeText(logs.map(x=>'['+x.time+'] '+x.level+' '+x.message).join('\n')));
$('#export-logs').addEventListener('click',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([logs.map(x=>'['+x.time+'] '+x.level+' '+x.message).join('\n')],{type:'text/plain'}));a.download='techy-clicker-launcher.log';a.click();URL.revokeObjectURL(a.href);});
try{const info=await BundleUpdater.getAppInfo();debug=debug||info.channel==='debug';if(info.channel==='debug')localStorage.setItem(DEBUG_KEY,'true');}catch{}
if(debug)$('#debug-panel').classList.remove('hidden');
log('BOOT','Minimal Android launcher initialized');
await setupProfile();
if(profile?.setupComplete){log('PROFILE','Loaded saved profile '+profile.displayName);}

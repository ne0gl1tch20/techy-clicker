import { Application, Container, Graphics } from 'pixi.js';
import { GENERATORS } from './data/game-data.js';
import { loadSave, saveGame, loadSettings, saveSettings, resetDatabase } from './core/database.js';
import { click, tick, buyGenerator, buyTapUpgrade, prestige, applyOfflineProgress, generatorCost, recalculateRate } from './core/economy.js';
import { icon, mountIcons } from './ui/icons.js';
import './styles.css';

const $ = selector => document.querySelector(selector);
let state, settings, pixi, lastFrame = performance.now(), saveTimer, toastTimer;
let page = 'home';
const format = value => {
  const n = Math.max(0, Number(value) || 0);
  if (settings?.compact && n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
  if (settings?.compact && n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return Math.floor(n).toLocaleString();
};
const toast = message => {
  const node = $('#toast'); node.textContent = message; node.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('visible'), 1900);
};
async function persist() {
  try { await saveGame(state); $('#save-status').textContent = 'SAVED'; }
  catch { $('#save-status').textContent = 'SAVE ERROR'; toast('Could not save locally'); }
}
function renderGenerators(target, limit = Infinity) {
  target.innerHTML = GENERATORS.slice(0, limit).map((item, index) => {
    const owned = state.generatorCounts[index] || 0;
    const cost = generatorCost(index, owned);
    return '<article class="generator-card"><div class="generator-icon">'+icon(item.icon, 22)+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>OWNED · '+owned+' · +'+format(item.baseRate * state.prestigeMultiplier)+'/SEC</span></div><button class="buy-button" data-buy="'+index+'" '+(state.points < cost ? 'disabled' : '')+'><b>'+format(cost)+'</b><small>BUY</small></button></article>';
  }).join('');
}
function render() {
  $('#points').textContent = format(state.points);
  $('#rate').textContent = format(state.perSecond);
  $('#per-tap').textContent = '+' + format(state.perClick * state.prestigeMultiplier * (1 + state.permanentClickLevel * .25));
  $('#lifetime').textContent = format(state.lifetimePoints);
  $('#taps').textContent = format(state.totalClicks);
  renderGenerators($('#home-generators'), 3);
  renderGenerators($('#shop-generators'));
  $('#tap-upgrade').innerHTML = '<div><span class="kicker">TAP POWER · LEVEL '+state.upgradeLevel+'</span><h3>Double tap strength</h3><p>Increase your manual production.</p></div><button class="buy-button" id="buy-tap" '+(state.points < state.upgradeCost ? 'disabled' : '')+'><b>'+format(state.upgradeCost)+'</b><small>UPGRADE</small></button>';
  $('#prestige-card').innerHTML = '<div><span class="kicker">PERMANENT PROGRESSION</span><h3>Prestige · '+state.prestige+'</h3><p>Reset current production for one Core and a permanent +25% multiplier.</p></div><button class="buy-button" id="prestige" '+(state.points < state.prestigeCost ? 'disabled' : '')+'><b>'+format(state.prestigeCost)+'</b><small>PRESTIGE</small></button>';
  $('#stats-grid').innerHTML = [['Lifetime points',format(state.lifetimePoints)],['Total taps',format(state.totalClicks)],['Points / second',format(state.perSecond)],['Generators',state.generatorCounts.reduce((a,b)=>a+b,0)],['Prestige',state.prestige],['Cores',state.cores],['Tap upgrades',state.upgradeLevel],['Daily streak',state.dailyStreak]].map(([k,v])=>'<div class="stat-card"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  const canClaim = !state.lastDailyClaim || Date.now() - state.lastDailyClaim >= 86400000;
  $('#daily-card').innerHTML = '<div><span class="kicker">DAILY SUPPLY DROP</span><h3>Day '+Math.min(7,state.dailyStreak+1)+' reward</h3><p>Claim '+format(100 * Math.min(7,state.dailyStreak+1))+' Tech Points. Your streak resets after 48 hours away.</p></div><button class="buy-button" id="daily-claim" '+(!canClaim?'disabled':'')+'><b>'+ (canClaim?'CLAIM':'WAIT') +'</b><small>DAILY</small></button>';
  document.querySelectorAll('[data-buy]').forEach(button => button.addEventListener('click', () => {
    if (buyGenerator(state, Number(button.dataset.buy))) { render(); persist(); }
    else toast('Not enough Tech Points');
  }));
  $('#buy-tap').addEventListener('click', () => { if (buyTapUpgrade(state)) { render(); persist(); } else toast('Not enough Tech Points'); });
  $('#prestige').addEventListener('click', () => { if (prestige(state)) { render(); persist(); toast('Prestige complete · +1 Core'); } else toast('You need 1,000,000 Tech Points'); });
  $('#daily-claim').addEventListener('click', () => {
    const now = Date.now();
    if (state.lastDailyClaim && now - state.lastDailyClaim < 86400000) return;
    if (state.lastDailyClaim && now - state.lastDailyClaim > 172800000) state.dailyStreak = 0;
    state.dailyStreak = Math.min(7, state.dailyStreak + 1);
    const reward = 100 * state.dailyStreak;
    state.points += reward; state.lifetimePoints += reward; state.lastDailyClaim = now;
    render(); persist(); toast('+' + format(reward) + ' Tech Points claimed');
  });
}
function setPage(next) {
  page = next;
  document.querySelectorAll('.home-screen,.shop-screen,.stats-screen,.settings-screen').forEach(node => node.classList.add('hidden'));
  $('.'+next+'-screen').classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach(node => node.classList.toggle('active', node.dataset.page === next));
  $('#screen').scrollTo({ top: 0, behavior: settings.reducedMotion ? 'instant' : 'smooth' });
}
function setupSettings() {
  for (const [key,id] of [['reducedMotion','reduced-motion'],['particles','particles'],['haptics','haptics'],['compact','compact']]) {
    const input = $('#'+id); input.checked = !!settings[key];
    input.addEventListener('change', async () => { settings[key] = input.checked; await saveSettings(settings); render(); if (key === 'reducedMotion' || key === 'particles') drawStage(); });
  }
  $('#reset-save').addEventListener('click', async () => {
    if (!confirm('Reset all local Techy Clicker progress? This cannot be undone.')) return;
    await resetDatabase(); location.reload();
  });
}
async function setupStage() {
  pixi = new Application();
  await pixi.init({ backgroundAlpha: 0, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, resizeTo: $('#pixi-stage') });
  $('#pixi-stage').appendChild(pixi.canvas);
  pixi.canvas.setAttribute('aria-hidden','true');
  drawStage();
  pixi.ticker.add(() => { if (!settings.reducedMotion) ringRoot.rotation += 0.0008; });
}
let stageRoot, ringRoot;
function drawStage() {
  if (!pixi) return;
  pixi.stage.removeChildren();
  stageRoot = new Container(); ringRoot = new Container(); stageRoot.addChild(ringRoot); pixi.stage.addChild(stageRoot);
  const w = Math.max(1, $('#pixi-stage').clientWidth), h = Math.max(1, $('#pixi-stage').clientHeight);
  const cx = w/2, cy = h/2;
  const ring = new Graphics().circle(cx,cy,Math.min(w,h)*.37).stroke({color:0x3a9d91,width:1.5,alpha:.45});
  const inner = new Graphics().circle(cx,cy,Math.min(w,h)*.29).stroke({color:0x4ed2bf,width:1,alpha:.22});
  const core = new Graphics().roundRect(cx-47,cy-47,94,94,22).fill({color:0x173a3a}).stroke({color:0x62d7c4,width:2,alpha:.9});
  core.roundRect(cx-34,cy-34,68,68,15).stroke({color:0x8ce8d9,width:1,alpha:.4});
  core.moveTo(cx-16,cy).lineTo(cx+16,cy).stroke({color:0x8ce8d9,width:2});
  core.moveTo(cx,cy-16).lineTo(cx,cy+16).stroke({color:0x8ce8d9,width:2});
  ringRoot.addChild(ring,inner); stageRoot.addChild(core);
  if (settings.particles && !settings.reducedMotion) {
    for (let i=0;i<18;i++) {
      const a = i/18*Math.PI*2, r = Math.min(w,h)*(.39 + (i%3)*.035);
      const dot = new Graphics().circle(cx+Math.cos(a)*r,cy+Math.sin(a)*r, i%4===0?2.5:1.4).fill({color:0x75dfcf,alpha:.48});
      ringRoot.addChild(dot);
    }
  }
}
async function doTap() {
  const earned = click(state); render(); persist();
  const button = $('#tap-button'); button.classList.remove('pressed'); void button.offsetWidth; button.classList.add('pressed');
  if (settings.haptics) { try { const { Haptics } = await import('@capacitor/haptics'); await Haptics.impact({ style: 'LIGHT' }); } catch {} }
  toast('+'+format(earned)+' TP');
}
async function boot() {
  mountIcons();
  settings = await loadSettings();
  state = await loadSave();
  recalculateRate(state);
  const offline = applyOfflineProgress(state);
  if (offline.earned > 0) toast('Welcome back · +'+format(offline.earned)+' offline TP');
  await setupStage();
  render(); setupSettings();
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.page)));
  document.querySelectorAll('[data-nav]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.nav)));
  $('#settings-shortcut').addEventListener('click', () => setPage('settings'));
  $('#tap-button').addEventListener('click', doTap);
  setInterval(() => { const now = performance.now(); tick(state,Math.min((now-lastFrame)/1000,1)); lastFrame=now; render(); }, 250);
  saveTimer = setInterval(persist,10000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); else { lastFrame=performance.now(); } });
  window.addEventListener('resize', () => drawStage());
  window.addEventListener('pagehide', () => { persist(); });
}
boot().catch(error => { console.error(error); toast('Could not start local game engine'); });

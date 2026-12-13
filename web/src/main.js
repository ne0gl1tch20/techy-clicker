import { Application, Assets, Container, Graphics, Sprite } from 'pixi.js';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
const BundleUpdater = registerPlugin('BundleUpdater');
import { GENERATORS, CORE_UPGRADES, GEM_SHOP_ITEMS, ACHIEVEMENTS } from './data/game-data.js';
import { DAILY_GEM_REWARDS, dailyGemReward } from './core/daily-rewards.js';
import { loadSave, saveGame, loadSettings, saveSettings, setActiveSaveSlot } from './core/database.js';
import { runFirstLaunchSetup, getLauncherProfile, updateLauncherProfile, emitLauncherLog, isLauncherDebugEnabled } from './core/launcher.js';
import { setupExtraManagers } from './core/extra-managers.js';
import { getEventConfig, saveEventConfig, getEventView, claimBetaReward, recordEventPlaytime, getSeasonalProductionMultiplier } from './core/events.js';
import { EMPLOYEES, normalizeTeamState, getTeamBonuses, getTeamRoster, getTeamCandidates, getTeamChillRoster, restEmployee, hireEmployee, expandTeam, upgradeEmployee, nextSlotCost } from './core/team.js';
import { getProductionBreakdown, click, tick, buyGenerator, buyTapUpgrade, buyCoreUpgrade, buyGemShopItem, gemShopCost, prestige, applyOfflineProgress, generatorCost, coreUpgradeCost, recalculateRate, claimAchievementReward, getAchievementProgress, evaluateAchievements } from './core/economy.js';
import { icon, mountIcons } from './ui/icons.js';
import { mountMinigames, createMinigameDevSuite, ARCADE_GAME_IDS } from './core/minigames.js';
import { addNotification, getNotifications, hasUnreadEventContent, markEventContentRead, markNotificationRead, dismissNotification, snoozeNotification, normalizeNotificationPreferences, claimNotificationRewards, claimAllNotificationRewards } from './core/notifications.js';
import { supportsAndroidNotifications, getAndroidNotificationPermission, enableAndroidNotifications, disableAndroidNotifications, syncAndroidNotifications, addAndroidNotificationActionListener } from './core/android-notifications.js';
import { parseMarkdown } from './core/markdown.js';
import { awardSaveRankExp, saveRankThreshold, getPrestigeSaveRankExp } from './core/progression.js';
import { CHARACTERS, STARTER_CHARACTER_IDS, WISH_COST, WISH_TEN_COST, WISH_RATES, FIVE_STAR_PITY, FOUR_STAR_PITY, performWishes, claimStarterCharacter, setActiveCharacter, upgradeCharacter, normalizeCollection } from './core/wishes.js';
import { getLanguage, getLanguages, initI18n, setLanguage, t, setLocalizedText } from './core/i18n.js';
import { createAnimationLab } from './core/animation-lab.js';
import { enqueueSaveRankReveals as buildSaveRankRevealQueue, consumeNextSaveRankReveal, normalizePendingSaveRankReveals } from './core/save-rank-reveals.js';
import CHANGELOG from './content/CHANGELOG.md?raw';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './styles.css';

const $ = selector => document.querySelector(selector);
const BUILD_INFO = {
  app: import.meta.env.VITE_APP_VERSION || '0.3.0',
  channel: import.meta.env.VITE_BUILD_CHANNEL || (import.meta.env.DEV ? 'debug' : 'web'),
  id: import.meta.env.VITE_BUILD_ID || 'local',
  number: import.meta.env.VITE_BUILD_NUMBER || 'local',
  resourceVersion: import.meta.env.VITE_RESOURCE_VERSION || 'local',
  commit: import.meta.env.VITE_COMMIT_SHA || 'local',
  date: import.meta.env.VITE_BUILD_DATE || 'local build',
  pixi: '8.14.3',
  capacitor: '7.4.3',
  database: 5
};
let webRegistration = null;

const devLogs = [];
let saveQueue = Promise.resolve();
let state, settings, pixi, processorTexture, coreVisual, tapPulse = 0, lastFrame = performance.now(), toastTimer;
let currentPage = 'home';
let minigamesController = null;
let minigameDevLaunch = null;
let backNavigationReady = false;
let tpCounterAnimating = false;
let tpCounterAnimationFrame = 0;
let tpCounterValue = null;
const NUMBER_SUFFIXES = [
  [1e63, 'Vgn'], [1e60, 'Nod'], [1e57, 'Ocd'], [1e54, 'Spd'],
  [1e51, 'Sxd'], [1e48, 'Qid'], [1e45, 'Qad'], [1e42, 'Td'],
  [1e39, 'Dd'], [1e36, 'Ud'], [1e33, 'Dc'], [1e30, 'No'],
  [1e27, 'Oc'], [1e24, 'Sp'], [1e21, 'Sx'], [1e18, 'Qi'],
  [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']
];
const format = value => {
  const n = Math.max(0, Number(value) || 0);
  if (settings?.compact && n >= 1e3) {
    const [threshold, suffix] = NUMBER_SUFFIXES.find(([limit]) => n >= limit) || [1, ''];
    const scaled = n / threshold;
    const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
    return scaled.toFixed(digits).replace(/\.0+$|(?<=\.[0-9]*)0+$/, '').replace(/\.$/, '') + suffix;
  }
  if (!Number.isFinite(n)) return '∞';
  return Math.floor(n).toLocaleString(getLanguage());
};
const formatRate = value => {
  const n = Math.max(0, Number(value) || 0);
  if (settings?.compact && n >= 1e3) return format(n);
  if (!Number.isFinite(n)) return '∞';
  return n.toLocaleString(getLanguage(), { maximumFractionDigits: 2 });
};
function animateTPCount(target, previousValue) {
  const node = $('#points');
  if (!node) return;
  const start = tpCounterValue == null ? previousValue : tpCounterValue;
  const end = Number(target) || 0;
  cancelAnimationFrame(tpCounterAnimationFrame);
  if (settings.reducedMotion || !Number.isFinite(start) || end <= start) {
    tpCounterAnimating = false;
    tpCounterValue = end;
    node.textContent = format(end);
    return;
  }
  tpCounterAnimating = true;
  const started = performance.now();
  const duration = 460;
  const step = now => {
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    tpCounterValue = start + (end - start) * eased;
    node.textContent = format(tpCounterValue);
    if (progress < 1) tpCounterAnimationFrame = requestAnimationFrame(step);
    else {
      tpCounterValue = end;
      node.textContent = format(end);
      tpCounterAnimating = false;
    }
  };
  tpCounterAnimationFrame = requestAnimationFrame(step);
}
function animateChangedText(node, value) {
  if (!node) return;
  const next = String(value);
  if (node.textContent === next) return;
  node.textContent = next;
  if (settings.reducedMotion) return;
  node.classList.remove('text-value-change');
  void node.offsetWidth;
  node.classList.add('text-value-change');
  node.addEventListener('animationend', () => node.classList.remove('text-value-change'), { once: true });
}
function animatePurchase(selector) {
  const nodes = [...document.querySelectorAll(selector)];
  const target = nodes.find(node => node.getClientRects().length) || nodes[0];
  if (!target || settings.reducedMotion) return;
  const card = target.matches('.generator-card,.upgrade-card') ? target : target.closest('.generator-card,.upgrade-card') || target;
  card.classList.remove('purchase-success');
  void card.offsetWidth;
  card.classList.add('purchase-success');
  card.addEventListener('animationend', () => card.classList.remove('purchase-success'), { once: true });
}
function animateGemsToWallet(amount, sourceRect = null) {
  if (!amount) return;
  const wallet = $('#gem-wallet');
  const shopBalance = $('#gem-shop-balance');
  const visible = node => { if(!node)return false; const r=node.getBoundingClientRect(); return r.width>0&&r.height>0; };
  const target = visible(wallet) ? wallet : visible(shopBalance) ? shopBalance : null;
  if (!target) return;
  const end = target.getBoundingClientRect();
  const start = sourceRect || { left: end.left, top: end.top, width: end.width, height: end.height };
  const sx = start.left + start.width / 2, sy = start.top + start.height / 2;
  const ex = end.left + end.width / 2, ey = end.top + end.height / 2;
  target.classList.remove('gem-wallet-receiving');
  void target.offsetWidth;
  target.classList.add('gem-wallet-receiving');
  if (settings?.reducedMotion || typeof document.createElement('span').animate !== 'function') return;
  const count = Math.min(8, Math.max(3, Math.ceil(Math.log10(Number(amount) + 1) * 2)));
  for (let i=0;i<count;i++) {
    const gem=document.createElement('span'); gem.className='gem-flight'; gem.textContent='◆';
    gem.style.left=sx+'px'; gem.style.top=sy+'px'; document.body.appendChild(gem);
    const spread=(i-(count-1)/2)*7;
    const dx=ex-sx+spread, dy=ey-sy+spread*.35;
    const animation=gem.animate([
      { transform:'translate(-50%,-50%) scale(.65) rotate(0deg)', opacity:0 },
      { transform:'translate(calc(-50% + '+(dx*.35)+'px),calc(-50% + '+(dy*.35)+'px)) scale(1.15) rotate(90deg)', opacity:1, offset:.28 },
      { transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(.25) rotate(240deg)', opacity:0 }
    ],{duration:620+i*35,delay:i*38,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'});
    animation.finished.catch(()=>{}).finally(()=>gem.remove());
  }
}
const toast = message => {
  const node = $('#toast'); node.textContent = message; node.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('visible'), 2100);
};
async function persist() {
  const snapshot = structuredClone(state);
  $('#save-status').textContent = 'SAVING';
  saveQueue = saveQueue.catch(() => {}).then(() => saveGame(snapshot));
  try {
    await saveQueue;
    $('#save-status').textContent = 'SAVED';
  } catch {
    $('#save-status').textContent = 'SAVE ERROR';
    toast('Could not save locally');
  }
}
const GENERATOR_ART = {
  'auto-tapper': 'satellite',
  'mini-server': 'storage-module',
  'cloud-cluster': 'satellite',
  'data-center': 'storage-module',
  'quantum-core': 'reactor',
  'ai-factory': 'solar-array'
};
function renderGenerators(target, limit = Infinity) {
  target.innerHTML = GENERATORS.slice(0, limit).map((item, index) => {
    const owned = state.generatorCounts[index] || 0, cost = generatorCost(index, owned, state);
    const art = GENERATOR_ART[item.id];
    const base = import.meta.env.BASE_URL;
    const vector = base + 'resources/ui/' + art + '.svg';
    const raster = base + 'resources/assets/' + art + '.png';
    const visual = art
      ? '<picture class="generator-art"><source type="image/svg+xml" srcset="'+vector+'"><img src="'+raster+'" alt="" loading="lazy" decoding="async"></picture>'
      : icon(item.icon,22);
    if (target.id === 'home-generators') {
      return '<article class="generator-card home-generator-card"><div class="home-generator-top"><div class="generator-icon home-generator-icon">'+visual+'</div><span class="home-generator-tag">GENERATOR</span></div><div class="generator-copy home-generator-copy"><strong>'+item.name+'</strong><span class="home-generator-stats"><span>Owned '+owned+'</span><span>+'+formatRate(item.baseRate*state.prestigeMultiplier)+'/s</span></span></div><button class="buy-button home-generator-buy" data-buy="'+index+'" aria-label="Buy '+item.name+' for '+format(cost)+' Tech Points" '+(state.points<cost?'disabled':'')+'><b>'+icon('tech-points',14)+format(cost)+'</b><small>BUY</small></button></article>';
    }
    return '<article class="generator-card"><div class="generator-icon">'+visual+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>OWNED · '+owned+' · +'+formatRate(item.baseRate*state.prestigeMultiplier)+'/SEC</span></div><button class="buy-button" data-buy="'+index+'" '+(state.points<cost?'disabled':'')+'><b>'+format(cost)+'</b><small>BUY</small></button></article>';
  }).join('');
}
function renderGemShop() {
  const target=$('#gem-shop-items'); if(!target)return;
  target.innerHTML=GEM_SHOP_ITEMS.map(item=>{
    const level=Math.max(0,Math.floor(Number(state.gemUpgrades?.[item.effect])||0));
    const maxed=level>=item.maxLevel, cost=gemShopCost(item,level);
    return '<article class="generator-card gem-shop-card"><div class="generator-icon gem-shop-icon">'+icon(item.icon,22)+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>LEVEL · '+level+' / '+item.maxLevel+'</span></div><button class="buy-button gem-buy-button" data-gem-buy="'+item.id+'" '+(maxed||(state.gems||0)<cost?'disabled':'')+'><b>'+(maxed?'MAX':format(cost)+' ◆')+'</b><small>'+(maxed?'OWNED':'BUY')+'</small></button></article>';
  }).join('');
  const balance=$('#gem-shop-balance'); if(balance)balance.textContent=format(state.gems||0);
}
function renderCoreUpgrades() {
  $('#core-balance').textContent = state.cores+' CORES';
  $('#core-upgrades').innerHTML = CORE_UPGRADES.map(item => {
    const key = item.effect==='tap'?'permanentClickLevel':item.effect==='income'?'permanentIncomeLevel':'permanentDiscountLevel';
    const level = state[key] || 0, cost = coreUpgradeCost(item,level), maxed = level>=item.maxLevel;
    return '<article class="generator-card"><div class="generator-icon">'+icon(item.effect==='tap'?'cpu':item.effect==='income'?'server':'database',22)+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>LEVEL · '+level+' / '+item.maxLevel+'</span></div><button class="buy-button" data-core="'+item.id+'" '+(maxed||state.cores<cost?'disabled':'')+'><b>'+(maxed?'MAX':cost+' CORE')+'</b><small>'+(maxed?'DONE':'UPGRADE')+'</small></button></article>';
  }).join('');
}
function renderStarterPack() {
  const target=$('#starter-character-pack');if(!target)return;
  const collection=normalizeCollection(state.collection);
  if(collection.starterPackClaimed){
    const active=CHARACTERS.find(item=>item.id===collection.activeCharacterId);
    target.innerHTML='<div class="starter-pack-card"><div><span class="kicker">'+t('STARTER CHARACTER PACK')+'</span><strong>'+t('Starter selection claimed')+'</strong><small>'+(active?t(active.name)+' · '+t(active.role):t('Choose an active character in Wishes'))+'</small></div><span class="status-pill">CLAIMED</span></div>';
    return;
  }
  target.innerHTML='<div class="starter-pack-card"><div><span class="kicker">'+t('STARTER CHARACTER PACK')+'</span><strong>'+t('Meet your starter team')+'</strong><small>'+STARTER_CHARACTER_IDS.map(id=>{const item=CHARACTERS.find(character=>character.id===id);return item.portrait+' '+t(item.name);}).join(' · ')+'</small></div><button class="starter-choice" data-starter-character="nova"><b>'+t('Claim all three starters')+'</b><small>'+t('Free · one-time starter team')+'</small></button></div>';
}
function renderPersonPortrait(item) {
  const palettes={mint:['#1d514a','#8ce0c7'],violet:['#40305e','#c7a8ff'],gold:['#5b4825','#f2d38a'],pink:['#5a3347','#f0a8c6'],blue:['#29465f','#9bcfff'],orange:['#5c4029','#ffc18b']};
  const palette=palettes[item.color]||palettes.violet;
  const seed=String(item.id||item.name).split('').reduce((sum,char)=>sum+char.charCodeAt(0),0);
  const hair=seed%3===0?'M23 31 Q23 10 40 10 Q58 10 58 31 L54 25 Q49 18 40 18 Q30 18 26 27Z':seed%3===1?'M23 30 Q20 9 41 9 Q62 9 58 34 L53 27 L51 18 Q39 23 28 18 L27 29Z':'M24 30 Q22 12 40 11 Q59 12 57 31 L53 25 Q49 17 40 17 Q31 17 27 25Z';
  return '<svg class="team-avatar-svg" viewBox="0 0 80 80" role="img" aria-label="'+item.name+' portrait" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="avatar-'+item.id+'" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+palette[0]+'"/><stop offset="1" stop-color="#17252d"/></linearGradient></defs><rect width="80" height="80" rx="20" fill="url(#avatar-'+item.id+')"/><circle cx="63" cy="16" r="3" fill="'+palette[1]+'" opacity=".7"/><path d="M14 80 Q16 53 40 51 Q64 53 66 80" fill="'+palette[1]+'" opacity=".92"/><path d="M31 49 L31 57 Q40 64 49 57 L49 49" fill="#d99a78"/><ellipse cx="40" cy="34" rx="17" ry="20" fill="#dca987"/><path d="'+hair+'" fill="#30252a"/><path d="M32 36h3 M45 36h3" stroke="#392b2c" stroke-width="2.2" stroke-linecap="round"/><path d="M36 44 Q40 47 44 44" fill="none" stroke="#995f58" stroke-width="1.8" stroke-linecap="round"/><path d="M25 31 Q23 40 27 47 M55 31 Q57 40 53 47" fill="none" stroke="#30252a" stroke-width="4" stroke-linecap="round"/><path d="M29 61 Q40 68 51 61" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/></svg>';
}
let teamLayoutMode='grid';
const teamExpandedSections=new Set();
function renderTeam() {
  renderStarterPack();
  const team=normalizeTeamState(state), bonuses=getTeamBonuses(state);
  const capacity=$('#team-capacity'), power=$('#team-power'), count=$('#team-roster-count'), chillCount=$('#team-chill-count');
  if(capacity)capacity.textContent=team.employees.length+' / '+team.slots;
  if(power)power.textContent='+'+Math.round((bonuses.tapMultiplier-1)*100)+'% TAP';
  if(count)count.textContent=team.employees.length+' HIRED';
  if(chillCount)chillCount.textContent=team.resting.length+' RESTING';
  document.querySelectorAll('[data-team-layout]').forEach(button=>{
    const active=button.dataset.teamLayout===teamLayoutMode;
    button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));
  });
  const roster=$('#team-roster'), chill=$('#team-chill'), candidates=$('#team-candidates'), hired=getTeamRoster(state);
  const layoutClass=teamLayoutMode==='list'?'team-grid team-list':'team-grid';
  [roster,chill,candidates].forEach(target=>{if(target)target.className=layoutClass;});
  const cardTop=item=>'<div class="team-card-top"><div class="team-portrait '+(item.color||'violet')+'">'+renderPersonPortrait(item)+'</div><div class="team-card-title"><strong>'+item.name+'</strong><small>'+item.role+'</small>'+(item.essential?'<span class="team-essential">ESSENTIAL PERSONNEL</span>':item.isCharacter?'<span class="team-essential">'+item.rarity+'★ WISH CHARACTER</span>':'')+'</div></div>';
  const renderPeople=(items,section,renderCard)=>items.slice(0,teamExpandedSections.has(section)?items.length:8).map(renderCard).join('')+(items.length>8?'<button type="button" class="team-expand-toggle" data-team-expand-section="'+section+'" aria-expanded="'+teamExpandedSections.has(section)+'">'+(teamExpandedSections.has(section)?'SHOW LESS':'SHOW ALL · '+(items.length-8)+' MORE')+'</button>':'');
  if(roster)roster.innerHTML=hired.length?renderPeople(hired,'hired',item=>{
    const level=team.levels[item.id]||0,cost=Math.floor(500*Math.pow(level+1,2)*(1+item.cost/12000));
    return '<article class="team-card">'+cardTop(item)+'<p class="team-card-description">'+item.description+'</p><div class="team-perk">'+item.perk+'</div><div class="team-card-actions"><button class="buy-button" data-level-employee="'+item.id+'" '+(level>=20||state.points<cost?'disabled':'')+'><b>'+(level>=20?'MAX LEVEL':format(cost)+' TP')+'</b><small>'+(level>=20?'MAXED':'PROMOTE')+'</small></button><button class="team-rest-button" data-rest-employee="'+item.id+'" aria-label="Send '+item.name+' to the Chill slots">☕ Take a break</button></div></article>';
  }):'<div class="team-empty"><span>◈</span><strong>Your company is waiting for its first hire.</strong><small>Recruit a specialist below to unlock your first team perk.</small></div>';
  const resting=getTeamChillRoster(state);
  if(chill)chill.innerHTML=resting.length?renderPeople(resting,'break',item=>{
    const level=team.levels[item.id]||0;
    return '<article class="team-card team-resting-card">'+cardTop(item)+'<p class="team-card-description">Taking a well-earned break. Level and progress are preserved.</p><span class="team-resting-label">ON BREAK · LVL '+(level+1)+'</span><button class="buy-button" data-hire-employee="'+item.id+'" '+(team.employees.length>=team.slots||state.points<item.cost?'disabled':'')+'><b>'+format(item.cost)+' TP</b><small>'+(team.employees.length>=team.slots?'NO OPEN SLOT':'REHIRE')+'</small></button></article>';
  }):'<p class="team-footnote">No one is on break right now. Send a teammate here whenever they need time off.</p>';
  const available=getTeamCandidates(state);
  if(candidates)candidates.innerHTML=available.length?renderPeople(available,'inventory',item=>{
    const full=team.employees.length>=team.slots;
    return '<article class="team-card">'+cardTop(item)+'<p class="team-card-description">'+item.description+'</p><div class="team-perk">'+item.perk+'</div><button class="buy-button" data-hire-employee="'+item.id+'" '+(full||state.points<item.cost?'disabled':'')+'><b>'+format(item.cost)+' TP</b><small>'+(full?'NO OPEN SLOT':'HIRE')+'</small></button></article>';
  }):'<p class="team-footnote">Every available specialist has joined your company or is taking a break.</p>';
  const expand=$('#team-expand'),cost=nextSlotCost(state);
  if(expand){expand.disabled=!Number.isFinite(cost)||state.points<cost;$('#team-expand-cost').textContent=Number.isFinite(cost)?format(cost)+' TP':'MAX';$('#team-slot-description').textContent=team.slots>=8?'Maximum hiring capacity reached.':'Unlock a permanent hiring slot ('+team.slots+' / 8).';}
}
function getVisibleEventContent() {
  const view = getEventView(state);
  if (!view.enabled) return [];
  const items = [];
  if (view.seasonal) items.push({
    id: 'seasonal-' + view.seasonal.id,
    contentVersion: [view.seasonal.name, view.seasonal.subtitle, view.seasonal.dates].join('|')
  });
  items.push({ id: 'beta-program', contentVersion: 'beta-program-v1' });
  return items;
}
function renderAttentionIndicators() {
  const moreNeedsAttention = Object.values(state?.achievementStates || {}).some(item => item?.status === 'claimable');
  const unreadEvents = hasUnreadEventContent(state, getVisibleEventContent());
  const unreadNotifications = getNotifications(state, { includeRead: false }).length;
  const setIndicator = (node, visible, label) => {
    if (!node) return;
    let badge = node.querySelector('.attention-indicator');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'attention-indicator hidden';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '!';
      node.append(badge);
    }
    badge.classList.toggle('hidden', !visible);
    node.setAttribute('aria-label', visible ? label : label.replace(/, .*/, ''));
    node.dataset.attention = visible ? 'true' : 'false';
  };
  setIndicator(document.querySelector('.nav-item[data-page="more"]'), moreNeedsAttention, 'More, achievements need attention');
  setIndicator($('#open-achievements'), moreNeedsAttention, 'Achievements, reward ready to claim');
  setIndicator($('#open-events'), unreadEvents, 'Events, new content unread');
  setIndicator($('#open-notifications'), unreadNotifications > 0, 'Notifications, unread items');
}
function syncContextualNotifications() {
  if (!state || !settings) return;
  const preferences = normalizeNotificationPreferences(settings.notificationPreferences);
  let changed = false;
  const mailboxItems = Array.isArray(state.notifications) ? state.notifications : [];
  const retainedMail = mailboxItems.filter(item => !['achievement', 'nudge', 'reminder'].includes(item?.type));
  if (retainedMail.length !== mailboxItems.length) { state.notifications = retainedMail; changed = true; }
  const eventView = getEventView(state);
  if (eventView.enabled) {
    for (const task of eventView.tasks.filter(item => item.complete && !item.claimed)) {
      changed = addNotification(state, {
        type: 'event',
        title: 'Event reward ready',
        body: task.title + ' is complete. Open Events to review and claim its Gem reward.',
        dedupeKey: 'beta-reward:' + task.id,
        priority: 'high',
        action: { page: 'events' }
      }, { preferences }).ok || changed;
    }
  }
  if (changed) persist();
}
async function syncAndroidNotificationDelivery() {
  if (!state || !settings) return;
  const preferences = normalizeNotificationPreferences(settings.notificationPreferences);
  if (!preferences.androidEnabled || !preferences.enabled) {
    if (supportsAndroidNotifications()) await syncAndroidNotifications([], { enabled: false });
    return;
  }
  const permission = await getAndroidNotificationPermission();
  if (permission.display !== 'granted') {
    preferences.androidEnabled = false;
    settings.notificationPreferences = normalizeNotificationPreferences(preferences);
    await saveSettings(settings);
    await disableAndroidNotifications();
    const control = $('#notifications-android');
    if (control) control.checked = false;
    toast('Android notification permission is unavailable. The in-game inbox remains active.');
    return;
  }
  const eligible = getNotifications(state, { includeRead: false }).filter(item =>
    (item.type !== 'reminder' || preferences.reminders) && (item.type !== 'nudge' || preferences.nudges)
  );
  await syncAndroidNotifications(eligible, { enabled: true, quietHours: preferences.quietHours });
}
let activeMailFilter = 'all';
function renderNotificationCenter() {
  const list = $('#notification-list');
  const count = $('#notification-unread-count');
  if (!list) return;
  const all = getNotifications(state);
  const unread = all.filter(item => !item.readAt).length;
  const claimable = all.filter(item => item.rewards && !item.claimedAt).length;
  if (count) count.textContent = t('0 unread').replace('0', String(unread));
  const markAll = $('#mail-mark-all-read'); if (markAll) { markAll.title = t('0 unread'); markAll.setAttribute('aria-label', t('0 unread')); }
  const claimAll = $('#mail-claim-all');
  if (claimAll) { claimAll.disabled = claimable === 0; claimAll.textContent = t('CLAIM REWARD') + (claimable ? ' · ' + claimable : ''); }
  list.replaceChildren();
  const filterLabels = { all: t('Notifications'), unread: t('0 unread'), rewards: t('REWARD READY'), event: t('Events'), system: t('DATA & SYSTEM') };
  document.querySelectorAll('[data-mail-filter]').forEach(button => { button.textContent = filterLabels[button.dataset.mailFilter] || button.textContent; button.classList.toggle('is-active', button.dataset.mailFilter === activeMailFilter); });
  const filtered = activeMailFilter === 'all' ? all : all.filter(item => activeMailFilter === 'unread' ? !item.readAt : activeMailFilter === 'rewards' ? item.rewards && !item.claimedAt : item.type === activeMailFilter);
  if (!filtered.length) {
    const empty = document.createElement('p');
    empty.className = 'notification-empty';
    empty.textContent = all.length ? 'Nothing in this mailbox category.' : 'Your mailbox is empty. Game updates, event letters and reward deliveries will appear here.';
    list.append(empty);
    return;
  }
  const icons = { reminder:'◷', event:'✦', achievement:'★', reward:'◇', nudge:'↗', system:'▣' };
  for (const item of filtered) {
    const card = document.createElement('article');
    card.className = 'notification-card mail-card' + (item.readAt ? ' is-read' : ' is-unread') + (item.rewards && !item.claimedAt ? ' has-attachment' : '');
    const heading = document.createElement('div'); heading.className = 'notification-card-heading';
    const emblem = document.createElement('span'); emblem.className = 'mail-emblem mail-' + item.type; emblem.textContent = icons[item.type] || '▣';
    const title = document.createElement('strong'); title.textContent = item.title;
    const type = document.createElement('span'); type.textContent = item.type.toUpperCase();
    const subject = document.createElement('div'); subject.className = 'mail-subject'; subject.append(emblem, title);
    heading.append(subject, type);
    const meta = document.createElement('small'); meta.className = 'mail-date'; meta.textContent = new Date(item.createdAt).toLocaleString();
    const body = document.createElement('p'); body.textContent = item.body;
    card.append(heading, meta, body);
    if (item.rewards) {
      const attachment = document.createElement('div'); attachment.className = 'mail-attachment';
      attachment.textContent = 'ATTACHMENTS  ·  ' + (item.rewards.gems ? '+' + format(item.rewards.gems) + ' Gems' : '') + (item.rewards.saveRankExp ? (item.rewards.gems ? '  ·  ' : '') + '+' + format(item.rewards.saveRankExp) + ' Save Rank EXP' : '');
      card.append(attachment);
    }
    const actions = document.createElement('div'); actions.className = 'notification-card-actions';
    if (item.rewards && !item.claimedAt) {
      const claim = document.createElement('button'); claim.className = 'buy-button mail-claim'; claim.dataset.mailClaim = item.id; claim.textContent = 'CLAIM REWARDS'; actions.append(claim);
    } else if (item.rewards && item.claimedAt) {
      const claimed = document.createElement('span'); claimed.className = 'mail-claimed'; claimed.textContent = '✓ CLAIMED'; actions.append(claimed);
    }
    if (item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page)) {
      const open = document.createElement('button'); open.className = 'text-button'; open.dataset.notificationOpen = item.id; open.textContent = 'OPEN'; actions.append(open);
    }
    if (!item.readAt) {
      const read = document.createElement('button'); read.className = 'text-button'; read.dataset.notificationRead = item.id; read.textContent = 'MARK READ'; actions.append(read);
    }
    const dismiss = document.createElement('button'); dismiss.className = 'text-button'; dismiss.dataset.notificationDismiss = item.id; dismiss.textContent = 'DELETE'; actions.append(dismiss);
    card.append(actions); list.append(card);
  }
}
function setupNotificationPreferences() {
  settings.notificationPreferences = normalizeNotificationPreferences(settings.notificationPreferences);
  const prefs = settings.notificationPreferences;
  const controls = {
    'notifications-enabled': 'enabled',
    'notifications-reminders': 'reminders',
    'notifications-nudges': 'nudges'
  };
  for (const [id, key] of Object.entries(controls)) {
    const input = $('#' + id);
    if (!input) continue;
    input.checked = prefs[key];
    input.addEventListener('change', async () => {
      prefs[key] = input.checked;
      settings.notificationPreferences = normalizeNotificationPreferences(prefs);
      await saveSettings(settings);
      void syncAndroidNotificationDelivery();
    });
  }
  const quiet = $('#notifications-quiet-hours');
  if (quiet) {
    quiet.checked = prefs.quietHours.enabled;
    quiet.addEventListener('change', async () => {
      prefs.quietHours.enabled = quiet.checked;
      settings.notificationPreferences = normalizeNotificationPreferences(prefs);
      await saveSettings(settings);
      void syncAndroidNotificationDelivery();
    });
  }
  const android = $('#notifications-android');
  if (android) {
    const supported = supportsAndroidNotifications();
    android.disabled = !supported;
    android.checked = supported && prefs.androidEnabled;
    android.closest('.setting-row')?.classList.toggle('hidden', !supported);
    android.addEventListener('change', async () => {
      if (android.checked) {
        const accepted = window.confirm('Allow Techy Clicker to send optional Android notifications for rewards, events and reminders? You can still use the in-game inbox without this permission.');
        if (!accepted) { android.checked = false; return; }
        const result = await enableAndroidNotifications();
        if (!result.ok) {
          android.checked = false;
          prefs.androidEnabled = false;
          settings.notificationPreferences = normalizeNotificationPreferences(prefs);
          await saveSettings(settings);
          toast(result.reason === 'denied' ? 'Android notification permission is off. You can enable it in Android app settings.' : 'Android notifications are unavailable. The in-game inbox still works.');
          return;
        }
        prefs.androidEnabled = true;
      } else {
        prefs.androidEnabled = false;
        await disableAndroidNotifications();
      }
      settings.notificationPreferences = normalizeNotificationPreferences(prefs);
      await saveSettings(settings);
      void syncAndroidNotificationDelivery();
    });
    if (supported) {
      App.addListener('appStateChange', async ({ isActive }) => {
        if (!isActive || !prefs.androidEnabled) return;
        const permission = await getAndroidNotificationPermission();
        if (permission.display !== 'granted') {
          prefs.androidEnabled = false;
          android.checked = false;
          settings.notificationPreferences = normalizeNotificationPreferences(prefs);
          await saveSettings(settings);
          await disableAndroidNotifications();
          toast('Android notification permission was turned off. Your in-game inbox is unaffected.');
        } else {
          void syncAndroidNotificationDelivery();
        }
      });
    }
  }
}
function renderAchievements() {
  const states = state.achievementStates || {};
  const unlocked = ACHIEVEMENTS.filter(item => ['claimable','claimed'].includes(states[item.id]?.status)).length;
  const claimable = ACHIEVEMENTS.filter(item => states[item.id]?.status === 'claimable').length;
  const count = $('#achievement-count');
  if (count) count.textContent = unlocked+' / '+ACHIEVEMENTS.length+' · '+claimable+' '+t('READY');
  const groups = [...new Set(ACHIEVEMENTS.map(item => item.category || 'Progression'))];
  $('#achievement-list').innerHTML = groups.map(category => {
    const entries = ACHIEVEMENTS.filter(item => (item.category || 'Progression') === category);
    return '<section class="achievement-category"><div class="section-heading"><div><span class="kicker">'+t('CATEGORY')+'</span><h2>'+t(category)+'</h2></div><span class="status-pill">'+entries.filter(item => states[item.id]?.status === 'claimed').length+' / '+entries.length+'</span></div>'+entries.map(item => {
      const status = states[item.id]?.status || 'locked';
      const ready = status === 'claimable', claimed = status === 'claimed';
      const progress = getAchievementProgress(item, state);
      const percent = Math.round((claimed || ready ? 1 : progress.ratio) * 100);
      return '<article class="achievement-row '+(ready?'claimable':claimed?'unlocked':'')+'"><span class="achievement-mark">'+(claimed?'✓':ready?'!':'·')+'</span><div><strong>'+item.name+'</strong><small>'+item.description+'</small><small class="achievement-state">'+(claimed?t('CLAIMED'):ready?t('REWARD READY'):t('IN PROGRESS'))+' · '+format(progress.current)+' / '+format(progress.target)+'</small><span class="achievement-progress-track"><span style="width:'+percent+'%"></span></span></div><div class="achievement-reward"><span>+'+format(item.gems)+' ◆</span><small>+'+format(item.saveRankExp)+' '+t('SR EXP')+'</small>'+(ready?'<button class="buy-button achievement-claim" data-claim-achievement="'+item.id+'">'+t('Claim')+'</button>':'')+'</div></article>';
    }).join('')+'</section>';
  }).join('');
}
let activeWishReveal = null;
function closeWishReveal() {
  const overlay = document.querySelector('.wish-reveal-backdrop');
  if (overlay?.dataset.fallbackTimer) clearTimeout(Number(overlay.dataset.fallbackTimer));
  overlay?.remove();
  activeWishReveal = null;
}
function showWishSummary() {
  if (!activeWishReveal || activeWishReveal.summaryShown) return;
  const overlay = document.querySelector('.wish-reveal-backdrop');
  if (!overlay) return;
  activeWishReveal.summaryShown = true;
  playWishSound('summary', Math.max(...activeWishReveal.results.map(entry => entry.character.rarity || 3)));
  const { results } = activeWishReveal;
  overlay.classList.add('is-summary');
  const title = overlay.querySelector('.wish-reveal-title');
  const stage = overlay.querySelector('.wish-reveal-stage');
  const controls = overlay.querySelector('.wish-reveal-controls');
  title.textContent = 'WISHES OBTAINED';
  stage.innerHTML = '<div class="wish-summary-grid">' + results.map((entry,index) => {
    const item = entry.character;
    return '<article class="wish-summary-item rarity-' + item.rarity + '"><span class="wish-summary-index">' + (index + 1) + '</span><span class="wish-summary-portrait">' + item.portrait + '</span><strong>' + t(item.name) + '</strong><small>' + item.rarity + '★ · ' + (entry.duplicate ? '+' + entry.fragments + ' fragments' : 'NEW') + '</small></article>';
  }).join('') + '</div>';
  controls.innerHTML = '<button class="buy-button" data-wish-reveal-close>CONTINUE</button>';
}
function revealNextWish() {
  if (!activeWishReveal) return;
  const overlay = document.querySelector('.wish-reveal-backdrop');
  if (!overlay) return;
  if (activeWishReveal.index >= activeWishReveal.results.length) { showWishSummary(); return; }
  const entry = activeWishReveal.results[activeWishReveal.index];
  const item = entry.character;
  playWishSound('reveal', item.rarity);
  const stage = overlay.querySelector('.wish-reveal-stage');
  overlay.querySelector('.wish-reveal-title').textContent = 'OBTAINED · ' + (activeWishReveal.index + 1) + ' / ' + activeWishReveal.results.length;
  stage.innerHTML = '<div class="wish-reveal-card rarity-' + item.rarity + '"><span class="wish-reveal-stars">' + '★'.repeat(item.rarity) + '</span><span class="wish-reveal-portrait">' + item.portrait + '</span><strong>' + t(item.name) + '</strong><small>' + t(item.role) + '</small><span class="wish-reveal-detail">' + (entry.duplicate ? 'DUPLICATE · +' + entry.fragments + ' FRAGMENTS' : 'NEW CHARACTER') + '</span></div>';
  overlay.querySelector('.wish-reveal-progress').textContent = (activeWishReveal.index + 1) + ' of ' + activeWishReveal.results.length;
  overlay.querySelector('.wish-reveal-controls').innerHTML = '<button class="buy-button" data-wish-reveal-next>' + (activeWishReveal.index + 1 === activeWishReveal.results.length ? 'VIEW SUMMARY' : 'NEXT · TAP TO REVEAL') + '</button><button class="text-button" data-wish-reveal-skip>SKIP REVEAL</button>';
}
function startWishReveal(results, count) {
  closeWishReveal();
  activeWishReveal = { results, index: 0, summaryShown: false };
  const overlay = document.createElement('div');
  overlay.className = 'wish-reveal-backdrop';
  overlay.innerHTML = '<section class="wish-reveal-modal" role="dialog" aria-modal="true" aria-label="Wish reveal"><header><span class="kicker">SIGNAL CONSTELLATION</span><button class="text-button" data-wish-reveal-skip>SKIP</button></header><h2 class="wish-reveal-title">A SIGNAL FROM THE SKY</h2><div class="wish-reveal-progress">Preparing your wish…</div><div class="wish-reveal-stage"><div class="wish-sky"><span class="wish-starfield"></span><span class="wish-meteor">✦</span><span class="wish-tech-core">◈</span></div><p>Something is descending from the constellation.</p></div><div class="wish-reveal-controls"><span class="wish-countdown">5 SECOND REVEAL</span></div></section>';
  document.body.append(overlay);
  playWishSound('launch');
  let skyFinished = false;
  let fallback;
  const finishSky = () => {
    if (skyFinished || !activeWishReveal || document.querySelector('.wish-reveal-backdrop') !== overlay || overlay.classList.contains('is-summary')) return;
    skyFinished = true;
    if (fallback) clearTimeout(fallback);
    overlay.classList.add('sky-complete');
    playWishSound('impact');
    revealNextWish();
  };
  const reduceMotion = Boolean(settings?.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  if (reduceMotion) setTimeout(finishSky, 100);
  else overlay.querySelector('.wish-meteor').addEventListener('animationend', finishSky, { once: true });
  fallback = setTimeout(finishSky, reduceMotion ? 120 : 5100);
  overlay.dataset.fallbackTimer = String(fallback);
}
function renderWishes() {
  const collection=normalizeCollection(state.collection);
  const balance=$('#wishes-balance');if(balance)balance.textContent=format(state.gems||0);
  const pity5=$('#wishes-pity-five');if(pity5)pity5.textContent=String(Math.max(0,FIVE_STAR_PITY-collection.wish.pity5));
  const pity4=$('#wishes-pity-four');if(pity4)pity4.textContent=String(Math.max(0,FOUR_STAR_PITY-collection.wish.pity4));
  const total=$('#wishes-total');if(total)total.textContent=format(collection.wish.totalWishes);
  const results=$('#wish-results');
  if(results){
    if(collection.lastResults.length){
      results.dataset.hasResults='true';
      results.innerHTML='<div class="wish-result-heading"><strong>'+t('Wish results')+'</strong><small>'+format(collection.lastResults.length)+' '+t('recent results')+'</small></div><div class="wish-result-grid">'+collection.lastResults.map(entry=>{const character=CHARACTERS.find(item=>item.id===entry.characterId);return '<article class="wish-result rarity-'+entry.rarity+'"><span>'+character.portrait+'</span><strong>'+t(character.name)+'</strong><small>'+entry.rarity+'★ · '+(entry.duplicate?'+'+entry.fragments+' '+t('Fragments'):t('New character'))+'</small></article>';}).join('')+'</div>';
    }else{results.dataset.hasResults='';results.innerHTML='<p class="team-footnote">'+t('Your wish results will appear here.')+'</p>';}
  }
  const list=$('#character-collection');
  if(list)list.innerHTML=CHARACTERS.map(item=>{
    const owned=collection.characters[item.id],active=collection.activeCharacterId===item.id;
    const level=owned?.level||0,fragments=owned?.fragments||0;
    return '<article class="character-card rarity-'+item.rarity+' '+(owned?'is-owned':'is-locked')+'"><div class="character-card-top"><span class="character-portrait">'+item.portrait+'</span><div><span class="kicker">'+t('RARITY')+' '+item.rarity+'★</span><strong>'+t(item.name)+'</strong><small>'+t(item.role)+'</small></div><span class="character-level">'+(owned?'LV '+(level+1):t('NOT OWNED'))+'</span></div><p>'+t(item.description)+'</p><div class="character-perk">'+t(item.perk)+' · +'+Math.round(item.bonus*(1+level*.1)*100)+'%</div>'+(owned?'<small>'+format(fragments)+' / 50 '+t('FRAGMENTS')+'</small><div class="character-actions"><button class="text-button" data-active-character="'+item.id+'" '+(active?'disabled':'')+'>'+(active?t('ACTIVE'):t('SET ACTIVE'))+'</button><button class="text-button" data-upgrade-character="'+item.id+'" '+(level>=10||fragments<50?'disabled':'')+'>'+t('UPGRADE')+'</button></div>':'<small>'+t('Collect through Wishes or the Starter Character Pack.')+'</small>')+'</article>';
  }).join('');
}
let lastObservedSaveRank = null;
const pendingSaveRankReveals = [];
let activeSaveRankReveal = false;
function enqueueSaveRankReveals(currentRank) {
  const rank = Math.max(1, Math.floor(Number(currentRank) || 1));
  if (lastObservedSaveRank === null) lastObservedSaveRank = rank;
  if (rank > lastObservedSaveRank) {
    state.pendingSaveRankReveals = buildSaveRankRevealQueue(state.pendingSaveRankReveals, lastObservedSaveRank, rank);
    lastObservedSaveRank = rank;
    void persist();
  } else {
    state.pendingSaveRankReveals = normalizePendingSaveRankReveals(state.pendingSaveRankReveals);
  }
  showNextSaveRankReveal();
}
function showNextSaveRankReveal() {
  if (activeSaveRankReveal) return;
  const queued = Array.isArray(state?.pendingSaveRankReveals) ? state.pendingSaveRankReveals : [];
  if (!queued.length) return;
  const rank = queued[0];
  activeSaveRankReveal = true;
  let modal = $('#save-rank-up-modal');
  if (!modal) {
    document.body.insertAdjacentHTML('beforeend', '<div id="save-rank-up-modal" class="rank-up-backdrop" role="dialog" aria-modal="true" aria-labelledby="rank-up-title" aria-hidden="true"><section class="rank-up-card"><span class="kicker">PROGRESSION UNLOCKED</span><div class="rank-up-emblem">SR</div><h2 id="rank-up-title">SAVE RANK UP</h2><strong id="rank-up-value"></strong><p id="rank-up-description">Your progress carries forward. Keep building your network.</p><button type="button" class="buy-button" id="rank-up-continue"><b>CONTINUE</b></button><small class="rank-up-queue" id="rank-up-queue"></small></section></div>');
    modal = $('#save-rank-up-modal');
    $('#rank-up-continue').addEventListener('click', () => {
      modal.classList.add('hidden'); modal.setAttribute('aria-hidden','true'); activeSaveRankReveal = false;
      const consumed = consumeNextSaveRankReveal(state.pendingSaveRankReveals);
      state.pendingSaveRankReveals = consumed.remaining;
      void persist();
      showNextSaveRankReveal();
    });
  }
  $('#rank-up-value').textContent = 'SAVE RANK ' + rank;
  $('#rank-up-description').textContent = rank === 10 ? 'Worlds and Candy World are now unlocked.' : rank === 20 ? 'Cosmic World is now unlocked.' : 'Your Save Rank increased. EXP overflow is preserved.';
  $('#rank-up-queue').textContent = queued.length > 1 ? '+' + (queued.length - 1) + ' more rank-up' + (queued.length === 2 ? '' : 's') + ' queued' : '';
  modal.classList.remove('hidden'); modal.setAttribute('aria-hidden','false');
  if (!settings?.reducedMotion) {
    const card = modal.querySelector('.rank-up-card');
    card.classList.remove('rank-up-enter'); void card.offsetWidth; card.classList.add('rank-up-enter');
  }
}

function renderSaveRank() {
  const rankState=state?.saveRank||{rank:1,exp:0,lifetimeExp:0};
  const rank=Math.max(1,Number(rankState.rank)||1), threshold=saveRankThreshold(rank);
  enqueueSaveRankReveals(rank);
  const exp=Math.max(0,Number(rankState.exp)||0), percent=Math.min(100,exp/threshold*100);
  const level=$('#save-rank-level'),progress=$('#save-rank-progress-fill'),expLabel=$('#save-rank-exp'),next=$('#save-rank-next');
  if(level)level.textContent=t('SR {rank}',{rank});
  if(progress)progress.style.width=percent.toFixed(2)+'%';
  if(expLabel)expLabel.textContent=t('{current} / {target} EXP',{current:format(exp),target:format(threshold)});
  if(next)next.textContent=format(Math.max(0,threshold-exp))+' '+t('EXP to SR {rank}',{rank:rank+1});
  const total=$('#save-rank-lifetime');if(total)total.textContent=format(rankState.lifetimeExp||0);
  const worlds=$('#open-worlds');if(worlds)worlds.classList.toggle('hidden',rank<10);
  const unlocks=$('#save-rank-unlocks');
  if(unlocks)unlocks.innerHTML='<article class="world-card '+(rank>=10?'world-unlocked':'world-locked')+'"><strong>'+t('SR 10 · Worlds + Candy World')+'</strong><small>'+(rank>=10?t('UNLOCKED'):t('Reach Save Rank 10 to unlock'))+'</small></article><article class="world-card '+(rank>=20?'world-unlocked':'world-locked')+'"><strong>'+t('SR 20 · Cosmic World')+'</strong><small>'+(rank>=20?t('UNLOCKED'):t('Reach Save Rank 20 to unlock'))+'</small></article>';
}
function renderWorlds() {
  const rank=Math.max(1,Number(state?.saveRank?.rank)||1);
  const target=$('#worlds-list');if(!target)return;
  target.innerHTML=[{id:'candy',name:'Candy World',rank:10,description:'A bright world of sweets, colorful production and new discoveries.'},{id:'cosmic',name:'Cosmic World',rank:20,description:'A distant cosmic frontier waiting beyond the stars.'}].map(world=>{
    const unlocked=rank>=world.rank;
    return '<article class="world-card '+(unlocked?'world-unlocked':'world-locked')+'"><div><span class="kicker">'+(unlocked?t('WORLD AVAILABLE'):t('LOCKED')+' · SR '+world.rank)+'</span><h2>'+t(world.name)+'</h2><p>'+t(world.description)+'</p></div><span class="world-state">'+(unlocked?t('UNLOCKED'):'SR '+world.rank)+'</span></article>';
  }).join('');
}
function renderStatsDashboard() {
  const totalGenerators=(state.generatorCounts||[]).reduce((sum,count)=>sum+(Number(count)||0),0);
  const achievementStates=Object.values(state.achievementStates||{});
  const completed=achievementStates.filter(item=>['claimable','claimed'].includes(item?.status)).length;
  const claimed=achievementStates.filter(item=>item?.status==='claimed').length;
  const groups=[
    {title:'OVERVIEW',items:[[t('Lifetime Tech Points'),format(state.lifetimePoints)],[t('Current Gems'),format(state.gems||0)],[t('Prestiges'),format(state.prestige||0)],[t('Cores'),format(state.cores||0)]]},
    {title:'PRODUCTION',items:[[t('Current production'),formatRate(state.perSecond)+' TP/s'],[t('Generators owned'),format(totalGenerators)],[t('Current run'),format(state.points)+' TP']]},
    {title:'CLICKING',items:[[t('Total taps'),format(state.totalClicks||0)],[t('Tap power'),format(state.perClick||1)+' TP'],[t('Tap upgrades'),format(state.upgradeLevel||0)]]},
    {title:'UPGRADES & TEAM',items:[[t('Core upgrades'),format((state.permanentClickLevel||0)+(state.permanentIncomeLevel||0)+(state.permanentDiscountLevel||0))],[t('Employees'),format(state.team?.employees?.length||0)]]},
    {title:'WISHES',items:[[t('Total Wishes'),format(state.collection?.wish?.totalWishes||0)],[t('Characters collected'),format(Object.keys(state.collection?.characters||{}).length)]]},
    {title:'MILESTONES',items:[[t('Achievements completed'),format(completed)],[t('Achievements claimed'),format(claimed)],[t('Save Rank'), 'SR '+format(state.saveRank?.rank||1)]]}
  ];
  const target=$('#stats-grid');if(!target)return;
  target.innerHTML=groups.map(group=>'<section class="stats-group"><div class="section-heading"><div><span class="kicker">'+t(group.title)+'</span></div></div><div class="stats-grid-inner">'+group.items.map(([label,value])=>'<article class="stat-card"><span>'+label+'</span><strong>'+value+'</strong></article>').join('')+'</div></section>').join('')+'<p class="team-footnote">'+t('No lifetime Gem total is recorded for this save.')+'</p>';
}
function renderProductionBreakdown() {
  const target = $('#production-breakdown');
  if (!target) return;
  const rows = getProductionBreakdown(state);
  const total = rows.reduce((sum, item) => sum + item.rate, 0);
  if (!rows.length || total <= 0) {
    target.innerHTML = '<p class="breakdown-empty">No production yet. Buy a generator or hire an automation specialist to see where your Tech Points come from.</p>';
    return;
  }
  target.innerHTML = rows.map(item => {
    const share = Math.max(0, Math.min(100, item.rate / total * 100));
    const owned = item.id === 'team-automation' ? 'Automated taps' : item.owned + ' owned';
    return '<article class="production-row"><div class="production-row-head"><strong>' + item.name + '</strong><span>+' + formatRate(item.rate) + ' / SEC</span></div><div class="production-track"><span style="width:' + share.toFixed(2) + '%"></span></div><small>' + owned + ' · ' + share.toFixed(1) + '% of production</small></article>';
  }).join('');
}
function render() {
  renderLive();
  renderSaveRank();
  renderGenerators($('#home-generators'),3);
  renderGenerators($('#shop-generators'));
  renderGemShop();
  $('#tap-upgrade').innerHTML = '<div><span class="kicker">TAP POWER · LEVEL '+state.upgradeLevel+'</span><h3>Double tap strength</h3><p>Increase your manual production.</p></div><button class="buy-button" id="buy-tap" '+(state.points<state.upgradeCost?'disabled':'')+'><b>'+format(state.upgradeCost)+'</b><small>UPGRADE</small></button>';
  $('#prestige-card').innerHTML = '<div><span class="kicker">PERMANENT PROGRESSION</span><h3>Prestige · '+state.prestige+'</h3><p>Requirement '+format(state.points)+' / '+format(state.prestigeCost)+' TP · Gain +'+format(getPrestigeSaveRankExp(state))+' Save Rank EXP and +1 Core.</p></div><button class="buy-button" id="prestige" '+(state.points<state.prestigeCost?'disabled':'')+'><b>'+format(state.prestigeCost)+'</b><small>PRESTIGE</small></button>';
  renderCoreUpgrades();
  renderTeam();
  renderSaveRank();
  renderStatsDashboard();
  renderProductionBreakdown();
  const info=dailyInfo();
  $('#daily-card').innerHTML = '<div><span class="kicker">DAILY GEM DROP</span><h3>Day '+info.day+' reward</h3><p>'+(info.claimed?'Come back tomorrow for your next reward.':'Claim '+format(info.reward)+' Gems. Miss a full day and your streak restarts.')+'</p></div><button class="buy-button" id="daily-claim" '+(info.claimed?'disabled':'')+'><b>'+(info.claimed?'CLAIMED':'CLAIM')+'</b><small>DAILY</small></button>';
  renderAchievements();
  syncContextualNotifications();
  renderAttentionIndicators();
}
function renderLive() {
  if (!tpCounterAnimating) $('#points').textContent = format(state.points);
  animateChangedText($('#rate'), formatRate(state.perSecond));
  animateChangedText($('#gems'), format(state.gems||0));
  animateChangedText($('#gem-shop-balance'), format(state.gems||0));
  animateChangedText($('#per-tap'), '+'+format(state.perClick*state.prestigeMultiplier*(1+(state.permanentClickLevel||0)*.25)*(1+(state.gemUpgrades?.tap||0)*.1)*getTeamBonuses(state).tapMultiplier));
  animateChangedText($('#lifetime'), format(state.lifetimePoints));
  animateChangedText($('#taps'), format(state.totalClicks));
  renderSaveRank();
  document.querySelectorAll('[data-buy]').forEach(button => { const i=Number(button.dataset.buy); button.disabled=state.points<generatorCost(i,state.generatorCounts[i]||0,state); });
  document.querySelectorAll('[data-gem-buy]').forEach(button=>{const item=GEM_SHOP_ITEMS.find(x=>x.id===button.dataset.gemBuy);const level=Number(state.gemUpgrades?.[item?.effect])||0;button.disabled=!item||level>=item.maxLevel||(state.gems||0)<gemShopCost(item,level);});
  const tap=$('#buy-tap'); if(tap) tap.disabled=state.points<state.upgradeCost;
  const prestigeButton=$('#prestige'); if(prestigeButton) prestigeButton.disabled=state.points<state.prestigeCost;
  document.querySelectorAll('[data-core]').forEach(button => {
    const item=CORE_UPGRADES.find(x=>x.id===button.dataset.core);
    const key=item.effect==='tap'?'permanentClickLevel':item.effect==='income'?'permanentIncomeLevel':'permanentDiscountLevel';
    button.disabled=(state[key]||0)>=item.maxLevel||state.cores<coreUpgradeCost(item,state[key]||0);
  });
  const daily=$('#daily-claim'); if(daily) daily.disabled=!!state.lastDailyClaim&&Date.now()-state.lastDailyClaim<86400000;
}
function bindActions() {
  document.addEventListener('click', event => {
    const mailClaim = event.target.closest('[data-mail-claim]');
    if (mailClaim) {
      const result = claimNotificationRewards(state, mailClaim.dataset.mailClaim);
      if (result.ok) {
        if (result.rewards.gems) state.gems = (Number(state.gems) || 0) + result.rewards.gems;
        if (result.rewards.saveRankExp) awardSaveRankExp(state, 'mailReward', { amount: result.rewards.saveRankExp, bypassDailyCap: true });
        render(); renderNotificationCenter(); renderAttentionIndicators(); persist();
        if (result.rewards.gems) animateGemsToWallet(result.rewards.gems);
        toast('Mail rewards claimed');
      }
      return;
    }
    if (event.target.closest('#mail-claim-all')) {
      const result = claimAllNotificationRewards(state);
      if (result.count) {
        if (result.rewards.gems) state.gems = (Number(state.gems) || 0) + result.rewards.gems;
        if (result.rewards.saveRankExp) awardSaveRankExp(state, 'mailReward', { amount: result.rewards.saveRankExp, bypassDailyCap: true });
        render(); renderNotificationCenter(); renderAttentionIndicators(); persist();
        if (result.rewards.gems) animateGemsToWallet(result.rewards.gems);
        toast('Claimed rewards from ' + result.count + ' letters');
      }
      return;
    }
    const mailFilter = event.target.closest('[data-mail-filter]');
    if (mailFilter) {
      activeMailFilter = mailFilter.dataset.mailFilter;
      document.querySelectorAll('[data-mail-filter]').forEach(button => button.classList.toggle('is-active', button === mailFilter));
      renderNotificationCenter();
      return;
    }
    if (event.target.closest('#mail-mark-all-read')) {
      getNotifications(state).filter(item => !item.readAt).forEach(item => markNotificationRead(state, item.id));
      renderNotificationCenter(); renderAttentionIndicators(); persist(); void syncAndroidNotificationDelivery();
      toast('All letters marked as read'); return;
    }
    const wishNext = event.target.closest('[data-wish-reveal-next]');
    const wishCard = event.target.closest('.wish-reveal-card');
    if (wishNext || wishCard) { activeWishReveal.index++; revealNextWish(); return; }
    if (event.target.closest('[data-wish-reveal-skip]')) { showWishSummary(); return; }
    if (event.target.closest('[data-wish-reveal-close]')) { closeWishReveal(); renderWishes(); return; }
    const notificationOpen = event.target.closest('[data-notification-open]');
    if (notificationOpen) {
      const item = getNotifications(state).find(entry => entry.id === notificationOpen.dataset.notificationOpen);
      if (item) { markNotificationRead(state, item.id); persist(); void syncAndroidNotificationDelivery(); const page = ['home','shop','team','more','events','minigames','achievements'].includes(item.action?.page) ? item.action.page : 'more'; setPage(page); renderAttentionIndicators(); }
      return;
    }
    const notificationRead = event.target.closest('[data-notification-read]');
    if (notificationRead) { markNotificationRead(state, notificationRead.dataset.notificationRead); persist(); void syncAndroidNotificationDelivery(); renderNotificationCenter(); renderAttentionIndicators(); return; }
    const notificationDismiss = event.target.closest('[data-notification-dismiss]');
    if (notificationDismiss) { dismissNotification(state, notificationDismiss.dataset.notificationDismiss); persist(); void syncAndroidNotificationDelivery(); renderNotificationCenter(); renderAttentionIndicators(); return; }
    const notificationSnooze = event.target.closest('[data-notification-snooze]');
    if (notificationSnooze) { snoozeNotification(state, notificationSnooze.dataset.notificationSnooze, 60 * 60 * 1000); persist(); void syncAndroidNotificationDelivery(); renderNotificationCenter(); renderAttentionIndicators(); return; }
    const eventsButton = event.target.closest('#open-events');
    if (eventsButton) { event.preventDefault(); setPage('events'); return; }
    const starterChoice=event.target.closest('[data-starter-character]');
    if(starterChoice){
      const result=claimStarterCharacter(state,starterChoice.dataset.starterCharacter);
      if(result.ok){setActiveCharacter(state,result.character.id);recalculateRate(state);render();persist();toast(t('All three starter characters added to your collection'));}else toast(t('Starter pack has already been claimed.'));
      return;
    }
    const wishButton=event.target.closest('[data-wish-count]');
    if(wishButton){
      const count=Number(wishButton.dataset.wishCount),cost=count===10?WISH_TEN_COST:WISH_COST;
      if(!window.confirm(t('Spend {cost} Gems on {count} Wish(es)?',{cost:format(cost),count})))return;
      const result=performWishes(state,count);
      if(result.ok){
        evaluateAchievements(state);
        render();persist();renderWishes();startWishReveal(result.results,count);
      }else toast(t('Not enough Gems for this Wish.'));
      return;
    }
    const activeCharacter=event.target.closest('[data-active-character]');
    if(activeCharacter){if(setActiveCharacter(state,activeCharacter.dataset.activeCharacter)){recalculateRate(state);render();persist();renderWishes();toast(t('Active character updated'));}return;}
    const characterUpgrade=event.target.closest('[data-upgrade-character]');
    if(characterUpgrade){const result=upgradeCharacter(state,characterUpgrade.dataset.upgradeCharacter);if(result.ok){recalculateRate(state);render();persist();renderWishes();toast(t('Character upgraded'));}else toast(t('Not enough fragments'));return;}
    const achievementClaim = event.target.closest('[data-claim-achievement]');
    if (achievementClaim) {
      const result = claimAchievementReward(state, achievementClaim.dataset.claimAchievement);
      if (result.ok) {
        render(); persist(); animateGemsToWallet(result.rewards.gems);
        toast('Achievement claimed · +'+result.rewards.gems+' Gems · +'+result.rewards.saveRankExp+' SR EXP'+(result.rankUps?.length?' · SR '+state.saveRank.rank:''));
      } else toast('This achievement reward is no longer available.');
      return;
    }
    const betaClaim=event.target.closest('[data-claim-beta]');
    if(betaClaim){
      const taskId=betaClaim.dataset.claimBeta;
      const result=claimBetaReward(state,taskId);
      if(result.ok){
        const mail=addNotification(state,{
          id:'beta-reward-'+taskId,
          dedupeKey:'beta-reward:'+taskId,
          type:'reward',
          title:t('Beta reward claimed: +')+format(result.reward)+' Gems',
          body:t('Track milestones and claim Gems + Save Rank EXP'),
          priority:'high',
          action:{page:'events'},
          rewards:{gems:result.reward,saveRankExp:3}
        },{force:true});
        render();persist();renderEventsPage();renderNotificationCenter();renderAttentionIndicators();
        toast(mail.ok?'Milestone complete · reward delivered to Mailbox':result.message);
      }else toast(result.message);
      return;
    }
    const layoutButton=event.target.closest('[data-team-layout]');
    if(layoutButton){teamLayoutMode=layoutButton.dataset.teamLayout==='list'?'list':'grid';renderTeam();return;}
    const teamExpandButton=event.target.closest('[data-team-expand-section]');
    if(teamExpandButton){const section=teamExpandButton.dataset.teamExpandSection;if(teamExpandedSections.has(section))teamExpandedSections.delete(section);else teamExpandedSections.add(section);renderTeam();return;}
    const restButton=event.target.closest('[data-rest-employee]');
    if(restButton){const result=restEmployee(state,restButton.dataset.restEmployee);if(result.ok){recalculateRate(state);render();persist();toast(result.message);}else toast(result.message);return;}
    const hireButton=event.target.closest('[data-hire-employee]');
    if(hireButton){const result=hireEmployee(state,hireButton.dataset.hireEmployee);if(result.ok){awardSaveRankExp(state,'teamAction',{amount:3});recalculateRate(state);render();persist();animatePurchase('[data-hire-employee="'+hireButton.dataset.hireEmployee+'"]');toast(result.message);}else toast(result.message);return;}
    const levelButton=event.target.closest('[data-level-employee]');
    if(levelButton){const result=upgradeEmployee(state,levelButton.dataset.levelEmployee);if(result.ok){awardSaveRankExp(state,'teamAction',{amount:2});recalculateRate(state);render();persist();animatePurchase('[data-level-employee="'+levelButton.dataset.levelEmployee+'"]');toast(result.message);}else toast(result.message);return;}
    if(event.target.closest('#team-expand')){const result=expandTeam(state);if(result.ok){awardSaveRankExp(state,'teamAction',{amount:3});render();persist();animatePurchase('#team-expand');toast(result.message);}else toast(result.message);return;}
    const gemBuy=event.target.closest('[data-gem-buy]');
    if(gemBuy){
      const gemId = gemBuy.dataset.gemBuy;
      if(buyGemShopItem(state,gemId)){render();persist();animatePurchase('[data-gem-buy="'+gemId+'"]');toast('Gem upgrade purchased');}
      else toast('Not enough Gems or upgrade already maxed');
      return;
    }
    const buy = event.target.closest('[data-buy]');
    if (buy) {
      const generatorIndex = Number(buy.dataset.buy);
      if (buyGenerator(state, generatorIndex)) { render(); persist(); animatePurchase('[data-buy="'+generatorIndex+'"]'); }
      else toast('Not enough Tech Points');
      return;
    }
    const core = event.target.closest('[data-core]');
    if (core) {
      const coreId = core.dataset.core;
      if (buyCoreUpgrade(state, coreId)) { render(); persist(); animatePurchase('[data-core="'+coreId+'"]'); toast('Permanent upgrade installed'); }
      else toast('Not enough Cores');
      return;
    }
    if (event.target.closest('#buy-tap')) {
      if (buyTapUpgrade(state)) { render(); persist(); animatePurchase('#tap-upgrade'); } else toast('Not enough Tech Points');
      return;
    }
    if (event.target.closest('#prestige')) {
      if (state.points < state.prestigeCost) { toast('You need '+format(state.prestigeCost)+' Tech Points'); return; }
      const exp = getPrestigeSaveRankExp(state);
      $('#prestige-confirm-requirement').textContent = format(state.points)+' / '+format(state.prestigeCost)+' Tech Points';
      $('#prestige-confirm-reward').textContent = '+'+format(exp)+' Save Rank EXP and +1 Core';
      $('#prestige-confirm-retain').textContent = t('Kept: Gems, Cores, permanent upgrades, team, Save Rank and all Save Rank EXP.');
      $('#prestige-confirm-reset').textContent = t('Reset: current Tech Points, tap upgrade level, generators and fractional passive production.');
      const modal=$('#prestige-confirm-modal');modal.classList.remove('hidden');modal.setAttribute('aria-hidden','false');
      return;
    }
    if (event.target.closest('#prestige-confirm-cancel')) {
      const modal=$('#prestige-confirm-modal');modal.classList.add('hidden');modal.setAttribute('aria-hidden','true');return;
    }
    if (event.target.closest('#prestige-confirm-accept')) {
      const modal=$('#prestige-confirm-modal');modal.classList.add('hidden');modal.setAttribute('aria-hidden','true');
      const previousRank=state.saveRank.rank;
      if (prestige(state)) { render(); persist(); animatePurchase('#prestige-card'); toast(state.saveRank.rank>previousRank?'Prestige complete · Save Rank increased to SR '+state.saveRank.rank:'Prestige complete · +1 Core · Save Rank EXP added'); }
      else toast('Prestige requirement is no longer met');
      return;
    }
    if (event.target.closest('#daily-claim')) { claimDailyReward(event.target.closest('#daily-claim')); return; }
  });
}
function renderChangelog() {
  const target = $('#changelog-content');
  if (!target || target.dataset.rendered === 'true') return;
  target.innerHTML = parseMarkdown(CHANGELOG);
  target.dataset.rendered = 'true';
}
function setPage(next, options = {}) {
  const { fromHistory = false, replaceHistory = false } = options;
  if (next === currentPage && !replaceHistory) return;
  if (!fromHistory && backNavigationReady) {
    const pageState = { ...(history.state || {}), techyClickerPage: next };
    if (replaceHistory) history.replaceState(pageState, '', location.href);
    else history.pushState(pageState, '', location.href);
  }
  currentPage = next;
  if (next === 'minigames') {
    minigamesController?.destroy();
    minigamesController = mountMinigames($('#minigames-root'), {
      reducedMotion: !!settings.reducedMotion,
      testMode: Boolean(minigameDevLaunch),
      testLaunch: minigameDevLaunch,
      records: state.minigameRecords || {},
      onResult: details => {
        if (details.testMode) return;
        state.minigameRecords = state.minigameRecords && typeof state.minigameRecords === 'object' ? state.minigameRecords : {};
        const record = state.minigameRecords[details.game] || { bestScore: 0, runs: 0, completedStages: [], medals: {} };
        record.runs = Math.max(0, Number(record.runs) || 0) + 1;
        record.bestScore = Math.max(Number(record.bestScore) || 0, Number(details.score) || 0);
        record.completedStages = Array.isArray(record.completedStages) ? record.completedStages : [];
        record.medals = record.medals && typeof record.medals === 'object' ? record.medals : {};
        if (details.successful && !record.completedStages.includes(details.stage)) record.completedStages.push(details.stage);
        const medalRank = { bronze: 1, silver: 2, gold: 3 };
        if (details.successful && details.medal && medalRank[details.medal] > (medalRank[record.medals[details.stage]]||0)) record.medals[details.stage] = details.medal;
        record.completedStages.sort((a,b)=>a-b);
        state.minigameRecords[details.game] = record;
        persist();
      },
      onReward: (amount, details) => {
        state.gems = Math.max(0, Math.floor(Number(state.gems) || 0)) + amount;
        const rankAward = awardSaveRankExp(state, 'minigame', { amount: 3 });
        render(); persist(); animateGemsToWallet(amount);
        toast('+' + amount + ' Gems · ' + details.game);
      }
    });
    minigameDevLaunch = null;
  } else if (minigamesController) {
    minigamesController.destroy(); minigamesController = null;
  }
  if (next === 'events') renderEventsPage();
  if (next === 'notifications') renderNotificationCenter();
  if (next === 'achievements') renderAchievements();
  if (next === 'save-rank') renderSaveRank();
  if (next === 'worlds') renderWorlds();
  if (next === 'wishes') renderWishes();
  if (next === 'changelog') renderChangelog();
  if (next === 'team') renderTeam();
  if (next === 'developer' && !$('#developer-menu')?.classList.contains('hidden')) {
    renderDeveloperLogs();
    renderSaveEditor();
  }
  const targetScreen = $('.'+next+'-screen');
  if (!targetScreen) { console.warn('Unknown game screen:', next); return; }
  document.querySelectorAll('.home-screen,.shop-screen,.team-screen,.stats-screen,.achievements-screen,.save-rank-screen,.worlds-screen,.wishes-screen,.more-screen,.settings-screen,.about-screen,.licenses-screen,.developer-screen,.slots-screen,.music-screen,.events-screen,.notifications-screen,.profile-screen,.minigames-screen,.changelog-screen').forEach(node=>node.classList.add('hidden'));
  targetScreen.classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach(node=>node.classList.toggle('active',node.dataset.page===(['settings','about','licenses','stats','achievements','save-rank','worlds','wishes','events','profile','slots','music','developer','minigames','changelog','notifications'].includes(next)?'more':next)));
  $('#screen').scrollTo({top:0,behavior:settings.reducedMotion?'instant':'smooth'});
  // Recalculate Pixi only after Home is visible. Hidden screens report a 0x0 stage.
  if (next === 'home') requestAnimationFrame(() => {
    drawStage();
    if (settings.reducedMotion) pixi?.ticker.stop();
    else pixi?.ticker.start();
  });
}
function setupAndroidBackNavigation() {
  if (!Capacitor.isNativePlatform() || backNavigationReady) return;
  backNavigationReady = true;
  history.replaceState({ ...(history.state || {}), techyClickerPage: currentPage }, '', location.href);

  window.addEventListener('popstate', event => {
    const target = event.state?.techyClickerPage || 'home';
    if (target !== currentPage) setPage(target, { fromHistory: true });
  });

  App.addListener('backButton', async () => {
    if (currentPage !== 'home') {
      if (history.state?.techyClickerPage === currentPage && history.length > 1) {
        history.back();
      } else {
        setPage('home', { fromHistory: true });
        history.replaceState({ ...(history.state || {}), techyClickerPage: 'home' }, '', location.href);
      }
      return;
    }

    const shouldExit = window.confirm('Do you want to exit?');
    if (shouldExit) {
      try { await App.exitApp(); }
      catch (error) { console.warn('Could not close the app from the back button.', error); }
    }
  }).catch(error => console.warn('Android back-button listener could not be registered.', error));
}

function installDeveloperLogging() {
  const push = (level, message) => {
    const entry = { time: new Date().toLocaleTimeString(), level, message: String(message).slice(0, 600) };
    devLogs.push(entry);
    if (devLogs.length > 150) devLogs.shift();
    if (!$('#developer-screen')?.classList.contains('hidden')) renderDeveloperLogs();
  };
  for (const level of ['warn', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => { push(level, args.map(value => value instanceof Error ? value.stack || value.message : typeof value === 'string' ? value : (() => { try { return JSON.stringify(value); } catch { return String(value); } })()).join(' ')); original(...args); };
  }
  window.addEventListener('error', event => push('error', event.message + (event.filename ? ' · ' + event.filename.split('/').pop() + ':' + event.lineno : '')));
  window.addEventListener('unhandledrejection', event => push('error', 'Unhandled promise: ' + (event.reason?.stack || event.reason?.message || String(event.reason))));
  push('info', 'Developer diagnostics started');
}

function dailyDateKey(ts=Date.now()) { const d=new Date(ts); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function dailyInfo() {
  const today=dailyDateKey(), last=state.lastDailyDay||(state.lastDailyClaim?dailyDateKey(state.lastDailyClaim):'');
  const date=k=>{const [y,mo,d]=k.split('-').map(Number);return Date.UTC(y,mo-1,d);};
  const gap=last?Math.round((date(today)-date(last))/86400000):Infinity;
  const streak=!last||gap>1?0:Number(state.dailyStreak)||0;
  const day=Math.min(7,streak+1);
  return {today,last,gap,day,reward:dailyGemReward(day),claimed:last===today};
}
function renderDailyPopup(force = false) {
  const info=dailyInfo(), modal=$('#daily-reward-modal');
  if(!modal)return;
  $('#daily-reward-amount').textContent='+'+format(info.reward);
  const currency=$('#daily-reward-currency'); if(currency)currency.textContent='GEMS';
  const title=$('#daily-reward-title'); if(title)title.textContent='Daily Gem Reward';
  $('#daily-reward-streak').textContent='Day '+info.day+' streak';
  const schedule=$('#daily-reward-schedule');
  if(schedule){
    schedule.replaceChildren();
    for(let day=1;day<=7;day++){
      const item=document.createElement('div');
      item.className='daily-reward-day'+(day===7?' daily-reward-day-gift':'')+(day===info.day?' is-current':'');
      const label=document.createElement('span'); label.textContent='DAY '+day;
      const amount=document.createElement('strong'); amount.textContent=(day===7?'✦ ':'+')+format(DAILY_GEM_REWARDS[day-1]);
      const currency=document.createElement('small'); currency.textContent='GEMS';
      item.append(label,amount,currency); schedule.append(item);
    }
  }
  modal.classList.toggle('hidden',info.claimed && !force);
  modal.setAttribute('aria-hidden',String(info.claimed && !force));
}
async function claimDailyReward() {
  const info=dailyInfo(); if(info.claimed)return;
  const nextStreak=info.gap>1?1:Math.min(7,(Number(state.dailyStreak)||0)+1);
  const reward=dailyGemReward(nextStreak);
  const mail=addNotification(state,{
    id:'daily-reward-'+info.today,
    dedupeKey:'daily-reward:'+info.today,
    type:'reward',
    title:t('Daily Gem Reward'),
    body:t('Claim your reward today and keep your streak alive.'),
    priority:'high',
    action:{page:'more'},
    rewards:{gems:reward,saveRankExp:2}
  },{force:true});
  if(!mail.ok){toast('Daily reward could not be delivered. Please try again.');return;}
  state.dailyStreak=nextStreak;
  state.lastDailyClaim=Date.now(); state.lastDailyDay=info.today;
  render(); renderNotificationCenter(); renderAttentionIndicators(); renderDailyPopup();
  await persist(); toast('Daily reward delivered to Mailbox · +'+format(reward)+' Gems');
}
function runDevCommand(raw) {
  const [command='', ...args] = raw.trim().split(/\s+/);
  const name = command.toLowerCase();
  const output = $('#dev-command-output');
  const report = message => { if(output) output.textContent = message; };
  if (!name) { report('Type a command. Try help.'); return; }
  if (name === 'help') {
    report('Commands: money <amount> · give gems <amount> · take gems <amount> · addsr <amount> · gems · daily · daily reset · testmail [reward|event|system|reminder] · testanimation · testminigames · testminigame <id> [stage] · help');
    return;
  }
  if (name === 'addsr') {
    const amount = Number(args[0]);
    if (args.length !== 1 || !Number.isFinite(amount) || amount <= 0 || amount > 1e9) {
      report('Usage: addsr <positive Save Rank EXP amount up to 1e9>');
      return;
    }
    const result = awardSaveRankExp(state, 'developer', { amount: Math.floor(amount), bypassDailyCap: true });
    if (!result.ok) { report('Save Rank EXP could not be added.'); return; }
    render(); persist();
    report('Added '+format(result.awarded)+' Save Rank EXP. SR '+state.saveRank.rank+' · '+format(state.saveRank.exp)+' / '+format(saveRankThreshold(state.saveRank.rank))+' EXP'+(result.rankUps.length?' · Rank up: '+result.rankUps.join(', '):'')+'.');
    if(result.rankUps.length) toast('Save Rank increased to SR '+state.saveRank.rank);
    return;
  }
  if (name === 'testmail') {
    const kind = (args[0] || 'reward').toLowerCase();
    if (args.length > 1 || !['reward','event','system','reminder'].includes(kind)) {
      report('Usage: testmail [reward|event|system|reminder]'); return;
    }
    const reward = kind === 'reward';
    const result = addNotification(state, {
      type: kind,
      title: reward ? 'Test delivery · Core supply crate' : 'Test delivery · ' + kind.toUpperCase(),
      body: reward ? 'A developer test letter with claimable attachments. Claiming it changes only this local save.' : 'This is a test letter sent by the developer mailbox command.',
      id: 'test-mail-' + Date.now().toString(36),
      priority: 'high',
      dedupeKey: null,
      rewards: reward ? { gems: 125, saveRankExp: 5 } : null,
      action: { page: 'wishes' }
    }, { preferences: { enabled: true, maxPerDay: 10 }, now: Date.now() });
    if (!result.ok) { report('Test letter could not be delivered: ' + result.reason); return; }
    renderNotificationCenter(); renderAttentionIndicators(); persist();
    report('Delivered test letter: ' + result.notification.title + (reward ? ' · +125 Gems · +5 Save Rank EXP' : '') + '. Open More → Mailbox.');
    return;
  }
  if (name === 'testanimation') {
    if (args.length) { report('Usage: testanimation'); return; }
    document.querySelector('.animation-lab-backdrop [data-lab-close]')?.click();
    document.body.append(createAnimationLab({ reducedMotion: Boolean(settings?.reducedMotion) }));
    report('Animation catalogue opened. Previews do not change save data or grant rewards.');
    return;
  }
  if (name === 'testminigames' || name === 'testminigame') {
    if (name === 'testminigame' && args.length) {
      const id = args[0].toLowerCase();
      const stage = args.length > 1 ? Number(args[1]) : 1;
      if (args.length > 2 || !ARCADE_GAME_IDS.includes(id) || !Number.isInteger(stage) || stage < 1 || stage > 20) {
        report('Usage: testminigame <game-id> [stage 1-20]. Use testminigames to browse all ten games.');
        return;
      }
      minigameDevLaunch = { id, stage };
      setPage('minigames');
      report('Launching isolated test run: ' + id + ' · stage ' + stage + '. No rewards or player records will be changed.');
      return;
    }
    if (args.length) { report('Usage: testminigames'); return; }
    document.body.append(createMinigameDevSuite({
      onLaunch: launch => {
        minigameDevLaunch = launch;
        setPage('minigames');
        const output = $('#dev-command-output');
        if (output) output.textContent = 'Test launch ready: ' + launch.id + ' · stage ' + launch.stage + '. Rewards and player records are disabled.';
      }
    }));
    report('Arcade developer suite opened. All ten games have isolated quick-launch controls.');
    return;
  }
  if (name === 'gems') {
    if(args.length){report('Usage: gems');return;}
    report('Gem balance: '+format(state.gems||0)+'.');
    return;
  }
  if ((name === 'give' && args[0]?.toLowerCase()==='gems') || name === 'gems+') {
    const amount = Number(args[name==='give'?1:0]);
    if ((name==='give'?args.length!==2:args.length!==1) || !Number.isFinite(amount) || amount<=0 || amount>1e12) { report('Usage: give gems <positive amount>'); return; }
    const value=Math.floor(amount), sourceRect=$('#dev-command-input')?.getBoundingClientRect?.()||null; state.gems=(Number(state.gems)||0)+value; render(); animateGemsToWallet(value,sourceRect); persist();
    report('Added '+format(value)+' Gems. Balance: '+format(state.gems)+'.'); toast('+'+format(value)+' Gems'); return;
  }
  if (name === 'take' && args[0]?.toLowerCase()==='gems') {
    const amount=Number(args[1]);
    if(args.length!==2||!Number.isFinite(amount)||amount<=0||amount>1e12){report('Usage: take gems <positive amount>');return;}
    const value=Math.floor(amount); if((Number(state.gems)||0)<value){report('Not enough Gems. Balance: '+format(state.gems||0)+'.');return;}
    state.gems-=value; render(); persist(); report('Removed '+format(value)+' Gems. Balance: '+format(state.gems)+'.'); toast('-'+format(value)+' Gems'); return;
  }
  if (name === 'money' || name === 'give' || name === 'points') {
    const amount = name==='give' ? Number(args[0]) : (args.length ? Number(args[0]) : 1000);
    if (args.length > 1 || !Number.isFinite(amount) || amount <= 0 || amount > 1e15) {
      report('Usage: money <positive amount up to 1e15>');
      return;
    }
    const value = Math.floor(amount);
    state.points += value;
    state.lifetimePoints += value;
    render(); persist();
    report('Added ' + format(value) + ' Tech Points. Balance: ' + format(state.points) + '.');
    toast('+' + format(value) + ' Tech Points');
    return;
  }
  if (name === 'daily') {
    if (args.length === 1 && args[0].toLowerCase() === 'reset') {
      state.lastDailyClaim = 0;
      state.lastDailyDay = '';
      state.dailyStreak = 0;
      persist();
      renderDailyPopup();
      report('Daily reward state reset. Day 1 popup is ready.');
      return;
    }
    if (args.length) { report('Usage: daily or daily reset'); return; }
    renderDailyPopup(true);
    report('Daily reward popup opened in preview mode. No reward was claimed.');
    return;
  }
  report('Unknown command. Type help for available commands.');
}
function renderSaveEditor() {
  const field=$('#dev-save-json'); if(field)field.value=JSON.stringify(state,null,2);
  const status=$('#dev-save-status'); if(status)status.textContent='Local save · '+Object.keys(state).length+' fields';
}
async function applySaveEditor() {
  const status=$('#dev-save-status');
  try {
    const parsed=JSON.parse($('#dev-save-json').value);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Save must be a JSON object.');
    const bad=new Set(['__proto__','prototype','constructor']);
    const scan=v=>{if(!v||typeof v!=='object')return;for(const k of Object.keys(v)){if(bad.has(k))throw new Error('Unsafe property: '+k);scan(v[k]);}};
    scan(parsed);
    const numeric=['points','gems','perClick','perSecond','passiveProgress','upgradeCost','upgradeLevel','prestige','prestigeCost','prestigeMultiplier','cores','permanentClickLevel','permanentIncomeLevel','permanentDiscountLevel','lifetimePoints','totalClicks','lastDailyClaim','dailyStreak'];
    for(const key of numeric)if(parsed[key]!==undefined&&(!Number.isFinite(Number(parsed[key]))||Number(parsed[key])<0))throw new Error(key+' must be a non-negative number.');
    if(parsed.generatorCounts!==undefined&&(!Array.isArray(parsed.generatorCounts)||parsed.generatorCounts.length>GENERATORS.length||parsed.generatorCounts.some(v=>!Number.isFinite(Number(v))||Number(v)<0)))throw new Error('Invalid generatorCounts array.');
    if(parsed.achievements!==undefined&&(!Array.isArray(parsed.achievements)||parsed.achievements.some(v=>typeof v!=='string')))throw new Error('Invalid achievements array.');
    if(parsed.gemUpgrades!==undefined&&(!parsed.gemUpgrades||typeof parsed.gemUpgrades!=='object'||Array.isArray(parsed.gemUpgrades)||Object.entries(parsed.gemUpgrades).some(([k,v])=>!['tap','income','discount'].includes(k)||!Number.isInteger(Number(v))||Number(v)<0||Number(v)>5)))throw new Error('gemUpgrades must contain valid tap, income and discount levels from 0 to 5.');
    const next={...state,...parsed,version:4};
    next.generatorCounts=Array.from({length:GENERATORS.length},(_,i)=>Math.floor(Number(next.generatorCounts?.[i])||0));
    for(const key of numeric)next[key]=Math.max(0,Number(next[key])||0);
    next.gems=Math.floor(next.gems||0);
    next.gemUpgrades={tap:0,income:0,discount:0,...(next.gemUpgrades||{})};
    for(const key of ['tap','income','discount'])next.gemUpgrades[key]=Math.max(0,Math.min(5,Math.floor(Number(next.gemUpgrades[key])||0)));
    next.achievements=Array.isArray(next.achievements)?next.achievements:[];
    recalculateRate(next); state=next; await persist(); render(); renderSaveEditor();
    if(status)status.textContent='JSON applied and saved locally.';
    toast('Save data updated');
  } catch(error) { if(status)status.textContent='Not applied · '+(error.message||String(error)); }
}

function renderDeveloperLogs() {
  const target = $('#dev-log-list');
  if (!target) return;
  const count = $('#dev-log-count');
  if (count) count.textContent = devLogs.length ? '· ' + devLogs.length : '· 0';
  target.innerHTML = devLogs.length ? devLogs.slice().reverse().map(entry =>
    '<div class="dev-log-entry ' + entry.level + '"><span>' + entry.time + ' · ' + entry.level.toUpperCase() + '</span><code></code></div>'
  ).join('') : '<p class="dev-empty">No runtime warnings or errors captured.</p>';
  const rows = target.querySelectorAll('.dev-log-entry code');
  devLogs.slice().reverse().forEach((entry, index) => { if (rows[index]) rows[index].textContent = entry.message; });
}
function setDeveloperValue(id, value) {
  const node = $('#'+id);
  if (node) node.textContent = String(value ?? 'Unavailable');
}

function showResourceDownloadProgressDialog(manifest) {
  const dialog = $('#resource-update-dialog');
  if (!dialog) return;
  $('#resource-update-title').textContent = 'Preparing Techy Clicker';
  $('#resource-update-detail').textContent = 'Your setup is confirmed. Required game resources are downloading.';
  $('#resource-update-download')?.classList.add('hidden');
  $('#resource-update-later')?.classList.add('hidden');
  $('#resource-update-close')?.classList.add('hidden');
  updateResourceProgress('connecting', -1, 'Connecting to resource server…');
  dialog.classList.remove('hidden');
  dialog.setAttribute('aria-hidden', 'false');
}
async function checkBundleUpdate(showFeedback = false, onProgress = () => {}, autoAccept = false) {
  const progress = message => { try { onProgress(message); } catch {} };
  if (!Capacitor.isNativePlatform()) { progress('Native updater is not available in this browser.'); return false; }
  progress('Checking connection…');
  if (!Capacitor.isPluginAvailable('BundleUpdater')) {
    progress('Updater unavailable in this installed APK.');
    console.warn('Custom BundleUpdater native plugin is unavailable.');
    if (showFeedback) toast('Built-in updater is unavailable in this APK');
    return false;
  }
  if (!navigator.onLine) {
    progress('No internet connection. Reconnect and try again.');
    if (showFeedback) toast('Connect to the internet to check updates');
    return false;
  }
  try {
    progress('Checking GitHub Pages for the latest build…');
    const controller = new AbortController();
    let manifestTimeout;
    let manifest;
    try {
      const request = (async () => {
        const response = await fetch('https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json', {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        if (!response.ok) throw new Error('Update manifest returned HTTP ' + response.status);
        return await response.json();
      })();
      const timeout = new Promise((_, reject) => {
        manifestTimeout = setTimeout(() => {
          controller.abort();
          reject(new Error('Manifest request or JSON parsing timed out after 32 seconds. The installed game remains available.'));
        }, 32000);
      });
      manifest = await Promise.race([request, timeout]);
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('Manifest request was interrupted or timed out. The installed game remains available.');
      throw error;
    } finally { clearTimeout(manifestTimeout); }
    if (manifest.enabled !== true) {
      progress('No update is currently published.');
      if (showFeedback) toast('No update is currently published');
      return false;
    }
    if (!manifest.version || !manifest.url || !/^[a-f0-9]{64}$/i.test(manifest.sha256 || '')) {
      throw new Error('Update manifest is missing version, URL or SHA-256 checksum.');
    }
    const bundleUrl = new URL(manifest.url);
    if (bundleUrl.protocol !== 'https:' || bundleUrl.hostname !== 'ne0gl1tch20.github.io' ||
        !bundleUrl.pathname.startsWith('/techy-clicker/updates/')) {
      throw new Error('Update archive is outside the trusted GitHub Pages location.');
    }
    progress('Comparing installed version with published version…');
    const status = await withStartupTimeout(BundleUpdater.getStatus(), 4000, 'Native updater status check timed out. The installed game remains available.');
    const activeVersion = status.version && status.version !== 'builtin' ? status.version : '0.0.0';
    if (compareVersions(manifest.version, activeVersion) <= 0) {
      progress('You already have the latest build · v' + activeVersion);
      if (showFeedback) toast('You already have the latest game build');
      return false;
    }
    const accepted = autoAccept ? true : await showResourceUpdateDialog(manifest, progress);
    if (autoAccept) {
      showResourceDownloadProgressDialog(manifest);
      progress('Initial setup confirmed · starting required resource download…');
    }
    if (!accepted) {
      progress('Update available · v' + manifest.version);
      return false;
    }
    const listener = await BundleUpdater.addListener('downloadProgress', detail => {
      const downloaded = Number(detail.downloadedBytes) || 0;
      const total = Number(detail.totalBytes) || 0;
      const speed = Number(detail.bytesPerSecond) || 0;
      const mb = value => (value / 1048576).toFixed(2) + ' MB';
      const percent = Number(detail.percent);
      const pct = percent >= 0 ? Math.round(percent) + '%' : 'Downloading';
      const line = detail.phase === 'connecting' ? 'Connecting to update server…'
        : detail.phase === 'downloading'
        ? pct + ' · ' + mb(downloaded) + (total > 0 ? ' / ' + mb(total) : ' downloaded') + ' · ' + (speed / 1048576).toFixed(2) + ' MB/s'
        : detail.phase === 'verifying' ? 'Download complete · Verifying files…'
        : 'Installing update…';
      updateResourceProgress(detail.phase, percent, line);
      progress(line);
    });
    let installTimeout;
    try {
      const installRequest = BundleUpdater.install({
        url: manifest.url,
        version: manifest.version,
        sha256: manifest.sha256
      });
      const timeoutRequest = new Promise((_, reject) => {
        installTimeout = setTimeout(() => reject(new Error(
          'The update server did not respond within 60 seconds. Check your connection and try again.'
        )), 60000);
      });
      await Promise.race([installRequest, timeoutRequest]);
    } finally {
      clearTimeout(installTimeout);
      await listener.remove();
    }
    updateResourceProgress('installed', 100, 'Installed · restarting the game…');
    progress('Update installed · restarting the game…');
    await new Promise(resolve => setTimeout(resolve, 450));
    location.reload();
    return true;
  } catch (error) {
    const wasCancelled = error?.name === 'AbortError';
    const message = wasCancelled
      ? 'The update manifest request timed out or was cancelled. Your installed game is unchanged.'
      : (error.message || String(error));
    updateResourceProgress('failed', 0, wasCancelled ? 'Update check timed out · your installed game is safe.' : 'Download did not finish · ' + message);
    $('#resource-update-later')?.classList.add('hidden');
    $('#resource-update-close')?.classList.remove('hidden');
    progress('Update check failed · ' + message);
    if (wasCancelled) console.warn('Android bundle update check timed out or was cancelled; the installed game remains available.');
    else console.warn('Android bundle update failed.', error);
    if (showFeedback) toast('Update failed. Your current game is safe.');
    return false;
  }
}
function compareVersions(left, right) {
  const a = String(left || '0.0.0').split(/[.+-]/).slice(0, 3).map(Number);
  const b = String(right || '0.0.0').split(/[.+-]/).slice(0, 3).map(Number);
  for (let i = 0; i < 3; i++) {
    const delta = (a[i] || 0) - (b[i] || 0);
    if (delta) return Math.sign(delta);
  }
  return 0;
}
function setupResourceDebugLogs() {
  const panel = $('#resource-update-debug');
  if (!panel || !isLauncherDebugEnabled()) return;
  panel.classList.remove('hidden');
  const output = $('#resource-update-debug-logs');
  window.addEventListener('launcher-log', event => {
    if (!output) return;
    const line = document.createElement('div');
    const entry = event.detail || {};
    line.textContent = '[' + (entry.time || new Date().toLocaleTimeString()) + '] ' + (entry.level || 'INFO') + ' ' + (entry.message || '');
    output.append(line); output.scrollTop = output.scrollHeight;
    while (output.children.length > 80) output.firstElementChild.remove();
  });
}
function setStartupStatus(message) {
  const node = $('#startup-status');
  if (node) node.textContent = message;
}
function hideStartupCover() { $('#startup-cover')?.classList.add('is-hidden'); }
function withStartupTimeout(promise, milliseconds, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), milliseconds); })
  ]).finally(() => clearTimeout(timer));
}
function updateResourceProgress(phase, percent, detail) {
  const dialog = $('#resource-update-dialog');
  if (!dialog) return;
  const label = $('#resource-update-progress-label');
  const status = $('#resource-update-detail-line');
  const fill = $('#resource-update-fill');
  const bar = $('#resource-update-progress');
  const live = $('#resource-update-live');
  const spinner = $('#resource-update-spinner');
  const labels = {
    waiting: 'UPDATE AVAILABLE',
    connecting: 'CONNECTING',
    downloading: 'DOWNLOADING',
    verifying: 'VERIFYING FILES',
    installing: 'INSTALLING',
    installed: 'COMPLETE',
    failed: 'UPDATE FAILED'
  };
  if (label) label.textContent = labels[phase] || 'CHECKING UPDATE';
  const busy = ['connecting', 'downloading', 'verifying', 'installing'].includes(phase);
  live?.classList.toggle('hidden', !busy);
  spinner?.classList.toggle('hidden', !busy);
  if (status) status.textContent = detail;
  const known = Number.isFinite(percent) && percent >= 0;
  if (fill) {
    fill.style.width = (known ? Math.max(0, Math.min(100, percent)) : 0) + '%';
    fill.classList.toggle('is-indeterminate', busy && !known);
  }
  if (bar) {
    if (known) bar.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, percent))));
    else bar.removeAttribute('aria-valuenow');
    bar.setAttribute('aria-busy', String(busy));
  }
  $('#resource-update-progress-wrap')?.classList.toggle('hidden', phase === 'waiting');
}
function showResourceUpdateDialog(manifest, progress) {
  return new Promise(resolve => {
    const dialog = $('#resource-update-dialog');
    const title = $('#resource-update-title');
    const detail = $('#resource-update-detail');
    const download = $('#resource-update-download');
    const later = $('#resource-update-later');
    if (!dialog || !download || !later) { resolve(false); return; }
    setLocalizedText(title, 'Version {version} is ready', { version: manifest.version });
    const size = Number(manifest.size || manifest.archiveSize);
    detail.textContent = 'A new game update is available.' + (size > 0 ? ' Download size: ' + (size / 1048576).toFixed(2) + ' MB.' : '');
    updateResourceProgress('waiting', 0, 'Ready to download');
    $('#resource-update-close')?.classList.add('hidden');
    download.disabled = false; later.disabled = false;
    download.textContent = 'DOWNLOAD UPDATE';
    download.classList.remove('hidden');
    later.classList.remove('hidden');
    dialog.classList.remove('hidden');
    dialog.setAttribute('aria-hidden', 'false');
    const finish = accepted => {
      download.removeEventListener('click', accept);
      later.removeEventListener('click', decline);
      if (!accepted) { dialog.classList.add('hidden'); dialog.setAttribute('aria-hidden', 'true'); }
      resolve(accepted);
    };
    const accept = () => {
      download.disabled = true; later.disabled = true;
      download.classList.add('hidden'); later.classList.add('hidden');
      updateResourceProgress('connecting', -1, 'Connecting to update server…');
      progress('Connecting to download server for v' + manifest.version + '…');
      finish(true);
    };
    const decline = () => finish(false);
    download.addEventListener('click', accept, { once: true });
    later.addEventListener('click', decline, { once: true });
  });
}
function closeResourceUpdateDialog() {
  const dialog = $('#resource-update-dialog');
  if (!dialog) return;
  dialog.classList.add('hidden'); dialog.setAttribute('aria-hidden', 'true');
  const download = $('#resource-update-download'), later = $('#resource-update-later');
  if (download) { download.disabled = false; download.classList.remove('hidden'); }
  if (later) { later.disabled = false; later.classList.remove('hidden'); }
  $('#resource-update-close')?.classList.add('hidden');
  $('#resource-update-progress-wrap')?.classList.add('hidden');
}
async function setupNativeUpdates(initialDownloadConfirmed = false) {
  if (!Capacitor.isNativePlatform()) { hideStartupCover(); return; }
  if (!Capacitor.isPluginAvailable('BundleUpdater')) {
    hideStartupCover();
    console.warn('Custom BundleUpdater plugin is not registered in this Android build.');
    return;
  }
  try { await withStartupTimeout(BundleUpdater.markReady(), 5000, 'Native updater readiness check timed out.'); }
  catch (error) { console.warn('Could not confirm the active web bundle; continuing startup.', error); }

  // The bootstrap already downloaded, verified and installed the first bundle.
  // Do not run a second auto-accept update check during profile creation.
  if (initialDownloadConfirmed) {
    try {
      const status = await withStartupTimeout(BundleUpdater.getStatus(), 5000, 'Installed resource status check timed out.');
      const version = status.version && status.version !== 'builtin' ? status.version : 'installed';
      setStartupStatus('Game resources installed · v' + version);
      emitLauncherLog('RESOURCE', 'Downloaded game bundle verified and installed · v' + version);
    } catch (error) {
      setStartupStatus('Game resources installed · finishing setup');
      emitLauncherLog('WARN', 'Could not read installed resource version: ' + (error.message || String(error)));
    }
    hideStartupCover();
  } else {
    // Coalesce focus, visibility and Android resume events into one request.
    let activeCheck = null;
    let lastCheckAt = 0;
    const check = ({ force = false } = {}) => {
      if (!navigator.onLine) return Promise.resolve(false);
      if (activeCheck) return activeCheck;
      if (!force && Date.now() - lastCheckAt < 15000) return Promise.resolve(false);
      lastCheckAt = Date.now();
      activeCheck = checkBundleUpdate(false).finally(() => { activeCheck = null; });
      return activeCheck;
    };

    try {
      const startupCheck = checkBundleUpdate(false, message => { setStartupStatus(message); emitLauncherLog('UPDATE', message); });
      await withStartupTimeout(startupCheck, 12000, 'Update check timed out. Opening your installed game.');
    } catch (error) {
      console.warn('Startup update check did not complete; continuing with the installed game.', error);
      emitLauncherLog('WARN', 'Startup update check timed out or failed; continuing with installed resources.');
    } finally {
      hideStartupCover();
    }

    window.addEventListener('focus', () => check());
    window.addEventListener('online', () => check());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    try {
      await App.addListener('appStateChange', ({ isActive }) => { if (isActive) check(); });
    } catch (error) {
      console.warn('Native app-resume update listener unavailable; using WebView focus events.', error);
    }
    setInterval(() => check(), 10 * 60 * 1000);
    return;
  }

  // Future updates remain available after first-time setup has completed.
  let activeCheck = null;
  let lastCheckAt = 0;
  const check = ({ force = false } = {}) => {
    if (!navigator.onLine) return Promise.resolve(false);
    if (activeCheck) return activeCheck;
    if (!force && Date.now() - lastCheckAt < 15000) return Promise.resolve(false);
    lastCheckAt = Date.now();
    activeCheck = checkBundleUpdate(false).finally(() => { activeCheck = null; });
    return activeCheck;
  };
  window.addEventListener('focus', () => check());
  window.addEventListener('online', () => check());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  try {
    await App.addListener('appStateChange', ({ isActive }) => { if (isActive) check(); });
  } catch (error) {
    console.warn('Native app-resume update listener unavailable; using WebView focus events.', error);
  }
  setInterval(() => check(), 10 * 60 * 1000);
}

async function refreshAboutVersions(){
  const app=$('#about-app-version'),resource=$('#about-resource-version'),channel=$('#about-channel'),buildNumber=$('#about-build-number'),commit=$('#about-commit');
  if(buildNumber)buildNumber.textContent=BUILD_INFO.number==='local'?'Local build':'#'+BUILD_INFO.number;
  if(commit){const sha=String(BUILD_INFO.commit||'local');commit.textContent=sha==='local'?'Local source':sha.slice(0,7);commit.href=/^[a-f0-9]{40}$/i.test(sha)?'https://github.com/ne0gl1tch20/techy-clicker/commit/'+sha:'https://github.com/ne0gl1tch20/techy-clicker/commits/main';}
  if(app)app.textContent='v'+BUILD_INFO.app;
  if(channel)channel.textContent=Capacitor.isNativePlatform()?'ANDROID':'WEB';
  if(Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable('BundleUpdater')){
    try{const info=await BundleUpdater.getAppInfo();if(app)app.textContent='v'+info.versionName;if(channel)channel.textContent=info.channel==='debug'?'PREVIEW':'STABLE';}
    catch{if(app)app.textContent='v'+BUILD_INFO.app+' · reported by build';}
  }
  if(resource){
    if(Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable('BundleUpdater')){
      try{const status=await BundleUpdater.getStatus();resource.textContent=status.version&&status.version!=='builtin'?'v'+status.version:'Bundled with app';}
      catch{resource.textContent='Unavailable';}
    }else resource.textContent=BUILD_INFO.resourceVersion&&BUILD_INFO.resourceVersion!=='local'?'v'+BUILD_INFO.resourceVersion:'Managed by browser cache';
  }
}
async function checkApkUpdate(){
  const output=$('#apk-update-status'),button=$('#check-apk-update'),download=$('#apk-download');
  if(!output||button.disabled)return;
  download?.classList.add('hidden');button.disabled=true;button.classList.add('is-checking');button.textContent='CHECKING…';output.textContent='Checking the app release channel…';
  try{
    if(!Capacitor.isNativePlatform()||!Capacitor.isPluginAvailable('BundleUpdater'))throw new Error('App updates are available only in the installed Android app.');
    const info=await BundleUpdater.getAppInfo();
    const channel=info.channel==='debug'?'debug':'stable';
    const response=await fetch('https://api.github.com/repos/ne0gl1tch20/techy-clicker/releases/tags/'+channel+'-latest',{cache:'no-store',headers:{Accept:'application/vnd.github+json'}});
    if(response.status===404){setLocalizedText(output, 'No app release is published for the {channel} channel yet.', { channel });return;}
    if(!response.ok)throw new Error('Release check returned HTTP '+response.status);
    const release=await response.json();
    const asset=(release.assets||[]).find(item=>/^techy-clicker-android-v\d+\.\d+\.\d+\.apk$/.test(item.name));
    if(!asset){output.textContent='No compatible Android app package is attached to the '+channel+' release yet.';return;}
    const match=asset.name.match(/v(\d+\.\d+\.\d+)\.apk$/),latest=match?.[1]||'';
    const installedVersion=info.versionName||BUILD_INFO.app;
    if(compareVersions(latest,installedVersion)<=0){output.textContent='You have the latest app version · v'+installedVersion;return;}
    setLocalizedText(output, 'App update available · v{latest} (installed v{installed}).', { latest, installed: installedVersion });
    download.href=asset.browser_download_url;download.textContent='DOWNLOAD v'+latest;download.classList.remove('hidden');
  }catch(error){output.textContent='Could not check app updates · '+(error.message||String(error));console.warn('App update check failed.',error);}
  finally{button.disabled=false;button.classList.remove('is-checking');button.textContent='CHECK FOR APP UPDATES';}
}

async function refreshWebCacheStatus() {
  const node = $('#dev-cache-status');
  if (!node) return;
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable('BundleUpdater')) {
      setLocalizedText(node, 'Android · custom updater not registered');
      return;
    }
    try {
      const status = await BundleUpdater.getStatus();
      setLocalizedText(node, 'Android · {status}', { status: (status.version || 'bundled') + (status.rollbackAvailable ? ' · rollback available' : '') });
    } catch { setLocalizedText(node, 'Android · bundle status unavailable'); }
    return;
  }
  if (!('serviceWorker' in navigator)) { node.textContent = 'Service worker unsupported'; return; }
  try {
    const names = await caches.keys();
    const active = names.filter(name => name.startsWith('techy-clicker-')).sort().at(-1);
    node.textContent = active || 'Not cached yet';
  } catch { node.textContent = 'Cache unavailable'; }
}
async function setupWebPlaySync() {
  // Native Android builds keep developer tools available across OTA bundles,
  // even when the shared web bundle was stamped with the production 'web' channel.
  let nativeDebug=false;
  if(Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable('BundleUpdater')){try{nativeDebug=(await BundleUpdater.getAppInfo()).channel==='debug';}catch{}}
  const debug=nativeDebug||(!Capacitor.isNativePlatform()&&(BUILD_INFO.channel==='debug'||import.meta.env.DEV));
  $('#developer-menu')?.classList.toggle('hidden', !debug);
  $('#ota-test-card')?.classList.toggle('hidden', !debug);
  $('#open-developer')?.classList.toggle('hidden', !debug);
  if (debug) {
    const eventConfig=getEventConfig();
    const eventToggle=$('#events-enabled'), seasonSelect=$('#seasonal-event-select'), effectsToggle=$('#seasonal-effects-enabled');
    if(eventToggle)eventToggle.checked=eventConfig.enabled;
    if(seasonSelect)seasonSelect.value=eventConfig.seasonalEvent;
    if(effectsToggle)effectsToggle.checked=eventConfig.effectsEnabled;
    setDeveloperValue('dev-app-version', BUILD_INFO.app);
    setDeveloperValue('dev-build-channel', BUILD_INFO.channel);
    let stampedBuildMeta = null;
    try {
      const metadataUrl = new URL(`${import.meta.env.BASE_URL}build-meta.json`, document.baseURI);
      const metadataResponse = await fetch(metadataUrl, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (metadataResponse.ok) stampedBuildMeta = await metadataResponse.json();
    } catch (error) {
      console.warn('Stamped build metadata could not be loaded in the developer menu.', error);
    }
    setDeveloperValue('dev-build-id', BUILD_INFO.id);
    setDeveloperValue('dev-build-number', stampedBuildMeta?.buildNumber ?? 'Unavailable');
    const displayedCommit = stampedBuildMeta?.commit || BUILD_INFO.commit;
    setDeveloperValue('dev-commit', displayedCommit === 'local' ? 'local' : String(displayedCommit).slice(0, 12));
    setDeveloperValue('dev-build-date', BUILD_INFO.date);
    setDeveloperValue('dev-pixi-version', BUILD_INFO.pixi);
    setDeveloperValue('dev-capacitor-version', BUILD_INFO.capacitor);
    setDeveloperValue('dev-db-version', BUILD_INFO.database);
    await refreshWebCacheStatus();
    renderDeveloperLogs();
    $('#ota-test-manifest')?.addEventListener('click', async () => {
      const output = $('#ota-test-status');
      output.textContent = 'Requesting manifest…';
      try {
        const response = await fetch('https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json', {
          cache: 'no-store',
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const manifest = await response.json();
        output.textContent = 'HTTP 200 · v' + (manifest.version || 'unknown') + ' · ' + (manifest.enabled === true ? 'enabled' : 'disabled');
        toast('Manifest connection successful');
      } catch (error) {
        output.textContent = 'FAILED · ' + (error.message || String(error));
        console.warn('OTA manifest test failed.', error);
      }
    });
    $('#ota-test-install')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      const output = $('#ota-test-status');
      if (button.disabled) return;
      const originalLabel = button.textContent;
      button.disabled = true;
      button.classList.add('is-checking');
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'CHECKING…';
      try {
        await checkBundleUpdate(true, message => { output.textContent = message; });
        await refreshWebCacheStatus();
      } finally {
        button.disabled = false;
        button.classList.remove('is-checking');
        button.removeAttribute('aria-busy');
        button.textContent = originalLabel;
      }
    });
  }
  if (Capacitor.isNativePlatform() || import.meta.env.DEV || !('serviceWorker' in navigator)) {
    await refreshWebCacheStatus();
    return;
  }
  try {
    let hadController = Boolean(navigator.serviceWorker.controller);
    webRegistration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
    await webRegistration.update();
    await refreshWebCacheStatus();
    navigator.serviceWorker.addEventListener('controllerchange', async () => {
      if (hadController) { await persist(); location.reload(); }
      else hadController = true;
    });
    const checkForPublishedBuild = () => { if (navigator.onLine) webRegistration?.update().catch(error => console.warn('Update check failed.', error)); };
    window.addEventListener('focus', checkForPublishedBuild);
    window.addEventListener('online', checkForPublishedBuild);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForPublishedBuild(); });
    setInterval(checkForPublishedBuild, 5 * 60 * 1000);
    webRegistration.addEventListener('updatefound', () => {
      const worker = webRegistration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) toast('Game update ready. Refreshing…');
      });
    });
  } catch (error) {
    console.warn('Web Play update service unavailable.', error);
    await refreshWebCacheStatus();
  }
}

function applySeasonalExperience() {
  const config=getEventConfig(), view=getEventView(state), theme=config.enabled&&config.effectsEnabled?view.seasonal?.theme||'none':'none';
  document.body.dataset.season=theme;
  const stage=$('.stage-wrap'), layer=$('#seasonal-effects');
  stage?.setAttribute('data-season',theme);
  if(!layer)return;
  layer.replaceChildren();
  layer.classList.toggle('hidden',theme==='none');
  if(theme==='none')return;
  const symbols={winter:['❄','❅','✧'],halloween:['🦇','👻','☾'],summer:['○','◌','✦'],newyear:['✦','✧','✴'],spring:['🌸','✿','❀'],autumn:['🍂','🍁','✧']}[theme]||['✧'];
  const fragment=document.createDocumentFragment();
  const particleCount=theme==='newyear'?8:theme==='halloween'?6:5;
  for(let i=0;i<particleCount;i++){
    const p=document.createElement('span');
    p.className='seasonal-particle season-'+theme;
    p.textContent=symbols[i%symbols.length];
    p.style.left=(i*83%100)+'%';
    p.style.animationDelay=(-((i*3.7)%18))+'s';
    p.style.animationDuration=(theme==='summer'?10+i%4*2:theme==='newyear'?5+i%4:16+i%5*3)+'s';
    p.style.fontSize=(theme==='newyear'?13+i%4*4:12+i%3*3)+'px';
    fragment.append(p);
  }
  if(theme==='newyear'){
    for(let i=0;i<4;i++){const burst=document.createElement('span');burst.className='seasonal-firework';burst.style.left=(13+i*24)+'%';burst.style.top=(18+(i%2)*24)+'%';burst.style.animationDelay=(-i*1.15)+'s';fragment.append(burst);}
  }
  layer.append(fragment);
}
function renderEventsPage() {
  const view=getEventView(state), disabled=$('#events-disabled-card'), seasonal=$('#seasonal-event-card'), beta=$('#beta-event-card');
  disabled?.classList.toggle('hidden',view.enabled);seasonal?.classList.toggle('hidden',!view.enabled||!view.seasonal);beta?.classList.toggle('hidden',!view.enabled);
  if(!view.enabled){ renderAttentionIndicators(); return; }
  if(view.seasonal){$('#seasonal-event-icon').textContent=view.seasonal.icon;$('#seasonal-event-name').textContent=view.seasonal.name;$('#seasonal-event-dates').textContent=view.seasonal.dates;$('#seasonal-event-description').textContent=view.seasonal.subtitle;}
  const claimed=view.tasks.filter(task=>task.claimed).reduce((sum,task)=>sum+task.reward,0);
  setLocalizedText($('#beta-event-summary'), '{claimed} / {total} rewards claimed · {remaining} Gems remaining', { claimed: view.claimedCount, total: view.tasks.length, remaining: view.betaRewardTotal-claimed });
  const list=$('#beta-task-list');if(!list)return;
  list.innerHTML=view.tasks.map(task=>'<article class="beta-task"><div class="beta-task-top"><div><strong>'+task.title+'</strong><p>'+task.description+'</p></div><span class="beta-task-reward">+'+task.reward+' ◆</span></div><div class="beta-task-progress"><span style="width:'+task.percent+'%"></span></div><div class="beta-task-bottom"><small>'+(task.metric==='playSeconds'?Math.floor(task.progress/60)+' / 5 min':Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString())+'</small><button class="buy-button" data-claim-beta="'+task.id+'" '+(!task.complete||task.claimed?'disabled':'')+'>'+(task.claimed?'CLAIMED':task.complete?'CLAIM REWARD':'IN PROGRESS')+'</button></div></article>').join('');
  for (const item of getVisibleEventContent()) markEventContentRead(state, item.id, item.contentVersion);
  persist();
  renderAttentionIndicators();
}

function renderProfileEditor() {
  const profile = getLauncherProfile(); if (!profile) return;
  const name = $('#profile-display-name'), bio = $('#profile-bio'), avatar = $('#profile-preview-avatar'), previewName = $('#profile-preview-name'), id = $('#profile-account-id'), preview = $('#profile-preview'), photo = $('#profile-photo-preview');
  if (!name || !avatar || !previewName || !id || !preview) return;
  name.value = profile.displayName || '';
  if (bio) bio.value = profile.bio || '';
  avatar.textContent = profile.avatar || '◈';
  previewName.textContent = profile.displayName || 'Player';
  id.textContent = profile.accountId || '';
  preview.dataset.banner = profile.banner || 'aurora';
  if (photo) {
    photo.dataset.profilePicture = profile.profilePicture || '';
    photo.dataset.removed = 'false';
    photo.src = profile.profilePicture || '';
    photo.classList.toggle('hidden', !profile.profilePicture);
    avatar.classList.toggle('hidden', !!profile.profilePicture);
  }
  document.querySelectorAll('[data-profile-avatar]').forEach(button => button.classList.toggle('selected', button.dataset.profileAvatar === (profile.avatar || '◈')));
  document.querySelectorAll('[data-profile-banner]').forEach(button => button.classList.toggle('selected', button.dataset.profileBanner === (profile.banner || 'aurora')));
}
function setupProfileEditor() {
  $('#profile-display-name')?.addEventListener('input', event => { $('#profile-preview-name').textContent = event.target.value.trim() || 'Player'; });
  document.querySelectorAll('[data-profile-avatar]').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('[data-profile-avatar]').forEach(item => item.classList.toggle('selected', item === button)); const photo = $('#profile-photo-preview'); if (!photo?.dataset.profilePicture) $('#profile-preview-avatar').textContent = button.dataset.profileAvatar; }));
  document.querySelectorAll('[data-profile-banner]').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('[data-profile-banner]').forEach(item => item.classList.toggle('selected', item === button)); $('#profile-preview').dataset.banner = button.dataset.profileBanner; }));
  $('#profile-picture-input')?.addEventListener('change', event => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Choose an image file.'); event.target.value = ''; return; }
    if (file.size > 512 * 1024) { alert('Choose an image smaller than 512 KB.'); event.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const photo = $('#profile-photo-preview');
      photo.dataset.profilePicture = String(reader.result || '');
      photo.dataset.removed = 'false';
      photo.src = photo.dataset.profilePicture;
      photo.classList.remove('hidden');
      $('#profile-preview-avatar').classList.add('hidden');
    };
    reader.onerror = () => alert('Could not read that image. Try another file.');
    reader.readAsDataURL(file);
  });
  $('#profile-picture-remove')?.addEventListener('click', () => {
    const photo = $('#profile-photo-preview');
    photo.dataset.profilePicture = '';
    photo.dataset.removed = 'true';
    photo.removeAttribute('src');
    photo.classList.add('hidden');
    $('#profile-preview-avatar').classList.remove('hidden');
  });
  $('#profile-edit-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const profile = getLauncherProfile(), photo = $('#profile-photo-preview');
    try {
      await updateLauncherProfile({
        displayName: $('#profile-display-name').value,
        bio: $('#profile-bio')?.value || '',
        profilePicture: photo?.dataset.removed === 'true' ? '' : (photo?.dataset.profilePicture || profile?.profilePicture || ''),
        avatar: document.querySelector('[data-profile-avatar].selected')?.dataset.profileAvatar || profile?.avatar,
        banner: document.querySelector('[data-profile-banner].selected')?.dataset.profileBanner || profile?.banner
      });
      toast('Profile updated');
      renderProfileEditor();
    } catch (error) { alert(error.message); }
  });
  renderProfileEditor();
}
async function deleteDownloadedResources() {
  const button = $('#delete-game-resources');
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
    toast('Resource cleanup is available in the Android app.');
    return;
  }
  const confirmed = window.confirm(
    'Delete downloaded game resources?\n\nOnly installed game files will be removed. Your save slots, player profile and settings will stay safe. Techy Clicker will close, and the game will download its resources again the next time you open it.'
  );
  if (!confirmed) return;
  if (button) { button.disabled = true; button.textContent = 'DELETING…'; }
  try {
    await BundleUpdater.clearResources();
  } catch (error) {
    console.error('Could not delete downloaded game resources.', error);
    toast('Could not delete game resources. Your save data was not changed.');
    if (button) { button.disabled = false; button.textContent = 'DELETE RESOURCES'; }
  }
}

function setupSettings() {
  setupProfileEditor();
  const languageSelect = $('#language-select');
  if (languageSelect) {
    languageSelect.innerHTML = '<option value="auto">' + t('Default') + '</option>' +
      getLanguages().map(({ code, nativeName }) => '<option value="' + code + '">' + nativeName + '</option>').join('');
    languageSelect.value = settings.language || 'auto';
    languageSelect.addEventListener('change', async () => {
      settings.language = languageSelect.value;
      setLanguage(settings.language);
      await saveSettings(settings);
    });
  }
  $('#delete-game-resources')?.addEventListener('click', deleteDownloadedResources);
  document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
  for(const [key,id] of [['reducedMotion','reduced-motion'],['particles','particles'],['haptics','haptics'],['compact','compact'],['amoled','amoled']]){
    const input=$('#'+id);input.checked=!!settings[key];
    if(key==='reducedMotion')document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
    input.addEventListener('change',async()=>{
      settings[key]=input.checked;
      await saveSettings(settings);
      if(key==='amoled') document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
      if(key==='reducedMotion'){
        document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
        tapPulse=0;
        coreVisual?.scale.set(1);
        $('#tap-feedback-layer')?.replaceChildren();
        if(settings.reducedMotion) pixi?.ticker.stop();
        else pixi?.ticker.start();
      }
      renderLive();
      // Never rebuild Pixi while its parent screen is display:none.
      if((key==='reducedMotion'||key==='particles')&&!$('.home-screen')?.classList.contains('hidden')) drawStage();
    });
  }

}
async function setupStage() {
  pixi=new Application();
  await pixi.init({backgroundAlpha:0,antialias:true,resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,resizeTo:$('#pixi-stage')});
  $('#pixi-stage').appendChild(pixi.canvas);pixi.canvas.setAttribute('aria-hidden','true');drawStage();
  pixi.ticker.add(ticker=>{
    if(!settings.reducedMotion&&ringRoot)ringRoot.rotation+=ticker.deltaTime*0.0008;
    if(!settings.reducedMotion&&coreVisual&&tapPulse>0){
      tapPulse=Math.max(0,tapPulse-ticker.deltaMS/180);
      const scale=1-Math.sin((1-tapPulse)*Math.PI)*.075;
      coreVisual.scale.set(scale);
      if(tapPulse===0)coreVisual.scale.set(1);
    }
  });
  if(settings.reducedMotion)pixi.ticker.stop();
}
let ringRoot;
function drawStage() {
  if(!pixi)return;
  pixi.stage.removeChildren();
  const w=$('#pixi-stage').clientWidth,h=$('#pixi-stage').clientHeight;
  // A hidden Home screen reports 0x0. Keep the previous valid scene until visible.
  if(w<2||h<2)return;
  const cx=w/2,cy=h/2,radius=Math.min(w,h);
  // Rebuilding the stage must also cancel any in-flight tap pulse. Otherwise a
  // settings redraw can apply an old animation fraction to the replacement core.
  tapPulse=0;
  ringRoot=new Container();ringRoot.position.set(cx,cy);pixi.stage.addChild(ringRoot);
  const ring=new Graphics().circle(0,0,radius*.37).stroke({color:0x3a9d91,width:1.5,alpha:.45});
  const inner=new Graphics().circle(0,0,radius*.29).stroke({color:0x4ed2bf,width:1,alpha:.22});
  ringRoot.addChild(ring,inner);
  if(settings.particles&&!settings.reducedMotion)for(let i=0;i<18;i++){
    const a=i/18*Math.PI*2,r=radius*(.39+(i%3)*.035);
    ringRoot.addChild(new Graphics().circle(Math.cos(a)*r,Math.sin(a)*r,i%4===0?2.5:1.4).fill({color:0x75dfcf,alpha:.48}));
  }
  coreVisual=new Container();coreVisual.position.set(cx,cy);coreVisual.scale.set(1);pixi.stage.addChild(coreVisual);
  if(processorTexture){
    const sprite=new Sprite(processorTexture);sprite.anchor.set(.5);sprite.position.set(0,0);sprite.width=100;sprite.height=100;coreVisual.addChild(sprite);
  }else{
    const core=new Graphics().roundRect(-47,-47,94,94,22).fill({color:0x173a3a}).stroke({color:0x62d7c4,width:2,alpha:.9});
    core.roundRect(-34,-34,68,68,15).stroke({color:0x8ce8d9,width:1,alpha:.4});
    core.moveTo(-16,0).lineTo(16,0).stroke({color:0x8ce8d9,width:2});
    core.moveTo(0,-16).lineTo(0,16).stroke({color:0x8ce8d9,width:2});
    coreVisual.addChild(core);
  }
}
function showTapFeedback(amount) {
  if (settings.reducedMotion || !amount) return;
  const layer = $('#tap-feedback-layer');
  if (!layer) return;
  const node = document.createElement('span');
  node.className = 'tap-feedback';
  node.textContent = '+' + format(amount) + ' TP';
  node.style.setProperty('--drift', (Math.random() * 44 - 22).toFixed(0) + 'px');
  layer.appendChild(node);
  node.addEventListener('animationend', () => node.remove(), { once: true });
}
let tapSfxContext;
function getUISfxVolume() {
  let volume = 0.8;
  try {
    const prefs = JSON.parse(localStorage.getItem('techy-clicker-music-v1') || '{}');
    if (Number.isFinite(prefs.sfxVolume)) volume = prefs.sfxVolume;
  } catch {}
  return Math.max(0, Math.min(1, volume));
}

// HTML-first procedural sound design. Every effect is synthesized locally with
// Web Audio, so the game does not need downloaded audio files or network access.
function playUISound(kind = 'ui') {
  const volume = getUISfxVolume();
  if (volume <= 0) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    tapSfxContext ||= new AudioContextClass();
    if (tapSfxContext.state === 'suspended') void tapSfxContext.resume();
    const presets = {
      tap:      { notes: [680, 260], duration: 0.075, level: 0.045, type: 'sine' },
      ui:       { notes: [510, 420], duration: 0.065, level: 0.026, type: 'sine' },
      nav:      { notes: [430, 610], duration: 0.105, level: 0.032, type: 'triangle' },
      close:    { notes: [570, 360], duration: 0.095, level: 0.03, type: 'sine' },
      toggle:   { notes: [480, 720], duration: 0.075, level: 0.03, type: 'sine' },
      purchase: { notes: [390, 520, 690], duration: 0.15, level: 0.034, type: 'triangle' },
      reward:   { notes: [520, 700, 920], duration: 0.22, level: 0.04, type: 'sine' },
      wish:     { notes: [300, 420, 620, 880], duration: 0.3, level: 0.035, type: 'triangle' },
      prestige: { notes: [260, 390, 590, 880], duration: 0.34, level: 0.04, type: 'sawtooth' },
      error:    { notes: [230, 165], duration: 0.12, level: 0.035, type: 'triangle' }
    };
    const preset = presets[kind] || presets.ui;
    const now = tapSfxContext.currentTime;
    const spacing = preset.duration / preset.notes.length;
    preset.notes.forEach((frequency, index) => {
      const start = now + index * spacing * 0.72;
      const end = start + spacing * 1.12;
      const oscillator = tapSfxContext.createOscillator();
      const envelope = tapSfxContext.createGain();
      oscillator.type = preset.type;
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(70, frequency * (kind === 'tap' ? 0.58 : 1.025)), end);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(preset.level * volume, start + 0.009);
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(envelope);
      envelope.connect(tapSfxContext.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.012);
    });
  } catch {}
}

// Dedicated Wish animation score: launch, meteor impact, rarity reveal and summary.
// All tones are generated locally and respect the user's SFX volume preference.
function playWishSound(phase, rarity = 3) {
  const volume = getUISfxVolume();
  if (volume <= 0) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    tapSfxContext ||= new AudioContextClass();
    if (tapSfxContext.state === 'suspended') void tapSfxContext.resume();
    const ctx = tapSfxContext;
    const now = ctx.currentTime;
    const tone = (frequency, delay, duration, level, type = 'sine', endFrequency = frequency) => {
      const oscillator = ctx.createOscillator();
      const envelope = ctx.createGain();
      const start = now + delay, end = start + duration;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(30, frequency), start);
      if (endFrequency !== frequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), end);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(level * volume, start + Math.min(0.025, duration * 0.18));
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(envelope);
      envelope.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.015);
    };
    if (phase === 'launch') {
      [196, 294, 392, 587, 784].forEach((hz, index) => tone(hz, index * 0.16, 0.42, 0.027, 'triangle', hz * 1.12));
      tone(125, 0, 1.15, 0.018, 'sine', 510);
      tone(1046, 0.72, 0.5, 0.018, 'sine', 1568);
    } else if (phase === 'impact') {
      tone(145, 0, 0.42, 0.055, 'sine', 48);
      tone(440, 0.015, 0.34, 0.025, 'triangle', 220);
      tone(880, 0.045, 0.48, 0.035, 'sine', 1320);
      tone(1320, 0.12, 0.55, 0.018, 'sine', 1760);
    } else if (phase === 'reveal') {
      const notes = rarity >= 5 ? [523, 659, 784, 1047, 1319, 1568] : rarity >= 4 ? [440, 554, 659, 880] : [392, 494, 659];
      notes.forEach((hz, index) => tone(hz, index * (rarity >= 5 ? 0.075 : 0.055), 0.42, rarity >= 5 ? 0.035 : 0.024, 'sine', hz * 1.015));
      if (rarity >= 5) tone(196, 0, 0.8, 0.025, 'triangle', 392);
    } else if (phase === 'summary') {
      [523, 659, 784, 1047].forEach((hz, index) => tone(hz, index * 0.09, 0.65, 0.025, 'sine', hz * 1.01));
      if (rarity >= 5) tone(1568, 0.32, 0.75, 0.022, 'sine', 2093);
    }
  } catch {}
}

function setupUISoundscape() {
  if (setupUISoundscape.ready) return;
  setupUISoundscape.ready = true;
  document.addEventListener('click', event => {
    const target = event.target?.closest?.('button, a, [role="button"], summary, [data-sfx]');
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
    // The main tap action already plays its dedicated sound in doTap().
    if (target.id === 'tap-button') return;
    let kind = target.dataset.sfx || 'ui';
    // Wish purchase and reveal controls are sounded by the animation state machine,
    // avoiding a generic button chirp layered over the dedicated Wish score.
    if (target.matches('[data-wish-count], [data-wish-reveal-next], [data-wish-reveal-skip]')) return;
    if (target.matches('[data-wish-reveal-close]')) kind = 'close';
    else if (target.matches('[data-mail-claim], #mail-claim-all, [data-claim-achievement], [data-claim-beta], #daily-reward-claim')) kind = 'reward';
    else if (target.matches('#prestige')) kind = 'prestige';
    else if (target.matches('[data-buy-generator], [data-buy-core-upgrade], [data-hire-employee], [data-upgrade-employee], [data-upgrade-character], #buy-tap, .buy-button')) kind = 'purchase';
    else if (target.matches('[data-page], [data-nav], #open-settings, #open-about, #open-licenses, #open-profile, #open-events')) kind = 'nav';
    else if (target.matches('[data-notification-dismiss], [data-wish-reveal-close], [data-modal-close], .modal-close, [data-back]')) kind = 'close';
    playUISound(kind);
  }, true);
  document.addEventListener('change', event => {
    const target = event.target;
    if (!target?.matches?.('input[type="checkbox"], input[type="radio"], select, [role="switch"]')) return;
    playUISound('toggle');
  }, true);
}

function playTapSfx() {
  playUISound('tap');
}
async function doTap() {
  playTapSfx();
  const previousPoints = Number(state.points) || 0;
  const before=new Set(state.achievements||[]), earned=click(state);
  const unlocked=(state.achievements||[]).filter(id=>!before.has(id));
  render();persist();
  animateTPCount(state.points, previousPoints);
  showTapFeedback(earned);
  tapPulse=settings.reducedMotion?0:1;
  const button=$('#tap-button');button.classList.remove('pressed');void button.offsetWidth;button.classList.add('pressed');
  if(settings.haptics){try{const {Haptics}=await import('@capacitor/haptics');await Haptics.impact({style:'LIGHT'});}catch{}}
  if(unlocked.length) toast(unlocked.map(id=>ACHIEVEMENTS.find(a=>a.id===id)?.name).join(' · '));
}
async function clearStaleNativeServiceWorkers() {
  if (!Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) return false;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const hasController = Boolean(navigator.serviceWorker.controller);
    const cacheNames = await caches.keys();
    const appCaches = cacheNames.filter(name => name.startsWith('techy-clicker-'));
    if (!registrations.length && !hasController && !appCaches.length) return false;

    await Promise.all(registrations.map(registration => registration.unregister()));
    await Promise.all(appCaches.map(name => caches.delete(name)));

    console.warn(
      'Removed stale web service-worker state from the native WebView. ' +
      `registrations=${registrations.length}, controller=${hasController}, caches=${appCaches.length}. Reloading before native plugin initialization.`
    );
    location.reload();
    return true;
  } catch (error) {
    console.error('Native service-worker cleanup failed; plugin bridge injection may remain blocked.', error);
    return false;
  }
}

async function boot() {
  if (await clearStaleNativeServiceWorkers()) return;
  const firstLaunchConfirmed = await runFirstLaunchSetup();
  // Keep the HTML startup cover visible while the actual game state and UI load.
  // On first launch, the profile wizard sits above this cover and remains usable.
  setStartupStatus('Loading your player profile…');

  setupResourceDebugLogs();
  installDeveloperLogging();
  applySeasonalExperience();
  mountIcons();
  settings = await loadSettings();
  setupNotificationPreferences();
  initI18n(settings.language || 'auto');
  state = await loadSave();
  lastObservedSaveRank = Math.max(1, Number(state.saveRank?.rank) || 1);
  state.version = 5;
  syncContextualNotifications();
  renderAttentionIndicators();

  const launcherProfile = getLauncherProfile();
  if (launcherProfile?.activeSlotId) {
    try { await setActiveSaveSlot(launcherProfile.activeSlotId); }
    catch (error) { console.error('Could not activate the selected save slot; continuing with the current save.', error); }
  }

  try {
    const assetUrl = new URL(`${import.meta.env.BASE_URL}resources/processor-core.svg`, document.baseURI).href;
    processorTexture = await Assets.load(assetUrl);
  } catch (error) {
    console.warn('Bundled processor art unavailable; using vector fallback.', error);
  }

  state.generatorCounts = Array.from({ length: GENERATORS.length }, (_, i) => Math.max(0, Number(state.generatorCounts?.[i]) || 0));
  normalizeTeamState(state);
  state.achievements = Array.isArray(state.achievements) ? state.achievements : [];
  state.permanentDiscountLevel = Number(state.permanentDiscountLevel) || 0;
  state.gems = Math.max(0, Math.floor(Number(state.gems) || 0));
  state.gemUpgrades = { tap: 0, income: 0, discount: 0, ...(state.gemUpgrades || {}) };
  for (const key of ['tap', 'income', 'discount']) state.gemUpgrades[key] = Math.max(0, Math.min(5, Math.floor(Number(state.gemUpgrades[key]) || 0)));
  state.permanentClickLevel = Number(state.permanentClickLevel) || 0;
  state.permanentIncomeLevel = Number(state.permanentIncomeLevel) || 0;
  recalculateRate(state);
  const offline = applyOfflineProgress(state);
  if (offline.earned > 0) toast(t('Welcome back · +{amount} offline TP', { amount: format(offline.earned) }));

  // Render and bind the core game before revealing it. Optional storage, audio,
  // update and Web Play services must never prevent navigation or the developer menu.
  setStartupStatus('Preparing your game screen…');
  render();
  setupUISoundscape();
  bindActions();
  setupSettings();
  // Allow the browser to paint the completed home screen before fading the cover.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  hideStartupCover();
  setupAndroidBackNavigation();
  addAndroidNotificationActionListener(async extra => {
    const page = ['home','shop','team','more','events','minigames','achievements'].includes(extra.actionPage) ? extra.actionPage : 'notifications';
    const notice = state.notifications?.find(item => item.id === extra.notificationId);
    if (notice) markNotificationRead(state, notice.id);
    await persist();
    setPage(page);
    renderNotificationCenter();
    renderAttentionIndicators();
  });

  const suppressFirstDailyPopup = firstLaunchConfirmed || localStorage.getItem('techy-clicker-suppress-daily-popup-once') === 'true';
  if (suppressFirstDailyPopup) {
    localStorage.removeItem('techy-clicker-suppress-daily-popup-once');
    const dailyModal = $('#daily-reward-modal');
    dailyModal?.classList.add('hidden');
    dailyModal?.setAttribute('aria-hidden', 'true');
  } else {
    renderDailyPopup();
  }
  $('#daily-reward-claim')?.addEventListener('click', event => claimDailyReward(event.currentTarget));
  $('#daily-reward-later')?.addEventListener('click', () => {
    const modal = $('#daily-reward-modal');
    modal?.classList.add('hidden');
    modal?.setAttribute('aria-hidden', 'true');
  });
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.page)));
  document.querySelectorAll('[data-nav]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.nav)));
  $('#open-settings')?.addEventListener('click', () => setPage('settings'));
  $('#open-about')?.addEventListener('click', async () => { setPage('about'); await refreshAboutVersions(); });
  $('#open-licenses')?.addEventListener('click', () => setPage('licenses'));
  $('#open-profile')?.addEventListener('click', () => { renderProfileEditor(); setPage('profile'); });
  $('#events-enabled')?.addEventListener('change', event => { saveEventConfig({ enabled: event.target.checked }); applySeasonalExperience(); renderEventsPage(); });
  $('#seasonal-event-select')?.addEventListener('change', event => { saveEventConfig({ seasonalEvent: event.target.value }); applySeasonalExperience(); renderEventsPage(); });
  $('#seasonal-effects-enabled')?.addEventListener('change', event => { saveEventConfig({ effectsEnabled: event.target.checked }); applySeasonalExperience(); });
  $('#check-apk-update')?.addEventListener('click', checkApkUpdate);
  $('#resource-update-close')?.addEventListener('click', closeResourceUpdateDialog);
  $('#apk-download')?.addEventListener('click', event => { event.preventDefault(); window.open(event.currentTarget.href, '_system'); });
  $('#check-resource-update')?.addEventListener('click', async () => {
    const output = $('#resource-update-status'), button = $('#check-resource-update');
    if (!button || button.disabled) return;
    button.disabled = true; button.classList.add('is-checking'); button.textContent = 'CHECKING…';
    try { await checkBundleUpdate(true, message => { output.textContent = message; }); await refreshAboutVersions(); }
    finally { button.disabled = false; button.classList.remove('is-checking'); button.textContent = 'CHECK FOR RESOURCE UPDATES'; }
  });
  $('#open-developer')?.addEventListener('click', () => setPage('developer'));
  $('#dev-save-refresh')?.addEventListener('click', () => renderSaveEditor());
  $('#dev-save-apply')?.addEventListener('click', applySaveEditor);
  $('#dev-command-run')?.addEventListener('click', () => { runDevCommand($('#dev-command-input')?.value || ''); });
  $('#dev-command-input')?.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); runDevCommand(event.currentTarget.value); }
  });
  $('#clear-dev-logs')?.addEventListener('click', () => { devLogs.length = 0; renderDeveloperLogs(); });

  const tapButton = $('#tap-button');
  if (tapButton) {
    tapButton.addEventListener('pointerdown', () => tapButton.classList.add('is-pressing'), { passive: true });
    for (const eventName of ['pointerup', 'pointercancel', 'pointerleave']) {
      tapButton.addEventListener(eventName, () => tapButton.classList.remove('is-pressing'), { passive: true });
    }
    tapButton.addEventListener('click', doTap);
  }

  let eventPlaytimeRemainder=0, lastEventRender=0;
  setInterval(() => {
    const now = performance.now(), before = (state.achievements || []).length;
    const delta=Math.min((now-lastFrame)/1000,1);
    tick(state,delta*getSeasonalProductionMultiplier());
    if(!document.hidden&&getEventConfig().enabled){eventPlaytimeRemainder+=delta;if(eventPlaytimeRemainder>=1){const seconds=Math.floor(eventPlaytimeRemainder);recordEventPlaytime(seconds);eventPlaytimeRemainder-=seconds;}}
    lastFrame=now;
    if(!$('.events-screen')?.classList.contains('hidden')&&Date.now()-lastEventRender>=1000){renderEventsPage();lastEventRender=Date.now();}
    if ((state.achievements || []).length !== before) { render(); persist(); }
    else renderLive();
  }, 250);
  setInterval(persist, 10000);
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('app-backgrounded', document.hidden);
    if (document.hidden) persist(); else lastFrame = performance.now();
  });
  window.addEventListener('pageshow', () => { lastFrame = performance.now(); });
  window.addEventListener('resize', drawStage);
  window.addEventListener('pagehide', persist);

  // Each subsystem is isolated: a failed Pixi init, database helper, audio plugin,
  // updater or Web Play cache must not cancel the other systems or core controls.
  setupStage().catch(error => {
    console.error('Pixi stage initialization failed; game controls remain available.', error);
    emitLauncherLog('ERROR', 'Graphics initialization failed: ' + (error.message || String(error)));
  });
  setupWebPlaySync().catch(error => {
    console.warn('Web Play sync initialization failed.', error);
    emitLauncherLog('WARN', 'Web Play sync unavailable: ' + (error.message || String(error)));
  });
  setupExtraManagers({ persist, setPage }).catch(error => {
    console.error('Optional save-slot and music services failed to initialize.', error);
    emitLauncherLog('ERROR', 'Save-slot/music services failed: ' + (error.message || String(error)));
  });
  (async () => {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BundleUpdater')) {
      try { await BundleUpdater.markReady(); }
      catch (error) { console.warn('Could not confirm the current web bundle is ready.', error); }
    }
    await setupNativeUpdates(firstLaunchConfirmed);
  })().catch(error => {
    console.warn('Native update service initialization failed.', error);
    emitLauncherLog('WARN', 'Native update service unavailable: ' + (error.message || String(error)));
  });
}
boot().catch(error=>{console.error(error);hideStartupCover();toast('Could not start local game engine');});

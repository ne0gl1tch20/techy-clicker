import { compareCurrency, toScaledBigInt, toCurrencyBigInt, multiplyScaled, formatScaledRate, RATE_SCALE } from '../core/bigint-currency.js';
import { WORLDS } from '../core/worlds.js';
import { getEconomicScale } from '../core/economy-progression.js';
import { getPrestigeRequirement } from '../core/economy.js';
// Coordinates full-screen and live HUD rendering without owning game state.
export function syncWishNavigation(state, documentRef = globalThis.document) {
  const rank = Number(state?.saveRank?.rank);
  const features = [
    { selector: '#nav-wish', label: 'Wish' },
    { selector: '#nav-team', label: 'Teams' },
    { selector: '#open-events', label: 'Events' },
    { selector: '#open-worlds', label: 'Worlds' }
  ];
  const unlocked = Number.isFinite(rank) && rank >= 5;
  for (const feature of features) {
    const navItem = documentRef?.querySelector?.(feature.selector);
    if (!navItem) continue;
    navItem.classList.toggle('is-locked', !unlocked);
    navItem.setAttribute('aria-disabled', String(!unlocked));
    navItem.setAttribute('aria-label', unlocked ? feature.label : feature.label + ', unlocks at Save Rank 5');
    const lockIndicator = navItem.querySelector?.('.nav-lock-indicator');
    if (lockIndicator) {
      lockIndicator.hidden = unlocked;
      lockIndicator.setAttribute('aria-hidden', 'true');
    }
  }
  return unlocked;
}

export function createGameRenderer({
  $, getState, format, formatRate, getSeasonalProductionMultiplier = () => 1, animateTPCount, animateChangedText,
  renderSaveRank, renderGenerators, renderGemShop, renderCoreUpgrades, renderTeam,
  renderStatsDashboard, renderProductionBreakdown, getTeamBonuses,
  gemShopItems, coreUpgrades, coreUpgradeCost, dailyInfo, renderAchievements,
  syncContextualNotifications, renderAttentionIndicators, getPrestigeSaveRankExp,
  generatorCost, gemShopCost, recalculateRate, getSaveRankBonuses, updateGeneratorMoney, document,
  t = value => value, toast = () => {}, onOpenWorld = () => {}
}) {
let previousPrestigeAffordable = null;
let prestigeRoadmapExpanded = false;
let prestigeRoadmapBound = false;
let previousPrestigeWorldId = null;
function syncPrestigeRecommendation(state, notify = true) {
  const worldId = state.worldState?.activeWorldId || 'home';
  const affordable = compareCurrency(state.points, getPrestigeRequirement(state)) >= 0;
  const card = $('#prestige-card');
  if (card) {
    card.classList.toggle('is-recommended', affordable);
    const badge = card.querySelector('.prestige-recommended-badge');
    if (badge) badge.hidden = !affordable;
  }
  if (notify && previousPrestigeAffordable === false && affordable && previousPrestigeWorldId === worldId) {
    toast(t('Prestige is now ready to buy!'));
  }
  previousPrestigeAffordable = affordable;
  previousPrestigeWorldId = worldId;
  return affordable;
}
const markStage = name => {
  const diagnostics = document?.defaultView?.__TC_STARTUP_DIAGNOSTICS__;
  if (diagnostics) diagnostics.mark(name);
};
function getTapOutputScaled(state) {
  let tapScaled = toCurrencyBigInt(state.perClick, 1n) * RATE_SCALE;
  for (const factor of [getEconomicScale(state), state.prestigeMultiplier, 1+(state.permanentClickLevel||0)*.25, 1+(state.gemUpgrades?.tap||0)*.1, getTeamBonuses(state).tapMultiplier, getSaveRankBonuses?.(state).tapMultiplier||1]) {
    tapScaled = multiplyScaled(tapScaled, toScaledBigInt(factor), RATE_SCALE);
  }
  return tapScaled;
}
function updateTapUpgradeCard(state, world) {
  const target = $('#tap-upgrade');
  if (!target) return;
  const affordable = compareCurrency(state.points, state.upgradeCost) >= 0;
  let button = target.querySelector('#buy-tap');
  if (!button) {
    target.innerHTML = '<div><span class="kicker">TAP POWER · LEVEL '+state.upgradeLevel+'</span><h3>Double tap strength</h3><p class="tap-upgrade-rate"></p></div><button class="buy-button" id="buy-tap" '+(!affordable?'disabled':'')+'><b></b><small>UPGRADE</small></button>';
    button = target.querySelector('#buy-tap');
  }
  const kicker = target.querySelector('.kicker');
  if (kicker) kicker.textContent = 'TAP POWER · LEVEL ' + state.upgradeLevel;
  const rate = target.querySelector('.tap-upgrade-rate');
  if (rate) rate.textContent = '+' + formatScaledRate(getTapOutputScaled(state)) + ' ' + world.shortCurrency + '/tap';
  button.disabled = !affordable;
  const price = button.querySelector('b');
  if (price) price.textContent = state.upgradeCost !== Infinity && state.upgradeCost !== null && state.upgradeCost !== undefined
    ? format(state.upgradeCost) + ' ' + world.shortCurrency
    : t('UNAVAILABLE');
}
function render() {
  markStage('render: recalculateRate');
  const state = getState();
  const world = WORLDS.find(item => item.id === state.worldState?.activeWorldId) || WORLDS[0];
  const currency = world.currency;
  const shortCurrency = world.shortCurrency;
  const generatorHeadings = document.querySelectorAll('.shop-screen .section-heading h2');
  if (generatorHeadings[1]) generatorHeadings[1].textContent = currency + ' generators';
  recalculateRate?.(state);
  markStage('render: live HUD');
  renderLive();
  markStage('render: Save Rank and save-slot progression');
  renderSaveRank();
  markStage('render: home generators');
  renderGenerators($('#home-generators'),3);
  markStage('render: shop generators');
  renderGenerators($('#shop-generators'));
  markStage('render: Gem Shop');
  renderGemShop();
  updateTapUpgradeCard(state, world);
  const prestigeCost = getPrestigeRequirement(state);
  const prestigeAffordable = compareCurrency(state.points, prestigeCost) >= 0;
  const prestigeCard = $('#prestige-card');
  const currentRank = Math.max(1, Math.floor(Number(state.saveRank?.rank) || 1));
  const unlockedWorlds = Array.isArray(state.worldState?.unlocked) ? state.worldState.unlocked : ['home'];
  const unlockedWorldSet = new Set(unlockedWorlds);
  const allWorldsUnlocked = WORLDS.every(item => unlockedWorldSet.has(item.id));
  const nextWorld = allWorldsUnlocked ? null : WORLDS.slice(1).find(item => !unlockedWorldSet.has(item.id));
  let roadmapMarkup = '';
  if (nextWorld) {
    const requiredPrestiges = nextWorld.requiredPrestiges || [{ worldId: nextWorld.requiredInWorld, required: nextWorld.requiredPrestige }];
    const requirementMarkup = requiredPrestiges.map(item => {
      const source = WORLDS.find(worldItem => worldItem.id === item.worldId);
      const current = Math.max(0, Math.floor(Number(state.worldState?.prestigeCounts?.[item.worldId]) || 0));
      const met = current >= item.required;
      return '<li class="'+(met?'is-met':'is-needed')+'"><span>'+(met?'✓':'○')+'</span><span>'+t('Requires {count} Prestige in {world}',{count:item.required,world:t(source?.name || item.worldId)})+'</span><b>'+current+' / '+item.required+'</b></li>';
    }).join('');
    const rankMet = currentRank >= nextWorld.requiredSaveRank;
    const rankRequirement = '<li class="'+(rankMet?'is-met':'is-needed')+'"><span>'+(rankMet?'✓':'○')+'</span><span>'+t('Save Rank {rank}',{rank:nextWorld.requiredSaveRank})+'</span><b>'+currentRank+' / '+nextWorld.requiredSaveRank+'</b></li>';
    const nextPrestigeExp = getPrestigeSaveRankExp(state);
    const prestigePerks = [
      { title: t('Production bonus'), detail: t('+50% global production for every Prestige') },
      { title: t('Core reward'), detail: t('+1 Core every time you Prestige') },
      { title: t('Save Rank EXP reward'), detail: t('Next Prestige grants {amount} Save Rank EXP', { amount: format(nextPrestigeExp) }) }
    ];
    const perksMarkup = allWorldsUnlocked ? '' : '<div class="prestige-roadmap-perks"><strong>'+t('PRESTIGE REWARDS')+'</strong>'+prestigePerks.map(perk=>'<article><b>'+perk.title+'</b><small>'+perk.detail+'</small></article>').join('')+'</div>';
    roadmapMarkup = '<section class="prestige-roadmap '+(prestigeRoadmapExpanded?'is-expanded':'')+'" aria-hidden="'+String(!prestigeRoadmapExpanded)+'" '+(prestigeRoadmapExpanded?'':'inert')+'><div class="prestige-roadmap-heading"><div><span class="kicker">'+t('NEXT DESTINATION')+'</span><h4>'+t(nextWorld.name)+'</h4></div><button type="button" class="text-button prestige-roadmap-world" data-prestige-world="'+nextWorld.id+'">'+t(nextWorld.name)+' ↗</button></div><ul class="prestige-roadmap-requirements">'+requirementMarkup+rankRequirement+'</ul>'+perksMarkup+'</section>';
  } else {
    roadmapMarkup = '<section class="prestige-roadmap '+(prestigeRoadmapExpanded?'is-expanded':'')+'" aria-hidden="'+String(!prestigeRoadmapExpanded)+'" '+(prestigeRoadmapExpanded?'':'inert')+'><p>'+t('You have reached every currently available world.')+'</p></section>';
  }
  if (prestigeCard) {
    prestigeCard.innerHTML = '<span class="prestige-recommended-badge" '+(prestigeAffordable?'':'hidden')+'>'+t('RECOMMENDED')+'</span><div class="prestige-card-main"><div><span class="kicker">PERMANENT PROGRESSION</span><h3>Prestige · '+state.prestige+'</h3><p>Requirement '+format(state.points)+' / '+format(prestigeCost)+' '+currency+' · Gain +'+format(getPrestigeSaveRankExp(state))+' Save Rank EXP and +1 Core. Each prestige in this world raises its next requirement ×3.</p></div><button type="button" class="text-button prestige-roadmap-toggle" data-prestige-roadmap-toggle aria-expanded="'+String(prestigeRoadmapExpanded)+'">'+t(prestigeRoadmapExpanded?'COLLAPSE ROADMAP':'EXPAND ROADMAP')+' <span aria-hidden="true">'+(prestigeRoadmapExpanded?'⌃':'⌄')+'</span></button></div>'+roadmapMarkup+'<button class="buy-button" id="prestige" '+(prestigeAffordable?'':'disabled')+'><b>'+format(prestigeCost)+'</b><small>PRESTIGE</small></button>';
    if (!prestigeRoadmapBound) {
      prestigeRoadmapBound = true;
      prestigeCard.addEventListener('click', event => {
        const toggle = event.target?.closest?.('[data-prestige-roadmap-toggle]');
        if (toggle) {
          prestigeRoadmapExpanded = !prestigeRoadmapExpanded;
          const panel = prestigeCard.querySelector('.prestige-roadmap');
          if (panel) {
            panel.classList.toggle('is-expanded', prestigeRoadmapExpanded);
            panel.setAttribute('aria-hidden', String(!prestigeRoadmapExpanded));
            panel.inert = !prestigeRoadmapExpanded;
          }
          toggle.setAttribute('aria-expanded', String(prestigeRoadmapExpanded));
          toggle.innerHTML = t(prestigeRoadmapExpanded?'COLLAPSE ROADMAP':'EXPAND ROADMAP')+' <span aria-hidden="true">'+(prestigeRoadmapExpanded?'⌃':'⌄')+'</span>';
          return;
        }
        const worldButton = event.target?.closest?.('[data-prestige-world]');
        if (worldButton) onOpenWorld(worldButton.dataset.prestigeWorld);
      });
    }
  }
  syncPrestigeRecommendation(state, false);
  markStage('render: core upgrades');
  renderCoreUpgrades();
  markStage('render: team');
  renderTeam();
  renderSaveRank();
  markStage('render: stats dashboard');
  renderStatsDashboard();
  markStage('render: production breakdown');
  renderProductionBreakdown();
  $('#daily-card').innerHTML = '<div><span class="kicker">OBJECTIVE TRACK</span><h3>Daily and weekly rewards</h3><p>Complete goals and earn Gems plus Objective EXP. No login streak pressure.</p></div><button class="buy-button" data-nav="objectives"><b>VIEW</b><small>OBJECTIVES</small></button>';
  markStage('render: achievements');
  renderAchievements();
  markStage('render: contextual notifications');
  syncContextualNotifications();
  markStage('render: attention indicators');
  renderAttentionIndicators();
}
function renderLive(forceShopRefresh = false) {
  markStage('renderLive: TP counter');
  const state = getState();
  const world = WORLDS.find(item => item.id === state.worldState?.activeWorldId) || WORLDS[0];
  const currencyLabel = document.querySelector('.resource-points .muted-label');
  if (currencyLabel) currencyLabel.textContent = world.currency.toUpperCase();
  const tapButton = $('#tap-button');
  if (tapButton) tapButton.setAttribute('aria-label', 'Generate ' + world.currency);
  animateTPCount(state.points);
  const baseRateScaled = BigInt(String(state.productionRateScaled || '0'));
  const liveBoost = Math.max(1, Math.min(10, Number(getSeasonalProductionMultiplier()) || 1));
  const liveRateScaled = (baseRateScaled * BigInt(Math.round(liveBoost * 100)) / 100n).toString();
  animateChangedText($('#rate'), formatRate(liveRateScaled, true));
  animateChangedText($('#gems'), format(state.gems||0));
  syncWishNavigation(state);
  animateChangedText($('#gem-shop-balance'), format(state.gems||0));
  markStage('renderLive: per-tap calculation');
  const tapScaled = getTapOutputScaled(state);
  animateChangedText($('#per-tap'), '+'+formatScaledRate(tapScaled));
  markStage('renderLive: lifetime points');
  animateChangedText($('#lifetime'), format(state.lifetimePoints));
  animateChangedText($('#taps'), format(state.totalClicks));
  markStage('renderLive: Save Rank');
  renderSaveRank();
  markStage('renderLive: purchase button states');
  updateGeneratorMoney?.(forceShopRefresh);
  document.querySelectorAll('[data-gem-buy]').forEach(button=>{
    const item=gemShopItems.find(x=>x.id===button.dataset.gemBuy);
    const level=Number(state.gemUpgrades?.[item?.effect])||0;
    const maxed=!item||level>=item.maxLevel;
    const cost=item?gemShopCost(item,level):Infinity;
    const affordable=!maxed&&compareCurrency(state.gems,cost)>=0;
    button.disabled=!affordable;
    const price=button.querySelector('b');
    if(price)price.textContent=maxed?'MAX':Number.isFinite(cost)&&cost>=0?format(cost)+' ◆':t('UNAVAILABLE');
  });
  updateTapUpgradeCard(state, world);
  const prestigeButton=$('#prestige');
  const prestigeAffordable = syncPrestigeRecommendation(state);
  if(prestigeButton) prestigeButton.disabled = !prestigeAffordable;
  document.querySelectorAll('[data-core]').forEach(button => {
    const item=coreUpgrades.find(x=>x.id===button.dataset.core);
    if(!item)return;
    const key=item.effect==='tap'?'permanentClickLevel':item.effect==='income'?'permanentIncomeLevel':'permanentDiscountLevel';
    const level=state[key]||0;
    const maxed=level>=item.maxLevel;
    const cost=coreUpgradeCost(item,level);
    const affordable=!maxed&&Number.isFinite(cost)&&state.cores>=cost;
    button.disabled=!affordable;
    const price=button.querySelector('b');
    if(price)price.textContent=maxed?'MAX':Number.isFinite(cost)&&cost>=0?format(cost)+' CORES':t('UNAVAILABLE');
    const levelLabel=button.closest('.core-upgrade-card')?.querySelector('.generator-copy span');
    if(levelLabel)levelLabel.textContent='LEVEL · '+level+' / '+item.maxLevel;
  });
}

  return { render, renderLive };
}

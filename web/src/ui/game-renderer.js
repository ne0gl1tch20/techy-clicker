import { compareCurrency } from '../core/bigint-currency.js';
// Coordinates full-screen and live HUD rendering without owning game state.
export function createGameRenderer({
  $, getState, format, formatRate, animateTPCount, animateChangedText,
  renderSaveRank, renderGenerators, renderGemShop, renderCoreUpgrades, renderTeam,
  renderStatsDashboard, renderProductionBreakdown, getTeamBonuses,
  gemShopItems, coreUpgrades, coreUpgradeCost, dailyInfo, renderAchievements,
  syncContextualNotifications, renderAttentionIndicators, getPrestigeSaveRankExp,
  generatorCost, gemShopCost, recalculateRate, getSaveSlotProgressionBonuses, document
}) {
function render() {
  const state = getState();
  recalculateRate?.(state);
  renderLive();
  renderSaveRank();
  renderGenerators($('#home-generators'),3);
  renderGenerators($('#shop-generators'));
  renderGemShop();
  $('#tap-upgrade').innerHTML = '<div><span class="kicker">TAP POWER · LEVEL '+state.upgradeLevel+'</span><h3>Double tap strength</h3><p>Increase your manual production.</p></div><button class="buy-button" id="buy-tap" '+(compareCurrency(state.points,state.upgradeCost)<0?'disabled':'')+'><b>'+format(state.upgradeCost)+'</b><small>UPGRADE</small></button>';
  $('#prestige-card').innerHTML = '<div><span class="kicker">PERMANENT PROGRESSION</span><h3>Prestige · '+state.prestige+'</h3><p>Requirement '+format(state.points)+' / '+format(state.prestigeCost)+' TP · Gain +'+format(getPrestigeSaveRankExp(state))+' Save Rank EXP and +1 Core.</p></div><button class="buy-button" id="prestige" '+(compareCurrency(state.points,state.prestigeCost)<0?'disabled':'')+'><b>'+format(state.prestigeCost)+'</b><small>PRESTIGE</small></button>';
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
  const state = getState();
  animateTPCount(state.points);
  animateChangedText($('#rate'), formatRate(state.productionRateScaled || state.perSecond, true));
  animateChangedText($('#gems'), format(state.gems||0));
  animateChangedText($('#gem-shop-balance'), format(state.gems||0));
  animateChangedText($('#per-tap'), '+'+format(state.perClick*state.prestigeMultiplier*(1+(state.permanentClickLevel||0)*.25)*(1+(state.gemUpgrades?.tap||0)*.1)*getTeamBonuses(state).tapMultiplier*(getSaveSlotProgressionBonuses?.(state).tapMultiplier||1)));
  animateChangedText($('#lifetime'), format(state.lifetimePoints));
  animateChangedText($('#taps'), format(state.totalClicks));
  renderSaveRank();
  document.querySelectorAll('[data-buy]').forEach(button => { const i=Number(button.dataset.buy); button.disabled=compareCurrency(state.points,generatorCost(i,state.generatorCounts[i]||0,state))<0; });
  document.querySelectorAll('[data-gem-buy]').forEach(button=>{const item=gemShopItems.find(x=>x.id===button.dataset.gemBuy);const level=Number(state.gemUpgrades?.[item?.effect])||0;button.disabled=!item||level>=item.maxLevel||compareCurrency(state.gems,gemShopCost(item,level))<0;});
  const tap=$('#buy-tap'); if(tap) tap.disabled=compareCurrency(state.points,state.upgradeCost)<0;
  const prestigeButton=$('#prestige'); if(prestigeButton) prestigeButton.disabled=compareCurrency(state.points,state.prestigeCost)<0;
  document.querySelectorAll('[data-core]').forEach(button => {
    const item=coreUpgrades.find(x=>x.id===button.dataset.core);
    const key=item.effect==='tap'?'permanentClickLevel':item.effect==='income'?'permanentIncomeLevel':'permanentDiscountLevel';
    button.disabled=(state[key]||0)>=item.maxLevel||state.cores<coreUpgradeCost(item,state[key]||0);
  });
  const daily=$('#daily-claim'); if(daily) daily.disabled=!!state.lastDailyClaim&&Date.now()-state.lastDailyClaim<86400000;
}

  return { render, renderLive };
}

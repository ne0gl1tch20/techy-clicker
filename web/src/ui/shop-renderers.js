import { compareCurrency } from '../core/bigint-currency.js';
import { WORLDS } from '../core/worlds.js';
// Shop and production catalog renderers. Game state and actions remain owned by main.js.
export function createShopRenderers({
  $, getState, format, formatRate, generatorCost, generatorUpgradeCost, gemShopCost, coreUpgradeCost,
  icon, generators, generatorArt, gemShopItems, coreUpgrades, baseUrl, getGeneratorPurchasePreview, getProductionBreakdown, renderMarkup
}) {
  const writeMarkup = (target, markup) => { if (renderMarkup) renderMarkup(target, markup); else target.innerHTML = markup; };
  const renderGenerators = (target, limit = Infinity) => {
    const state = getState();
    const world = WORLDS.find(item => item.id === state.worldState?.activeWorldId) || WORLDS[0];
    writeMarkup(target, generators.slice(0, limit).map((item, index) => {
      const owned = state.generatorCounts[index] || 0, cost = generatorCost(index, owned, state);
      const validCost = Number.isFinite(cost) && Number.isInteger(cost) && cost >= 0;
      const shopTarget = target.id === 'shop-generators';
      const quantityTarget = shopTarget || target.id === 'home-generators';
      const selectedQuantity = state.purchaseQuantity === 'MAX' ? 'MAX' : Math.max(1, Number(state.purchaseQuantity) || 1);
      let purchaseCost = 0n, purchaseCount = 0;
      const wallet = BigInt(String(state.points || 0));
      const wanted = quantityTarget ? (selectedQuantity === 'MAX' ? 10000 : selectedQuantity) : 1;
      while (purchaseCount < wanted) {
        const nextCost = generatorCost(index, owned + purchaseCount, state);
        if (!Number.isFinite(nextCost) || !Number.isInteger(nextCost) || nextCost < 0) break;
        const next = BigInt(nextCost);
        if (purchaseCost + next > wallet) break;
        purchaseCost += next; purchaseCount++;
      }
      const runningRate = getProductionBreakdown?.(state).find(row => row.id === item.id)?.rateScaled || '0';
      const runningRateLabel = formatRate(runningRate, true) + '/s';
      const purchasePreview = purchaseCount > 0 ? getGeneratorPurchasePreview?.(state, index, purchaseCount) : null;
      const impactMarkup = purchasePreview?.affordable && purchasePreview.projectedRateScaled !== undefined
        ? '<span class="generator-impact-preview">AFTER BUY · '+formatRate(purchasePreview.projectedRateScaled, true)+'/s (+'+formatRate(purchasePreview.gainRateScaled, true)+'/s'+(purchasePreview.percent === null ? '' : ' · +'+purchasePreview.percent+'%')+')</span>'
        : '';
      const upgradeLevel = Math.max(0, Number(state.generatorUpgradeLevels?.[index]) || 0);
      const upgradeCost = generatorUpgradeCost(index, upgradeLevel, state);
      const upgradeRate = Math.pow(1.5, upgradeLevel);
      if (target.id === 'home-generators' && Number.isSafeInteger(upgradeCost)) {
        while (purchaseCount > 0 && purchaseCost + BigInt(upgradeCost) > wallet) {
          purchaseCount--;
          purchaseCost -= BigInt(generatorCost(index, owned + purchaseCount, state));
        }
      }
      const purchaseAffordable = purchaseCount > 0 && purchaseCost <= wallet;
      const combinedCost = Number.isSafeInteger(upgradeCost) ? purchaseCost + BigInt(upgradeCost) : null;
      const combinedAffordable = purchaseAffordable && combinedCost !== null && combinedCost <= wallet;
      const purchaseLabel = purchaseCount ? format(purchaseCost.toString()) + ' ' + world.shortCurrency : 'NOT ENOUGH';
      const purchaseActionLabel = selectedQuantity === 'MAX' ? 'MAX' : '×' + purchaseCount;
      const upgradeMarkup = '<div class="generator-upgrade-row"><span>RATE ×'+upgradeRate.toFixed(2)+'</span><button class="buy-button generator-upgrade-button" data-generator-upgrade="'+index+'" '+(owned < 1 || !Number.isSafeInteger(upgradeCost)||compareCurrency(state.points,upgradeCost)<0?'disabled':'')+'><b>'+(Number.isSafeInteger(upgradeCost)?format(upgradeCost)+' '+world.shortCurrency:'MAX')+'</b><small>BOOST ×1.5</small></button></div>';
      const art = generatorArt[item.id];
      const vector = baseUrl + 'resources/ui/' + art + '.svg';
      const raster = baseUrl + 'resources/assets/' + art + '.png';
      const visual = art
        ? '<picture class="generator-art"><source type="image/svg+xml" srcset="'+vector+'"><img src="'+raster+'" alt="" loading="lazy" decoding="async"></picture>'
        : icon(item.icon,22);
      if (target.id === 'home-generators') {
        const combinedLabel = combinedCost === null ? 'MAX' : format(combinedCost.toString()) + ' ' + world.shortCurrency;
        return '<article class="generator-card home-generator-card"><div class="home-generator-top"><div class="generator-icon home-generator-icon">'+visual+'</div><span class="home-generator-tag">GENERATOR</span></div><div class="generator-copy home-generator-copy"><strong>'+item.name+'</strong><span class="home-generator-stats"><span>Owned '+owned+'</span><span>Running '+runningRateLabel+'</span></span>'+impactMarkup+'</div><button class="buy-button home-generator-buy" data-buy-combined="'+index+'" data-combined-cost="'+(combinedCost === null ? '0' : combinedCost.toString())+'" data-buy-quantity="'+selectedQuantity+'" aria-label="Buy '+purchaseCount+' '+item.name+' and boost its rate by 1.5 times for '+combinedLabel+'" '+(!combinedAffordable?'disabled':'')+'><b>'+combinedLabel+'</b><small>BUY + BOOST '+purchaseActionLabel+'</small></button></article>';
      }
      return '<article class="generator-card"><div class="generator-icon">'+visual+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>OWNED · '+owned+' · RUNNING '+runningRateLabel+'</span>'+impactMarkup+upgradeMarkup+'</div><button class="buy-button" data-buy="'+index+'" data-buy-quantity="'+(quantityTarget?selectedQuantity:1)+'" '+(!purchaseAffordable?'disabled':'')+'><b>'+(quantityTarget?purchaseLabel:(validCost?format(cost)+' '+world.shortCurrency:'UNAVAILABLE'))+'</b><small>'+(quantityTarget?'BUY ×'+purchaseCount:'BUY')+'</small></button></article>';
    }).join(''));
  };
  const renderGemShop = () => {
    const state = getState();
    const target=$('#gem-shop-items'); if(!target)return;
    writeMarkup(target,gemShopItems.map(item=>{
      const level=Math.max(0,Math.floor(Number(state.gemUpgrades?.[item.effect])||0));
      const maxed=level>=item.maxLevel, cost=gemShopCost(item,level);
      return '<article class="generator-card gem-shop-card"><div class="generator-icon gem-shop-icon">'+icon(item.icon,22)+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>LEVEL · '+level+' / '+item.maxLevel+'</span></div><button class="buy-button gem-buy-button" data-gem-buy="'+item.id+'" '+(maxed||compareCurrency(state.gems, cost)<0?'disabled':'')+'><b>'+(maxed?'MAX':format(cost)+' ◆')+'</b><small>'+(maxed?'OWNED':'BUY')+'</small></button></article>';
    }).join(''));
    const balance=$('#gem-shop-balance'); if(balance)balance.textContent=format(state.gems||0);
  };
  const renderCoreUpgrades = () => {
    const state = getState();
    const balance = $('#core-balance');
    const target = $('#core-upgrades');
    if (balance) balance.textContent = format(state.cores || 0)+' CORES';
    if (!target) return;
    writeMarkup(target, coreUpgrades.map(item => {
      const key = item.effect === 'tap' ? 'permanentClickLevel' : item.effect === 'income' ? 'permanentIncomeLevel' : 'permanentDiscountLevel';
      const level = Math.max(0, Number(state[key]) || 0);
      const cost = coreUpgradeCost(item, level);
      const maxed = level >= item.maxLevel;
      const affordable = Number.isFinite(cost) && Number.isFinite(state.cores) && state.cores >= cost;
      const upgradeIcon = item.effect === 'tap' ? 'mouse-pointer-click' : item.effect === 'income' ? 'zap' : 'scan-search';
      return '<article class="generator-card core-upgrade-card"><div class="generator-icon">'+icon(upgradeIcon,22)+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>LEVEL · '+level+' / '+item.maxLevel+'</span></div><button class="buy-button" data-core="'+item.id+'" '+(maxed || !affordable ? 'disabled' : '')+'><b>'+(maxed ? 'MAX' : format(cost)+' CORES')+'</b><small>'+(maxed ? 'FULLY UPGRADED' : 'UPGRADE')+'</small></button></article>';
    }).join(''));
  };
  return { renderGenerators, renderGemShop, renderCoreUpgrades };
}

import { compareCurrency } from '../core/bigint-currency.js';
import { WORLDS } from '../core/worlds.js';
// Shop and production catalog renderers. Game state and actions remain owned by main.js.
export function createShopRenderers({
  $, getState, format, formatRate, generatorCost, generatorUpgradeCost, gemShopCost, coreUpgradeCost,
  icon, generators, generatorArt, gemShopItems, coreUpgrades, baseUrl, getGeneratorPurchasePreview, getProductionBreakdown, renderMarkup,
  t = value => value
}) {
  const writeMarkup = (target, markup) => { if (renderMarkup) renderMarkup(target, markup); else target.innerHTML = markup; };
  const validCost = cost => typeof cost === 'bigint' ? cost >= 0n : Number.isSafeInteger(cost) && cost >= 0;
  const renderGenerators = (target, limit = Infinity) => {
    const state = getState();
    const world = WORLDS.find(item => item.id === state.worldState?.activeWorldId) || WORLDS[0];
    writeMarkup(target, generators.slice(0, limit).map((item, index) => {
      const owned = state.generatorCounts[index] || 0, cost = generatorCost(index, owned, state);
      const hasValidCost = validCost(cost);
      const shopTarget = target.id === 'shop-generators';
      const quantityTarget = shopTarget || target.id === 'home-generators';
      const selectedQuantity = state.purchaseQuantity === 'MAX' ? 'MAX' : Math.max(1, Number(state.purchaseQuantity) || 1);
      let purchaseCost = 0n, purchaseCount = 0;
      const wallet = BigInt(String(state.points || 0));
      const wanted = quantityTarget ? (selectedQuantity === 'MAX' ? 10000 : selectedQuantity) : 1;
      while (purchaseCount < wanted) {
        const nextCost = generatorCost(index, owned + purchaseCount, state);
        if (!validCost(nextCost)) break;
        const next = BigInt(nextCost);
        if (purchaseCost + next > wallet) break;
        purchaseCost += next; purchaseCount++;
      }
      const runningRate = getProductionBreakdown?.(state).find(row => row.id === item.id)?.rateScaled || '0';
      const runningRateLabel = formatRate(runningRate, true) + '/s';
      // Keep the projection visible even when the next purchase is unaffordable.
      // The money-only refresh intentionally leaves this preview untouched; a full
      // card render recalculates it from the latest production and ownership.
      const previewQuantity = purchaseCount > 0 ? purchaseCount : 1;
      const purchasePreview = getGeneratorPurchasePreview?.(state, index, previewQuantity, { previewUnaffordable: true });
      const impactMarkup = purchasePreview?.projectedRateScaled !== undefined
        ? '<span class="generator-impact-preview">'+formatRate(runningRate, true)+'/s → '+formatRate(purchasePreview.projectedRateScaled, true)+'/s<small>+'+formatRate(purchasePreview.gainRateScaled || '0', true)+'/s'+(purchasePreview.percent !== null ? ' · +'+purchasePreview.percent+'%' : '')+'</small></span>'
        : '';
      const upgradeLevel = Math.max(0, Number(state.generatorUpgradeLevels?.[index]) || 0);
      const upgradeCost = generatorUpgradeCost(index, upgradeLevel, state);
      const upgradeRate = Math.pow(1.65, upgradeLevel);
      const purchaseAffordable = purchaseCount > 0 && purchaseCost <= wallet;
      // Keep the next unit's price visible even when the wallet cannot afford it.
      // When at least one unit is affordable, show the actual batch total instead.
      const displayPurchaseCost = purchaseCount > 0 ? purchaseCost.toString() : (hasValidCost ? String(cost) : null);
      const purchaseLabel = displayPurchaseCost === null ? t('UNAVAILABLE') : format(displayPurchaseCost) + ' ' + world.shortCurrency;
      const purchaseActionLabel = selectedQuantity === 'MAX' ? 'MAX' : '×' + purchaseCount;
      const upgradeMaxed = upgradeLevel >= 100;
      const hasValidUpgradeCost = validCost(upgradeCost);
      const upgradeAffordable = owned >= 1 && hasValidUpgradeCost && compareCurrency(state.points, upgradeCost) >= 0;
      const upgradeLabel = upgradeMaxed ? 'MAX' : hasValidUpgradeCost ? format(upgradeCost) + ' ' + world.shortCurrency : t('UNAVAILABLE');
      const upgradeMarkup = '<div class="generator-upgrade-row"><span>RATE ×'+upgradeRate.toFixed(2)+'</span><button class="buy-button generator-upgrade-button" data-generator-upgrade="'+index+'" '+(!upgradeAffordable?'disabled':'')+'><b>'+upgradeLabel+'</b><small>BOOST ×1.65</small></button></div>';
      const art = generatorArt[item.id];
      const vector = baseUrl + 'assets/generators/' + art + '.svg';
      const raster = baseUrl + 'assets/generators/' + art + '.png';
      const visual = art
        ? '<picture class="generator-art"><source type="image/svg+xml" srcset="'+vector+'"><img src="'+raster+'" alt="" loading="lazy" decoding="async"></picture>'
        : icon(item.icon,22);
      if (target.id === 'home-generators') {
        return '<article class="generator-card home-generator-card"><div class="home-generator-top"><div class="generator-icon home-generator-icon">'+visual+'</div><span class="home-generator-tag">GENERATOR</span></div><div class="generator-copy home-generator-copy"><strong>'+item.name+'</strong><span class="home-generator-stats"><span>Owned '+owned+'</span><span>Running '+runningRateLabel+'</span></span>'+impactMarkup+'</div><button class="buy-button home-generator-buy" data-buy="'+index+'" data-buy-quantity="'+selectedQuantity+'" aria-label="Buy '+purchaseCount+' '+item.name+'" '+(!purchaseAffordable?'disabled':'')+'><b>'+purchaseLabel+'</b><small>BUY '+purchaseActionLabel+'</small></button></article>';
      }
      return '<article class="generator-card"><div class="generator-icon">'+visual+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>OWNED · '+owned+' · RUNNING '+runningRateLabel+'</span>'+impactMarkup+upgradeMarkup+'</div><button class="buy-button" data-buy="'+index+'" data-buy-quantity="'+(quantityTarget?selectedQuantity:1)+'" '+(!purchaseAffordable?'disabled':'')+'><b>'+(quantityTarget?purchaseLabel:(validCost?format(cost)+' '+world.shortCurrency:'UNAVAILABLE'))+'</b><small>'+(quantityTarget?'BUY ×'+purchaseCount:'BUY')+'</small></button></article>';
    }).join(''));
  };
  // Refresh mounted shop cards at most once per second. Navigation can force an
  // immediate pass so newly opened screens never show stale affordability.
  let lastGeneratorMoneyRefresh = 0;
  const updateGeneratorMoney = (force = false) => {
    const now = Date.now();
    if (!force && now - lastGeneratorMoneyRefresh < 1000) return;
    lastGeneratorMoneyRefresh = now;
    const state = getState();
    const world = WORLDS.find(item => item.id === state.worldState?.activeWorldId) || WORLDS[0];
    const wallet = BigInt(String(state.points || 0));
    const productionRows = getProductionBreakdown?.(state) || [];
    for (const target of [$('#home-generators'), $('#shop-generators')]) {
      if (!target) continue;
      target.querySelectorAll('[data-buy]').forEach(button => {
        const index = Number(button.dataset.buy);
        const item = generators[index];
        if (!item) return;
        const owned = Number(state.generatorCounts?.[index]) || 0;
        const selected = button.dataset.buyQuantity === 'MAX' ? 'MAX' : Math.max(1, Number(button.dataset.buyQuantity) || 1);
        const nextCost = generatorCost(index, owned, state);
        const validNextCost = validCost(nextCost);
        let total = 0n;
        let count = 0;
        if (selected === 'MAX') {
          // MAX affordability is a quick next-unit check. The actual purchase
          // computes the full affordable batch on demand, not every refresh.
          if (validNextCost && BigInt(nextCost) <= wallet) { total = BigInt(nextCost); count = 1; }
        } else {
          while (count < selected) {
            const batchCost = generatorCost(index, owned + count, state);
            if (!validCost(batchCost)) break;
            const next = BigInt(batchCost);
            if (total + next > wallet) break;
            total += next;
            count++;
          }
        }
        const shownCost = count > 0 ? total.toString() : (validNextCost ? String(nextCost) : null);
        const price = button.querySelector('b');
        const action = button.querySelector('small');
        if (price) price.textContent = shownCost === null ? t('UNAVAILABLE') : (selected === 'MAX' ? 'FROM ' : '') + format(shownCost) + ' ' + world.shortCurrency;
        if (action) action.textContent = target.id === 'home-generators'
          ? 'BUY ' + (selected === 'MAX' ? 'MAX' : '×' + count)
          : 'BUY ' + (selected === 'MAX' ? 'MAX' : '×' + count);
        button.disabled = count < 1;
        button.setAttribute('aria-label', 'Buy ' + (selected === 'MAX' ? 'maximum available ' : count + ' ') + item.name);
        const card = button.closest('.generator-card');
        const rate = productionRows.find(row => row.id === item.id)?.rateScaled || '0';
        const rateLabel = formatRate(rate, true) + '/s';
        const homeStats = card?.querySelectorAll('.home-generator-stats span');
        if (homeStats?.[0]) homeStats[0].textContent = 'Owned ' + owned;
        if (homeStats?.[1]) homeStats[1].textContent = 'Running ' + rateLabel;
        const copyStats = card?.querySelector('.generator-copy > span');
        if (copyStats && target.id !== 'home-generators') copyStats.textContent = 'OWNED · '+owned+' · RUNNING '+rateLabel;
        // The before → after production preview is stateful too: generator
        // purchases and upgrades both change its baseline and projected result.
        const previewQuantity = count > 0 ? count : 1;
        const purchasePreview = getGeneratorPurchasePreview?.(state, index, previewQuantity, { previewUnaffordable: true });
        let impact = card?.querySelector('.generator-impact-preview');
        if (purchasePreview?.projectedRateScaled !== undefined && card) {
          if (!impact) {
            impact = target.ownerDocument.createElement('span');
            impact.className = 'generator-impact-preview';
            (card.querySelector('.generator-copy') || card).append(impact);
          }
          impact.textContent = formatRate(rate, true) + '/s → ' + formatRate(purchasePreview.projectedRateScaled, true) + '/s';
          let detail = impact.querySelector('small');
          if (!detail) {
            detail = target.ownerDocument.createElement('small');
            impact.append(detail);
          }
          detail.textContent = '+' + formatRate(purchasePreview.gainRateScaled || '0', true) + '/s' +
            (purchasePreview.percent !== null ? ' · +' + purchasePreview.percent + '%' : '');
        } else {
          impact?.remove();
        }
      });
      target.querySelectorAll('[data-generator-upgrade]').forEach(button => {
        const index = Number(button.dataset.generatorUpgrade);
        const owned = Number(state.generatorCounts?.[index]) || 0;
        const level = Math.max(0, Number(state.generatorUpgradeLevels?.[index]) || 0);
        const cost = generatorUpgradeCost(index, level, state);
        const hasValidUpgradeCost = validCost(cost);
        const price = button.querySelector('b');
        const rateLabel = button.closest('.generator-copy')?.querySelector('.generator-upgrade-row > span');
        const maxed = level >= 100;
        if (rateLabel) rateLabel.textContent = 'RATE ×' + Math.pow(1.65, level).toFixed(2);
        const affordable = owned >= 1 && hasValidUpgradeCost && compareCurrency(state.points, cost) >= 0;
        if (price) price.textContent = maxed ? 'MAX' : hasValidUpgradeCost ? format(cost) + ' ' + world.shortCurrency : t('UNAVAILABLE');
        button.disabled = !affordable;
      });
    }
  };
  const renderGemShop = () => {
    const state = getState();
    const target=$('#gem-shop-items'); if(!target)return;
    writeMarkup(target,gemShopItems.map(item=>{
      const level=Math.max(0,Math.floor(Number(state.gemUpgrades?.[item.effect])||0));
      const maxed=level>=item.maxLevel, cost=gemShopCost(item,level);
      const affordable = !maxed && compareCurrency(state.gems, cost) >= 0;
      return '<article class="generator-card gem-shop-card"><div class="generator-icon gem-shop-icon">'+icon(item.icon,22)+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>LEVEL · '+level+' / '+item.maxLevel+'</span></div><button class="buy-button gem-buy-button" data-gem-buy="'+item.id+'" '+(!affordable?'disabled':'')+'><b>'+(maxed?'MAX':Number.isFinite(cost)&&cost>=0?format(cost)+' ◆':t('UNAVAILABLE'))+'</b><small>'+(maxed?'OWNED':'BUY')+'</small></button></article>';
    }).join(''));
    const balance=$('#gem-shop-balance'); if(balance)balance.textContent=format(state.gems||0);
  };
  const renderCoreUpgrades = () => {
    const state = getState();
    const balance = $('#core-balance');
    const target = $('#core-upgrades');
    if (balance) balance.textContent = format(state.cores || 0)+' CORES';
    if (!target) return;
    // Keep mounted core-upgrade cards stable; only their changing labels and
    // purchase state should update after a purchase or wallet change.
    if (target.querySelector('[data-core]')) {
      coreUpgrades.forEach(item => {
        const button = target.querySelector('[data-core="'+item.id+'"]');
        if (!button) return;
        const key = item.effect === 'tap' ? 'permanentClickLevel' : item.effect === 'income' ? 'permanentIncomeLevel' : 'permanentDiscountLevel';
        const level = Math.max(0, Number(state[key]) || 0);
        const cost = coreUpgradeCost(item, level);
        const maxed = level >= item.maxLevel;
        const affordable = !maxed && Number.isFinite(cost) && Number.isFinite(state.cores) && state.cores >= cost;
        const levelLabel = button.closest('.core-upgrade-card')?.querySelector('.generator-copy span');
        if (levelLabel) levelLabel.textContent = 'LEVEL · ' + level + ' / ' + item.maxLevel;
        const price = button.querySelector('b');
        const action = button.querySelector('small');
        if (price) price.textContent = maxed ? 'MAX' : Number.isFinite(cost) && cost >= 0 ? format(cost)+' CORES' : t('UNAVAILABLE');
        if (action) action.textContent = maxed ? 'FULLY UPGRADED' : 'UPGRADE';
        button.disabled = !affordable;
      });
      return;
    }
    writeMarkup(target, coreUpgrades.map(item => {
      const key = item.effect === 'tap' ? 'permanentClickLevel' : item.effect === 'income' ? 'permanentIncomeLevel' : 'permanentDiscountLevel';
      const level = Math.max(0, Number(state[key]) || 0);
      const cost = coreUpgradeCost(item, level);
      const maxed = level >= item.maxLevel;
      const affordable = !maxed && Number.isFinite(cost) && Number.isFinite(state.cores) && state.cores >= cost;
      const upgradeIcon = item.effect === 'tap' ? 'mouse-pointer-click' : item.effect === 'income' ? 'zap' : 'scan-search';
      return '<article class="generator-card core-upgrade-card"><div class="generator-icon">'+icon(upgradeIcon,22)+'</div><div class="generator-copy"><strong>'+item.name+'</strong><small>'+item.description+'</small><span>LEVEL · '+level+' / '+item.maxLevel+'</span></div><button class="buy-button" data-core="'+item.id+'" '+(!affordable ? 'disabled' : '')+'><b>'+(maxed ? 'MAX' : Number.isFinite(cost)&&cost>=0 ? format(cost)+' CORES' : t('UNAVAILABLE'))+'</b><small>'+(maxed ? 'FULLY UPGRADED' : 'UPGRADE')+'</small></button></article>';
    }).join(''));
  };
  return { renderGenerators, updateGeneratorMoney, renderGemShop, renderCoreUpgrades };
}

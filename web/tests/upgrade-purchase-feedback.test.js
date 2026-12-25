import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('unaffordable upgrade buttons stay disabled while displaying their purchase price', async () => {
  const shop = await read('../src/ui/shop-renderers.js');
  const renderer = await read('../src/ui/game-renderer.js');
  const main = await read('../src/main.js');

  assert.ok(shop.includes("upgradeMaxed ? 'MAX' : hasValidUpgradeCost ? format(upgradeCost) + ' ' + world.shortCurrency : t('UNAVAILABLE')"));
  assert.ok(shop.includes("const validCost = cost => typeof cost === 'bigint' ? cost >= 0n : Number.isSafeInteger(cost) && cost >= 0;"));
  assert.ok(shop.includes("Number.isFinite(cost)&&cost>=0?format(cost)+' ◆':t('UNAVAILABLE')"));
  assert.ok(shop.includes("Number.isFinite(cost)&&cost>=0 ? format(cost)+' CORES' : t('UNAVAILABLE')"));
  assert.ok(shop.includes("price.textContent = maxed ? 'MAX' : hasValidUpgradeCost ? format(cost) + ' ' + world.shortCurrency : t('UNAVAILABLE')"));
  assert.ok(shop.includes("const shownCost = count > 0 ? total.toString() : (validNextCost ? String(nextCost) : null);"));
  assert.ok(renderer.includes("price.textContent=state.upgradeCost!==Infinity&&state.upgradeCost!==null&&state.upgradeCost!==undefined?format(state.upgradeCost)+' '+world.shortCurrency:t('UNAVAILABLE')"));
  assert.ok(renderer.includes("price.textContent=maxed?'MAX':Number.isFinite(cost)&&cost>=0?format(cost)+' ◆':t('UNAVAILABLE')"));
  assert.ok(renderer.includes("price.textContent=maxed?'MAX':Number.isFinite(cost)&&cost>=0?format(cost)+' CORES':t('UNAVAILABLE')"));
  assert.ok(main.includes('renderMarkup, t\n});'));

  const localeFiles = (await readdir(new URL('../src/locales/', import.meta.url))).filter(name => name.endsWith('.json'));
  assert.equal(localeFiles.length, 23);
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    assert.ok(locale.UNAVAILABLE, file + ': missing localized UNAVAILABLE');
  }
});

test('Double tap strength uses the accelerating capped upgrade purchase tone', async () => {
  const audio = await read('../src/ui/audio.js');
  const gameplay = await read('../src/interactions/gameplay.js');

  // Pointer/hold purchases and keyboard click fallback must both sound the tap upgrade.
  assert.ok(gameplay.includes("action.type === 'generator-buy' || action.type === 'generator' || action.type === 'tap'"));
  assert.ok(gameplay.includes("action.type === 'generator-buy' ? 'generator-buy' : 'upgrade-buy'"));
  assert.ok(gameplay.includes("if (buyTapUpgrade(getState())) { playPurchaseTone?.('upgrade-buy')"));

  // Double taps accelerate through a bounded streak, while hold duration can reach the same cap.
  assert.ok(audio.includes('Math.min(5, rhythm.streak + 1)'));
  assert.ok(audio.includes('const rhythmProgress = rhythm.streak / 5'));
  assert.ok(audio.includes('const combinedProgress = Math.min(1, Math.max(0, progress, rhythmProgress))'));
  assert.ok(audio.includes('const pitch = base * (1 + combinedProgress * (isUpgrade ? 0.9 : 1.05))'));

  // The [+] generator purchase remains audibly distinct from upgrades.
  assert.ok(audio.includes('const base = isUpgrade ? 740 : 523.25'));
  assert.ok(audio.includes("oscillator.type = isUpgrade ? 'triangle' : 'square'"));
});

test('[+] generator tone glides through real oscillator frequencies without changing its gain', async () => {
  const audio = await read('../src/ui/audio.js');
  assert.ok(audio.includes('oscillator.frequency.setValueAtTime(base, start)'));
  assert.ok(audio.includes('oscillator.frequency.exponentialRampToValueAtTime(pitch, start + duration * 0.78)'));
  assert.ok(audio.includes('oscillator.frequency.exponentialRampToValueAtTime(pitch * (isUpgrade ? 1.08 : 1.045), start + duration)'));
  assert.ok(audio.includes('(isUpgrade ? 0.012 : 0.008) * volume'));
  assert.ok(audio.includes('const base = isUpgrade ? 740 : 523.25'));
  assert.ok(audio.includes("oscillator.type = isUpgrade ? 'triangle' : 'square'"));
});

test('tap upgrade card updates in place instead of remounting on every render', async () => {
  const renderer = await read('../src/ui/game-renderer.js');
  assert.ok(renderer.includes('function updateTapUpgradeCard(state, world)'));
  assert.ok(renderer.includes("let button = target.querySelector('#buy-tap')"));
  assert.ok(renderer.includes("if (!button) {"));
  assert.ok(renderer.includes("updateTapUpgradeCard(state, world);"));
  assert.ok(!renderer.includes("$('#tap-upgrade').innerHTML ="));
});

test('core upgrade cards update their mounted labels and purchase state in place', async () => {
  const shop = await read('../src/ui/shop-renderers.js');
  assert.ok(shop.includes("if (target.querySelector('[data-core]'))"));
  assert.ok(shop.includes("button.closest('.core-upgrade-card')?.querySelector('.generator-copy span')"));
  assert.ok(shop.includes("if (price) price.textContent = maxed ? 'MAX' : Number.isFinite(cost) && cost >= 0 ? format(cost)+' CORES' : t('UNAVAILABLE');"));
  assert.ok(shop.includes("button.disabled = !affordable;"));
});

test('generator cards refresh lightweight affordability at one-second intervals and on shop entry', async () => {
  const shop = await read('../src/ui/shop-renderers.js');
  const main = await read('../src/main.js');
  assert.ok(shop.includes('now - lastGeneratorMoneyRefresh < 1000'));
  assert.ok(shop.includes('const updateGeneratorMoney = (force = false)'));
  assert.ok(main.includes("if (next === 'shop')"));
  assert.ok(main.includes('renderLive(true)'));
  assert.ok(main.includes("if (!$('#shop-generators')?.querySelector('[data-buy]'))"));
});

test('MAX generator refresh checks only the next unit instead of recalculating the full batch', async () => {
  const shop = await read('../src/ui/shop-renderers.js');
  const updater = shop.slice(shop.indexOf('const updateGeneratorMoney'), shop.indexOf('const renderGemShop'));
  assert.ok(updater.includes("if (selected === 'MAX')"));
  assert.ok(updater.includes('maximum available '));
  assert.ok(updater.includes("'FROM '"));
  assert.ok(!updater.includes('selected === \'MAX\' ? 10000'));
});

test('generator upgrade purchases refresh the mounted card instead of rebuilding the shop', async () => {
  const gameplay = await read('../src/interactions/gameplay.js');
  const main = await read('../src/main.js');
  const renderer = await read('../src/ui/game-renderer.js');
  assert.ok(gameplay.includes("if (action.type === 'generator') renderLive?.(true);"));
  assert.ok(gameplay.includes("playPurchaseTone?.('upgrade-buy'); renderLive?.(true); persist();"));
  assert.ok(main.includes('render, renderLive, schedulePersist'));
  assert.ok(renderer.includes('function renderLive(forceShopRefresh = false)'));
  assert.ok(renderer.includes('updateGeneratorMoney?.(forceShopRefresh);'));
});


test('opening the upgrades page refreshes every mounted purchase state from the latest game state', async () => {
  const main = await read('../src/main.js');
  const renderer = await read('../src/ui/game-renderer.js');
  const navigation = main.slice(main.indexOf('function setPage(next'), main.indexOf('function renderCurrencyStore'));
  const liveRefresh = renderer.slice(renderer.indexOf('function renderLive'), renderer.indexOf('return { render, renderLive }'));

  assert.ok(navigation.includes("if (next === 'shop')"));
  assert.ok(navigation.includes('renderCoreUpgrades();'));
  assert.ok(navigation.includes('renderLive(true);'));
  assert.ok(liveRefresh.includes('updateGeneratorMoney?.(forceShopRefresh);'));
  assert.ok(liveRefresh.includes("document.querySelectorAll('[data-gem-buy]')"));
  assert.ok(liveRefresh.includes("const tap=$('#buy-tap')"));
  assert.ok(liveRefresh.includes("const prestigeButton=$('#prestige')"));
  assert.ok(liveRefresh.includes("document.querySelectorAll('[data-core]')"));
});


test('the Shop refreshes mounted upgrade affordability every five seconds while visible', async () => {
  const main = await read('../src/main.js');
  assert.ok(main.includes("currentPage !== 'shop'"));
  assert.ok(main.includes('if (document.hidden || currentPage !== \'shop\') return;'));
  assert.ok(main.includes('renderLive(true);'));
  assert.ok(main.includes('}, 5000);'));
});

test('Double tap strength shows the current world currency earned per tap', async () => {
  const renderer = await read('../src/ui/game-renderer.js');
  assert.ok(renderer.includes('function getTapOutputScaled(state)'));
  assert.ok(renderer.includes('class="tap-upgrade-rate"'));
  assert.ok(renderer.includes("' ' + world.shortCurrency + '/tap'"));
  assert.ok(renderer.includes('updateTapUpgradeCard(state, world);'));
});

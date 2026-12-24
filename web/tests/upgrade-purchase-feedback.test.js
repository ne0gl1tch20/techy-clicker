import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('unaffordable upgrade cards show localized UNAVAILABLE instead of their price', async () => {
  const shop = await read('../src/ui/shop-renderers.js');
  const renderer = await read('../src/ui/game-renderer.js');
  const main = await read('../src/main.js');

  assert.ok(shop.includes("upgradeMaxed ? 'MAX' : upgradeAffordable ? format(upgradeCost) + ' ' + world.shortCurrency : t('UNAVAILABLE')"));
  assert.ok(shop.includes("affordable ? format(cost) + ' ◆' : t('UNAVAILABLE')"));
  assert.ok(shop.includes("affordable ? format(cost)+' CORES' : t('UNAVAILABLE')"));
  assert.ok(shop.includes("price.textContent = maxed ? 'MAX' : affordable ? format(cost) + ' ' + world.shortCurrency : t('UNAVAILABLE')"));
  assert.ok(renderer.includes("price.textContent=affordable?format(state.upgradeCost)+' '+world.shortCurrency:t('UNAVAILABLE')"));
  assert.ok(renderer.includes("price.textContent=maxed?'MAX':affordable?format(cost)+' ◆':t('UNAVAILABLE')"));
  assert.ok(renderer.includes("price.textContent=maxed?'MAX':affordable?format(cost)+' CORES':t('UNAVAILABLE')"));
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

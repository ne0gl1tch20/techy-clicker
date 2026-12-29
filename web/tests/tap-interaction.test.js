import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const tap = await readFile(new URL('../src/interactions/tap.js', import.meta.url), 'utf8');
const requireGameplay = await readFile(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
const animations = await readFile(new URL('../src/ui/animations.js', import.meta.url), 'utf8');
const interactionStyles = await readFile(new URL('../src/styles/02-interactions.css', import.meta.url), 'utf8');
const foundationStyles = await readFile(new URL('../src/styles/01-foundation.css', import.meta.url), 'utf8');

test('tap-to-generate hitbox is centered directly inside the Pixi stage', () => {
  assert.match(foundationStyles, /\.tap-hit\{[^}]*position:absolute[^}]*inset:0[^}]*margin:auto[^}]*width:142px[^}]*height:142px[^}]*translate:0 6px/);
});

test('primary tap button behavior is isolated and keeps pointer feedback', () => {
  assert.ok(main.includes("import { bindTapInteraction } from './interactions/tap.js'"));
  assert.ok(main.includes('bindTapInteraction({ $, doTap })'));
  assert.ok(tap.includes("addEventListener('pointerdown'"));
  assert.ok(tap.includes("'pointercancel'"));
  assert.ok(tap.includes("addEventListener('click'"));
});

test('pointer-down triggers the first tap immediately without double-counting click', () => {
  assert.ok(tap.includes('// The first tap happens on pointer-down, with no hold timer or artificial delay.'));
  assert.ok(tap.includes('doTap(0);'));
  assert.ok(tap.includes('if (event.detail > 0)'));
});

test('tap handling paints the HUD immediately and batches persistence', () => {
  assert.ok(main.includes('function doTap(tapSoundProgress = 0)'));
  assert.match(main, /if \(unlocked\.length\) render\(\);\s*else renderLive\(\);/);
  assert.match(main, /schedulePersist\(\);/);
  assert.doesNotMatch(main, /render\(\);persist\(\);/);
  assert.match(main, /requestAnimationFrame\(\(\) => button\.classList\.add\('pressed'\)\)/);
  assert.doesNotMatch(main, /void button\.offsetWidth/);
});

test('hold-to-repeat smoothly accelerates from normal to rapid and stops on release', () => {
  assert.ok(tap.includes('FIRST_REPEAT_DELAY_MS = 220'));
  assert.ok(tap.includes('START_REPEAT_INTERVAL_MS = 150'));
  assert.ok(tap.includes('MIN_REPEAT_INTERVAL_MS = 32'));
  assert.ok(tap.includes('ACCELERATION_DURATION_MS = 1400'));
  assert.ok(tap.includes('easedProgress'));
  assert.ok(tap.includes('scheduleRepeat(interval)'));
  assert.ok(tap.includes("addEventListener('pointerup'"));
  assert.ok(tap.includes("'lostpointercapture'"));
  assert.ok(tap.includes('clearTimeout(repeatTimer)'));
});


test('upgrade buttons support immediate hold-to-buy with accelerated repeats and debounced saves', () => {
  const gameplay = requireGameplay;
  assert.ok(gameplay.includes("addEventListener('pointerdown'"));
  assert.ok(gameplay.includes("closest?.('[data-buy], [data-generator-upgrade], [data-gem-buy], [data-core], #buy-tap')"));
  assert.ok(gameplay.includes("type: 'generator-buy', id: Number(button.dataset.buy), quantity: button.dataset.buyQuantity || 1"));
  assert.ok(gameplay.includes("recordObjectiveProgress(state, 'generators', boughtCount)"));
  assert.ok(gameplay.includes("suppressedUpgradeClick.type === 'generator-buy'"));
  assert.ok(gameplay.includes('scheduleUpgradeRepeat'));
  assert.ok(gameplay.includes('FIRST_UPGRADE_REPEAT_DELAY_MS = 220'));
  assert.ok(gameplay.includes('START_UPGRADE_REPEAT_INTERVAL_MS = 150'));
  assert.ok(gameplay.includes('MIN_UPGRADE_REPEAT_INTERVAL_MS = 32'));
  assert.ok(gameplay.includes('UPGRADE_ACCELERATION_DURATION_MS = 1400'));
  assert.ok(gameplay.includes('progress * progress * (3 - 2 * progress)'));
  assert.ok(gameplay.includes('scheduleUpgradeRepeat(FIRST_UPGRADE_REPEAT_DELAY_MS)'));
  assert.ok(gameplay.includes('setSelectionLock(true)'));
  assert.ok(gameplay.includes("style.userSelect = 'none'"));
  assert.ok(gameplay.includes('setPointerCapture(event.pointerId)'));
  assert.ok(gameplay.includes("addEventListener('pointerup', stopUpgradeHold, true)"));
  assert.ok(gameplay.includes("addEventListener('pointercancel', stopUpgradeHold, true)"));
  assert.ok(gameplay.includes('schedulePersist(300)'));
  assert.ok(gameplay.includes("if (action.type === 'generator' || action.type === 'generator-buy') renderLive?.(true);"));
  assert.ok(gameplay.includes('if (!purchaseUpgradeAction(action)) {'));
  assert.ok(gameplay.includes('suppressedUpgradeClick'));
  assert.ok(gameplay.includes('Date.now() + 60000'));
});

test('primary generate tap sound rises in pitch during rapid taps and holds', async () => {
  const audio = await readFile(new URL('../src/ui/audio.js', import.meta.url), 'utf8');
  assert.ok(audio.includes('function playTapSfx(progress = 0)'));
  assert.ok(audio.includes('const pitchProgress = Math.max(holdProgress, rhythmProgress)'));
  assert.ok(audio.includes('Math.pow(2, pitchProgress * 1.5)'));
  assert.ok(audio.includes("oscillator.type = 'triangle'"));
  assert.ok(audio.includes('tapToneRhythm.streak / 6'));
});


test('purchase tone is exposed from the soundscape before gameplay startup', () => {
  assert.match(main, /const \{[^}]*playPurchaseTone[^}]*\} = createUISoundscape\(\)/);
  assert.match(main, /playPurchaseTone\n\}\);/);
});

test('generator and upgrade purchases use distinct tones that rise during holds', async () => {
  const audio = await readFile(new URL('../src/ui/audio.js', import.meta.url), 'utf8');
  const gameplay = await readFile(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
  assert.match(audio, /function playPurchaseTone/);
  assert.ok(audio.includes('const base = isUpgrade ? 740 : 523.25'));
  assert.ok(audio.includes('Math.min(5, rhythm.streak + 1)'));
  assert.match(gameplay, /playPurchaseTone\?\.\(action\.type === 'generator-buy' \? 'generator-buy' : 'upgrade-buy', progress\)/);
  assert.match(gameplay, /const progress = Math\.min\(1, Math\.max\(0, \(window\.performance\.now\(\) - upgradeHoldStartedAt\) \/ 1400\)\)/);
  assert.match(gameplay, /playPurchaseTone\?\.\('generator-buy'\)/);
  assert.match(gameplay, /playPurchaseTone\?\.\('upgrade-buy'\)/);
});

test('[+] generator tap uses the pitch-changing purchase tone immediately', async () => {
  const audio = await readFile(new URL('../src/ui/audio.js', import.meta.url), 'utf8');
  const gameplay = requireGameplay;
  assert.match(gameplay, /if \(!purchaseUpgradeAction\(action\)\) \{/);
  assert.match(gameplay, /if \(action\.type === 'generator-buy' \|\| action\.type === 'generator' \|\| action\.type === 'tap'\)[\s\S]*?playPurchaseTone\?\.\(action\.type === 'generator-buy' \? 'generator-buy' : 'upgrade-buy', progress\)/);
  assert.match(gameplay, /if \(button\.hasAttribute\('data-buy'\)\) action = \{ type: 'generator-buy'/);
  assert.match(audio, /target\.matches\('\[data-buy\], \[data-generator-upgrade\]'\)\) return/);
});

test('rapid double taps strengthen purchase pitch without increasing volume', async () => {
  const audio = await readFile(new URL('../src/ui/audio.js', import.meta.url), 'utf8');
  assert.ok(audio.includes('now - rhythm.lastAt <= 480'));
  assert.match(audio, /Math\.min\(5, rhythm\.streak \+ 1\)/);
  assert.ok(audio.includes('const rhythmProgress = rhythm.streak / 5'));
  assert.ok(audio.includes('const combinedProgress = Math.min(1, Math.max(0, progress, rhythmProgress))'));
  assert.match(audio, /envelope\.gain\.linearRampToValueAtTime\(\(isUpgrade \? 0\.012 : 0\.0055\) \* volume/);
});

test('[+] generator purchase has a unique bright tone separate from upgrades', async () => {
  const audio = await readFile(new URL('../src/ui/audio.js', import.meta.url), 'utf8');
  assert.ok(audio.includes('const base = isUpgrade ? 740 : 523.25'));
  assert.match(audio, /oscillator\.type = isUpgrade \? 'triangle' : 'square'/);
  assert.ok(audio.includes('isUpgrade ? 0.9 : 1.05'));
});


test('primary generate tap gain is quieter while retaining its dedicated audible envelope', async () => {
  const audio = await readFile(new URL('../src/ui/audio.js', import.meta.url), 'utf8');
  assert.ok(audio.includes('envelope.gain.linearRampToValueAtTime(0.0065 * volume * 10, start + 0.008)'));
  assert.doesNotMatch(audio, /linearRampToValueAtTime\(0\.012 \* volume \* 10/);
});

test('tap particles are emitted as bounded Pixi display objects and respect motion settings', async () => {
  const stage = await readFile(new URL('../src/ui/stage-controller.js', import.meta.url), 'utf8');
  assert.ok(stage.includes('function emitTapParticles()'));
  assert.ok(stage.includes('new Graphics().circle(0, 0, size).fill'));
  assert.ok(stage.includes('settings.reducedMotion || settings.particles === false'));
  assert.ok(stage.includes('while (tapBurstNodes.length > 50)'));
  assert.ok(main.includes('stageController.emitTapParticles();'));
  assert.doesNotMatch(main, /showTapParticles\(\)/);
});

test('confirmation, update and other dialogs receive entrance motion with reduced-motion overrides', async () => {
  const styles = await readFile(new URL('../src/styles/02-interactions.css', import.meta.url), 'utf8');
  assert.match(styles, /\.prestige-confirm-backdrop:not\(\.hidden\)/);
  assert.match(styles, /\.resource-update-backdrop/);
  assert.match(styles, /\.resource-update-card/);
  assert.match(styles, /\.rank-up-backdrop:not\(\.hidden\)/);
  assert.match(styles, /\.nimmy-tutorial-dialog/);
  assert.match(styles, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.resource-update-card[\s\S]*?animation: none !important/);
  assert.match(styles, /\.reduced-motion \.resource-update-card[\s\S]*?animation: none !important/);
});


test('delegated click feedback covers button-like controls and respects reduced motion', () => {
  assert.match(animations, /button:not\(:disabled\),\[role="button"\],\[data-clickable\],a\[href\]/);
  assert.match(animations, /event\.isTrusted/);
  assert.match(animations, /settings\.reducedMotion/);
  assert.match(animations, /ui-click-feedback/);
  assert.match(interactionStyles, /@keyframes ui-click-feedback/);
  assert.match(interactionStyles, /prefers-reduced-motion: reduce/);
});


test('reduced motion keeps tap gain feedback visible as a static label', () => {
  assert.match(animations, /function showTapFeedback\(amount\) \{\s*if \(!amount\) return;/);
  assert.ok(animations.includes("node.classList.add('tap-feedback-static')"));
  assert.ok(animations.includes("setTimeout(() => node.remove(), reducedMotion ? 1400 : 1200)"));
  assert.match(interactionStyles, /\.tap-feedback-static\{[^}]*opacity:1!important[^}]*transform:translateX\(-50%\)!important/);
  assert.match(interactionStyles, /\.reduced-motion \.tap-feedback-layer\{display:block!important\}/);
  assert.doesNotMatch(interactionStyles, /\.reduced-motion \.tap-feedback-layer,[\s\S]{0,100}display:none!important/);
});

test('reduced-motion Pixi scene updates render on demand while the decorative ticker stays paused', async () => {
  const stage = await readFile(new URL('../src/ui/stage-controller.js', import.meta.url), 'utf8');
  assert.match(stage, /if\s*\(getSettings\(\)\.reducedMotion\)\s*pixi\.ticker\.stop\(\)/);
  assert.match(stage, /if\s*\(settings\.reducedMotion\)\s*pixi\.renderer\.render\(pixi\.stage\)/);
  assert.match(stage, /if\s*\(!settings\.reducedMotion\s*&&\s*ringRoot\)/);
});

test('achievement unlock toasts translate dynamic milestone names with their values', () => {
  assert.match(main, /achievement \? t\(achievement\.name, achievement\.nameValues\) : ''/);
  assert.doesNotMatch(main, /ACHIEVEMENTS\.find\(a => a\.id === id\)\?\.name\)\.join/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const pet = await readFile(new URL('../src/ui/nimmy-pet.js', import.meta.url), 'utf8');
const tutorial = await readFile(new URL('../src/ui/nimmy-tutorial.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const gameplay = await readFile(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles/18-nimmy-pet.css', import.meta.url), 'utf8');

test('Nimmy tutorial and Home pet share one detailed SVG character asset', () => {
  assert.match(pet, /export const NIMMY_SVG/);
  assert.match(pet, /fill="#69d9c0"/, 'the dynamic mascot body must have a direct mint fill');
  assert.doesNotMatch(pet.match(/export const NIMMY_SVG = "([\\s\\S]*?)";/)[1], /url\\(#|id="nimmy/, 'dynamic SVG instances must not depend on duplicate document-wide paint IDs');
  assert.match(tutorial, /import \{ NIMMY_SVG \} from '\.\/nimmy-pet\.js'/);
  assert.match(tutorial, /nimmy-tutorial-mascot.*\+ NIMMY_SVG/s);
  assert.match(html, /tutorial-library-mascot[^>]*>\s*<svg[^>]*nimmy-svg/s);
});

test('Nimmy becomes a Home-only pet after tutorial completion and is hidden during the walkthrough', () => {
  assert.match(html, /id="nimmy-pet-habitat"/);
  assert.match(main, /createNimmyPet/);
  assert.match(main, /nimmyPet\.mount\(\)/);
  assert.match(pet, /completedTutorial\(\)/);
  assert.match(pet, /isInitialSetupComplete\(\)/, 'a completed launcher profile should unlock Nimmy for existing saves');
  assert.match(pet, /localStorage\.setItem\(UNLOCK_KEY, 'true'\)/, 'existing players should keep the unlock after the first visit');
  assert.match(pet, /nimmy-tutorial-started/);
  assert.match(pet, /nimmy-tutorial-closed/);
  assert.match(pet, /pageIsHome\(\)/);
  assert.match(styles, /#nimmy-pet-habitat\{position:absolute[^}]*bottom:100%/);
});

test('Nimmy wanders, reacts to taps, and offers contextual helper bubbles', () => {
  assert.match(pet, /const move = \(\) =>/);
  assert.match(pet, /is-walking/);
  assert.match(pet, /const onPetTap/);
  assert.match(pet, /EVENT_LINES/);
  assert.match(pet, /objective-claimed/);
  assert.match(pet, /achievement-unlocked/);
  assert.match(pet, /generator-purchased/);
  assert.match(gameplay, /new CustomEvent\(action\.type === 'generator-buy' \? 'generator-purchased' : 'upgrade-purchased'/);
  assert.match(gameplay, /new CustomEvent\('objective-claimed'/);
  assert.match(gameplay, /new CustomEvent\('wish-completed'/);
  assert.match(main, /new CustomEvent\('achievement-unlocked'/);
  assert.match(styles, /@keyframes nimmy-waddle/);
  assert.match(styles, /@keyframes nimmy-boop/);
});

test('Nimmy animation respects reduced motion and cleans up timers/listeners', () => {
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(pet, /const destroy = \(\) =>/);
  assert.match(pet, /observer\?\.disconnect\(\)/);
});

test('Nimmy SVG hosts size the inline character instead of clipping it to text metrics', () => {
  assert.match(styles, /\.nimmy-tutorial-mascot \.nimmy-svg,\.tutorial-library-mascot \.nimmy-svg\{display:block;flex:0 0 auto;width:100%;height:100%/);
});

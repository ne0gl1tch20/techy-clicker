import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Worlds page uses a constrained, interactive 2D planetary roadmap', async () => {
  const map = await read('../src/ui/world-map-controller.js');
  const renderer = await read('../src/ui/world-renderer.js');
  assert.match(map, /minZoom\s*=\s*0\.72/);
  assert.match(map, /maxZoom\s*=\s*1\.65/);
  assert.match(map, /cameraLimits/);
  assert.match(map, /pointerdown/);
  assert.match(map, /pinchDistance/);
  assert.match(map, /data-world-map-reset/);
  assert.match(map, /is-locked/);
  assert.match(map, /Requires \{count\} Prestige in \{world\}/);
  assert.match(renderer, /createWorldMapController/);
  const styles = await read('../src/styles/13-world-map-travel.css');
  assert.match(styles, /Galaxy atmosphere inside the planetary map viewport/);
  assert.ok(styles.includes('radial-gradient(1px 1px at 7% 14%'));
  assert.ok(styles.includes('.world-map-viewport:after{background:radial-gradient'));
});

test('world travel cinematic is eight seconds, skippable and validates arrival through its caller', async () => {
  const travel = await read('../src/ui/world-travel-cinematic.js');
  assert.match(travel, /reducedMotion\?1800:8000/);
  assert.match(travel, /data-travel-status/);
  assert.match(travel, /world-travel-skip/);
  assert.match(travel, /onArrival\?\.\(\)/);
  assert.match(travel, /playTravel\?\.\('launch'\)/);
  assert.match(travel, /playTravel\?\.\('approach'\)/);
  assert.match(travel, /new THREE\.WebGLRenderer/);
  assert.match(travel, /flame\.rotation\.x=Math\.PI\/2/);
  assert.match(travel, /world-travel-fallback/);
  assert.doesNotMatch(travel, /🚀/);
  assert.match(travel, /fallback-rocket-nose/);
  assert.match(travel, /rocket\.scale\.setScalar\(1\.55\)/);
  const styles = await read('../src/styles/13-world-map-travel.css');
  assert.match(styles, /\.world-travel-stage\{position:absolute;inset:0/);
  assert.match(styles, /\.world-travel-fallback \.world-travel-fallback-rocket/);
  assert.match(styles, /\.world-travel-overlay\{display:block;padding:0/);
});

test('cinematic audio has distinct travel and Wish layers and obeys SFX volume', async () => {
  const audio = await read('../src/ui/cinematic-audio.js');
  assert.match(audio, /getVolume/);
  for (const phase of ['launch','cruise','approach','arrival','charge','portal','impact','reveal','summary']) {
    assert.ok(audio.includes("phase==='"+phase+"'"), 'missing audio phase: '+phase);
  }
  assert.match(audio, /createStereoPanner/);
  assert.match(audio, /scheduleWishSequence/);
});

test('Wish cinematic schedules layered energy, portal, approach and reveal sounds', async () => {
  const wish = await read('../src/ui/wish-cinematic.js');
  assert.match(wish, /cinematicAudio\?\.scheduleWishSequence/);
  assert.match(wish, /cinematicAudio\?\.playWish\?\.\('impact'/);
  assert.match(wish, /cinematicAudio\?\.playWish\?\.\('reveal'/);
  assert.match(wish, /cinematicAudio\?\.playWish\?\.\('summary'/);
  assert.match(wish, /cinematicAudio\?\.stop\?\./);
});

test('main flow keeps locked-world validation and always runs travel cinematic independently of ambient backgrounds', async () => {
  const main = await read('../src/main.js');
  assert.match(main, /if \(!initial\.unlocked\.includes\(worldId\)\)/);
  assert.match(main, /if \(!latest\.unlocked\.includes\(worldId\)\)/);
  assert.match(main, /worldTravelCinematic\.play/);
  assert.match(main, /setPage\('home'\)/);
  assert.doesNotMatch(main, /threeDisabled|ambientBackgroundDisabled.*completeArrival/);
});


test('planet selection rerenders React nodes and keeps the selection halo on the circular artwork', async () => {
  const map = await read('../src/ui/world-map-controller.js');
  const animations = await read('../src/ui/animations.js');
  const styles = await read('../src/styles/13-world-map-travel.css');
  const design = await read('../src/styles/16-design-system.css');
  const interactions = await read('../src/styles/02-interactions.css');

  assert.ok(map.includes('onNodes?.(buildNodeModel());'));
  assert.doesNotMatch(map, /function focusSelectedPlanet/);
  const selection = map.match(/function select\(id\) \{([\s\S]*?)\n  \}/)?.[1] || '';
  assert.ok(selection, 'planet selection handler should exist');
  assert.doesNotMatch(selection, /panX|panY|applyCamera|focusSelectedPlanet/,
    'selecting a planet must not move or recenter the map camera');
  assert.ok(map.includes("if (!selectedId || (selectedId !== 'coming-soon' && !worlds.some(world => world.id === selectedId)))"));
  assert.ok(!map.includes("classList.toggle('is-selected', active)"));
  assert.ok(animations.includes("target.classList.contains('world-map-node')"));
  assert.ok(interactions.includes('button:not(:disabled):not(.world-map-node):active'));
  assert.ok(interactions.includes('button:not(:disabled):not(.world-map-node):hover'));
  assert.ok(styles.includes('.world-map-node.is-selected .world-map-planet-art{outline:2px solid'));
  assert.ok(styles.includes('.world-map-node:focus-visible .world-map-planet-art'));
  assert.ok(!styles.includes('planet-selected-arrive'));
  assert.ok(design.includes('.world-map-node.is-selected {'));
  assert.ok(!design.includes('outline: 2px solid color-mix(in srgb, var(--mint) 78%, white 22%)'));
});

test('holding a planet does not pan the map until a deliberate drag threshold is crossed', async () => {
  const map = await read('../src/ui/world-map-controller.js');
  const styles = await read('../src/styles/13-world-map-travel.css');
  assert.match(map, /const dragThreshold = 7/);
  assert.match(map, /!pointer\.dragging&&Math\.hypot\(dx,dy\)<dragThreshold/);
  assert.match(map, /suppressClickUntil/);
  assert.match(styles, /\.world-map-node:active\{transform:none!important;translate:-50% -50%!important\}/);
  assert.match(styles, /touch-action:none/);
});


test('world map supports direct dragging from planets and keeps the camera unpinned near the first world', async () => {
  const map = await read('../src/ui/world-map-controller.js');
  const styles = await read('../src/styles/13-world-map-travel.css');
  assert.ok(map.includes('event.target.closest(\'[data-world-map-zoom],[data-world-map-reset]\')'));
  assert.ok(!map.includes('if(event.target.closest(\'button\'))return'));
  assert.ok(map.includes("captureTarget.setPointerCapture?.(event.pointerId)"));
  assert.ok(map.includes('const worldPoints = worlds.map((world, index) => positionFor(world, index))'));
  assert.ok(map.includes('world?.mapPosition'));
  assert.ok(map.includes('const comingSoonPosition = () =>'));
  assert.ok(map.includes('const mapWidth = () => Math.max(1220, comingSoonPosition()[0] + 140)'));
  assert.ok(map.includes('Math.min(...points.map(point => point[0])) - 80'));
  assert.ok(map.includes('Math.max(...points.map(point => point[0])) + 80'));
  assert.ok(map.includes('translate3d(\'+panX+\'px,\'+panY+\'px,0) scale(\'+zoom+\')'));
  assert.ok(map.includes('After a pinch, let the remaining finger continue as a one-finger pan.'));
  assert.ok(styles.includes('transform:none!important;translate:-50% -50%'));
  assert.ok(styles.includes('touch-action:none'));
});

test('planet anchor position cannot be replaced by hover, focus or press transforms', async () => {
  const styles = await read('../src/styles/13-world-map-travel.css');
  const design = await read('../src/styles/16-design-system.css');
  const animations = await read('../src/ui/animations.js');
  assert.ok(styles.includes('.world-map-node:hover,.world-map-node:focus,.world-map-node:focus-visible,.world-map-node:active{transform:none!important;translate:-50% -50%!important}'));
  assert.ok(design.includes('.world-map-node {'));
  assert.ok(animations.includes('target.classList.contains(\'world-map-node\')'));
});

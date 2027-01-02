import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolveAmbientScene } from '../src/ui/ambient-world.js';

test('world identity selects distinct Save Rank 3D scene layouts and palettes', () => {
  const techy = resolveAmbientScene('home', 'save-rank');
  const candy = resolveAmbientScene('candy', 'save-rank');
  const cosmic = resolveAmbientScene('cosmic', 'save-rank');
  assert.equal(techy.mode, 'save-rank-home');
  assert.equal(candy.mode, 'save-rank-candy');
  assert.equal(cosmic.mode, 'save-rank-cosmic');
  assert.notEqual(techy.top, candy.top);
  assert.notEqual(candy.top, cosmic.top);
  assert.notEqual(techy.accent, cosmic.accent);
});

test('Save Rank environments contain separately composed room, candy valley and observatory scenes', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  for (const mode of ['save-rank-home','save-rank-candy','save-rank-cosmic']) {
    assert.ok(renderer.includes(`'${mode}'`), 'missing handcrafted scene '+mode);
  }
  for (const landmark of ['Panoramic rear window','Lollipop trees','Broad observation window','Telescope']) {
    assert.ok(renderer.includes(landmark), 'missing scene landmark '+landmark);
  }
  assert.ok(renderer.includes("loadModelsForPage?.(scene.mode)"), 'world-specific meshes should load for the active scene');
});

test('Save Rank downloads individually curated CC0 meshes for all three world scenes', async () => {
  const downloader = await readFile(new URL('../scripts/download-ambient-models.mjs', import.meta.url), 'utf8');
  for (const id of ['industrial_microscope','circuit_board','strawberry_chocolate_cake','food_pomegranate_01','vintage_spacecraft_instrument','moon_rock_01']) {
    assert.ok(downloader.includes(`id:'${id}'`), 'missing Save Rank mesh '+id);
  }
  assert.ok(downloader.includes("page:'save-rank-home'"));
  assert.ok(downloader.includes("page:'save-rank-candy'"));
  assert.ok(downloader.includes("page:'save-rank-cosmic'"));
});

test('page identity selects the matching environment family', () => {
  assert.equal(resolveAmbientScene('home', 'home').mode, 'sky');
  assert.equal(resolveAmbientScene('candy', 'shop').mode, 'shop');
  assert.equal(resolveAmbientScene('cosmic', 'team').mode, 'team');
  assert.equal(resolveAmbientScene('cosmic', 'worlds').mode, 'worlds');
  assert.equal(resolveAmbientScene('home', 'achievements').mode, 'achievements');
  assert.equal(resolveAmbientScene('home', 'settings').mode, 'settings');
  assert.equal(resolveAmbientScene('home', 'music').mode, 'music');
});

test('the five expanded worlds have dedicated Save Rank scenes and ambient backdrops', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  for (const world of ['ocean','nature','volcanic','ancient','sky']) {
    const scene = resolveAmbientScene(world, 'save-rank');
    assert.equal(scene.mode, 'save-rank-' + world);
    assert.ok(scene.accent, world + ' needs its own ambient palette');
    assert.ok(renderer.includes("group('"+world+"-world')"), world + ' needs a dedicated backdrop group');
  }
  assert.ok(renderer.includes("const mode='save-rank-'+id"), 'Save Rank environments should be generated from world scene data');
  assert.ok(renderer.includes("['ocean',0x17485f") && renderer.includes("['nature',0x244b34") && renderer.includes("['volcanic',0x38202a") && renderer.includes("['ancient',0x514633") && renderer.includes("['sky',0x54769b"), 'all five new worlds need distinct Save Rank scene palettes');
  }
});

test('unknown world and page values fall back safely', () => {
  const fallback = resolveAmbientScene('unknown-world', 'unknown-page');
  assert.equal(fallback.top, resolveAmbientScene('home', 'home').top);
  assert.equal(fallback.mode, 'dashboard');
});

test('each major game page has its own purpose-built environment', () => {
  const pages = ['home','shop','team','worlds','achievements','stats','save-rank','wishes','events','notifications','more','settings','profile','slots','music','minigames','changelog','about','licenses','developer'];
  const modes = pages.map(page => resolveAmbientScene('home', page).mode);
  assert.equal(new Set(modes).size, pages.length);
});

test('the middle veil gently dims and softens the 3D scenery below the 2D interface', async () => {
  const css = await readFile(new URL('../src/styles/11-winter-world.css', import.meta.url), 'utf8');
  const vignette = css.match(/\.ambient-world-vignette\s*\{[^}]*\}/)?.[0] || '';
  assert.ok(vignette, 'ambient middle veil should exist');
  assert.ok(vignette.includes('rgba(0,0,0,.16)'), 'the scene should receive a subtle black tint');
  assert.ok(vignette.includes('backdrop-filter:blur(2px)'), 'the scene should receive a slight blur');
  assert.ok(vignette.includes('-webkit-backdrop-filter:blur(2px)'), 'the blur should support WebKit browsers');
});

test('curated ambient meshes are locally bundled from verified Poly Haven CC0 models', async () => {
  const downloader = await readFile(new URL('../scripts/download-ambient-models.mjs', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  for (const id of ['potted_plant_01','wooden_display_shelves_01','portable_cassette_player','pocket_watch','postcard_set_01','wooden_lantern_01']) {
    assert.ok(downloader.includes(id), 'missing curated model '+id);
  }
  assert.ok(downloader.includes("API+'/files/'"));
  assert.ok(downloader.includes('CC0 1.0'));
  assert.ok(downloader.includes("gltf?.['1k']?.gltf"));
  assert.ok(renderer.includes('GLTFLoader'));
  assert.ok(renderer.includes('assets/ambient/manifest.json'));
  assert.ok(renderer.includes("asset.page===page"), 'meshes should load only for the active page');
});

test('all non-Save-Rank pages receive layered architectural environments', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  const expected = ['shop','team','worlds','achievements','stats','wishes','events','mailbox','more','settings','profile','slots','music','arcade','changelog','about','library','developer'];
  assert.ok(renderer.includes('SECONDARY ARCHITECTURE'));
  for (const mode of expected) assert.ok(renderer.includes(`['${mode}'`), 'missing layered environment '+mode);
  assert.ok(renderer.includes('Recessed rear bays'));
  assert.ok(renderer.includes('Rear architecture, a grounded floor plane and side framing'));
  assert.ok(renderer.includes("if (style==='vault')"));
  assert.ok(renderer.includes("if (style==='arcade')"));
});


test('ambient 3D rendering pauses after 12 seconds without interaction and redraws on demand', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  assert.ok(renderer.includes('window.setTimeout(()=>{idle=true;window.cancelAnimationFrame(frame);frame=0;},12000)'));
  assert.ok(renderer.includes("['pointerdown','keydown','wheel','touchstart']"));
  assert.ok(renderer.includes('if(reduced()||idle)renderer.render(world.scene,world.camera)'));
});

test('Pixi ticker is capped and stopped while the player is idle', async () => {
  const stage = await readFile(new URL('../src/ui/stage-controller.js', import.meta.url), 'utf8');
  assert.match(stage, /pixi\.ticker\.maxFPS\s*=\s*getPerformanceProfile\(\)\.stageFPS/);
  assert.match(stage, /window\.setTimeout\(\(\)\s*=>\s*pixiRef\?\.ticker\.stop\(\),\s*12000\)/);
  assert.ok(stage.includes('pixiRef?.ticker.start()'));
});


test('Settings exposes one 3D background toggle while preserving legacy saved preferences', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const settings = await readFile(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  assert.equal((html.match(/id="ambient-world-enabled"/g) || []).length, 1);
  assert.equal((html.match(/id="ambient-background-disabled"/g) || []).length, 0);
  assert.equal((html.match(/<b>3D background scene<\/b>/g) || []).length, 1);
  assert.ok(settings.includes("const ambientEnabled = $('#ambient-world-enabled');"));
  assert.ok(!settings.includes("$('#ambient-background-disabled')"));
  assert.ok(renderer.includes("getSettings()?.ambientBackgroundDisabled===true"), 'older saves that used the removed toggle should retain their disabled preference');
});

test('the single 3D background toggle does not disable Wish reveal cinematics', async () => {
  const cinematic = await readFile(new URL('../src/ui/wish-cinematic.js', import.meta.url), 'utf8');
  assert.ok(cinematic.includes('export function createWishCinematic'));
  assert.ok(!cinematic.includes('ambientBackgroundDisabled'), 'the reveal cinematic remains independent of page-background preferences');
});


test('Settings initialization does not reference the removed duplicate background toggle', async () => {
  const settings = await readFile(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
  assert.ok(!settings.includes('ambientBackgroundDisabled'));
  assert.ok(settings.includes("const ambientEnabled = $('#ambient-world-enabled');"));
});


test('all eight worlds retain their own palette across every supported page and seasonal state', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  const worlds = {
    home: { top: 0x173d59, bottom: 0x071522 },
    candy: { top: 0x8d4e86, bottom: 0x281b49 },
    cosmic: { top: 0x443d91, bottom: 0x090d2b },
    ocean: { top: 0x236b8c, bottom: 0x071d34 },
    nature: { top: 0x3b7651, bottom: 0x102c20 },
    volcanic: { top: 0x8a4539, bottom: 0x220d18 },
    ancient: { top: 0x77644b, bottom: 0x211b20 },
    sky: { top: 0x78a9d4, bottom: 0x1c315a }
  };
  const pages = ['home','shop','team','worlds','achievements','stats','save-rank','wishes','events','notifications','more','settings','profile','slots','music','minigame','minigames','changelog','about','licenses','developer'];
  const seasons = ['winter','halloween','summer','spring','autumn','newyear'];
  for (const [world, palette] of Object.entries(worlds)) {
    for (const page of pages) {
      const scene = resolveAmbientScene(world, page);
      assert.equal(scene.top, palette.top, world + '/' + page + ' top palette');
      assert.equal(scene.bottom, palette.bottom, world + '/' + page + ' bottom palette');
      assert.ok(scene.mode, world + '/' + page + ' scene mode');
    }
  }
  for (const season of seasons) {
    assert.ok(renderer.includes(season + ':'), 'missing seasonal color palette ' + season);
  }
  assert.ok(renderer.includes("getSeasonalEvent?.()?.id||'none'"), 'active event must select the ambient season');
  assert.ok(renderer.includes('sky.uniforms.uSeason.value.copy(color)'), 'season tint must reach the sky shader');
  assert.ok(renderer.includes('sky.uniforms.uDay.value=day'), 'local time must drive the day/night shader');
});


test('ambient world includes subtle, world-tinted planetary depth beyond the page architecture', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  for (const token of ['const worldBodies=new THREE.Group()', 'farPlanetMaterial', 'farPlanetRing', 'distantMoon', 'world.worldBodies.rotation.y']) {
    assert.ok(renderer.includes(token), 'missing ambient depth layer: '+token);
  }
  assert.ok(renderer.includes('worldPalette=WORLD_SCENES[activeWorld]||WORLD_SCENES.home'), 'distant planet must follow the active world palette');
  assert.ok(renderer.includes('Object.fromEntries(WORLDS.map(world => [world.id, world.ambient]))'), 'ambient palettes should come from the central world registry');
});


test('world backdrops carry eight distinct environments plus seasonal scenery', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  for (const token of ['buildWorldBackdrop(scene)','techy-world','candy-world','cosmic-world','ocean-world','nature-world','volcanic-world','ancient-world','sky-world','floating research platforms','ringed planets','seasonGroups','seasonalColors','world.backdrop.worldGroups[activeWorld]']) {
    assert.ok(renderer.includes(token), 'missing reference-inspired backdrop feature: '+token);
  }
  for (const season of ['winter','christmas','spring','summer','autumn','halloween','valentine','easter','newyear']) {
    assert.ok(renderer.includes(season+':'), 'missing seasonal environment '+season);
  }
  assert.ok(renderer.includes('world.backdrop.animated'), 'backdrop props should animate through the existing idle-aware renderer');
});


test('day sky is bright blue, night retains deep-blue detail, and AMOLED stays pure black', async () => {
  const renderer = await readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  assert.ok(renderer.includes('uAmoled:{value:0}'));
  assert.ok(renderer.includes('vec3(.16,.43,.76)'));
  assert.ok(renderer.includes('vec3(.36,.68,.94)'));
  assert.ok(renderer.includes('vec3(.008,.022,.065)'));
  assert.ok(renderer.includes("document.documentElement.classList.contains('amoled-mode')?1:0"));
  assert.ok(renderer.includes('if(uAmoled>.5){c=vec3(0.0);}'));
});

test('AMOLED setting updates the document theme before refreshing the 3D sky', async () => {
  const settings = await readFile(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
  const handlerStart = settings.indexOf("settings[key]=input.checked;");
  const handlerEnd = settings.indexOf("if(key==='reducedMotion')", handlerStart);
  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart, 'settings change handler should exist');
  const handler = settings.slice(handlerStart, handlerEnd);
  assert.ok(handler.indexOf("document.documentElement.classList.toggle('amoled-mode'") < handler.indexOf("ambientWorld?.refresh()"), 'AMOLED class must be updated before the 3D scene refreshes');
});

test('Pixi stage renders moving particles when enabled and reduced motion is off', async () => {
  const stage = await readFile(new URL('../src/ui/stage-controller.js', import.meta.url), 'utf8');
  assert.match(stage, /particleNodes\s*=\s*\[\]/);
  assert.match(stage, /settings\.particles\s*!==\s*false\s*&&\s*!settings\.reducedMotion/);
  assert.match(stage, /particle\.angle\s*\+=\s*particle\.speed\s*\*\s*ticker\.deltaTime/);
  assert.match(stage, /particle\.graphic\.position\.set/);
  assert.match(stage, /particle\.graphic\.alpha\s*=/);
});

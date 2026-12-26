import test from 'node:test';
import assert from 'node:assert/strict';
import { choosePerformanceTier, PERFORMANCE_PROFILES } from '../src/core/performance-manager.js';

test('unknown hardware receives a conservative balanced profile',()=>{
  assert.equal(choosePerformanceTier({}), 'balanced');
  assert.equal(PERFORMANCE_PROFILES.balanced.stageFPS,30);
});

test('known low-end hardware stays balanced or economy without removing gameplay',()=>{
  assert.equal(choosePerformanceTier({hardware:{cores:4,memory:3},native:{thermalStatus:0,appCpuPercent:8}}),'balanced');
  assert.equal(choosePerformanceTier({hardware:{cores:4,memory:3},native:{thermalStatus:3,appCpuPercent:8}}),'economy');
});

test('thermal, battery and sustained app CPU pressure reduce visual workload',()=>{
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},native:{thermalStatus:4,appCpuPercent:5}}),'economy');
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},native:{thermalStatus:0,batteryTemperatureC:43,appCpuPercent:5}}),'economy');
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},native:{thermalStatus:0,appCpuPercent:70}}),'economy');
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},native:{thermalStatus:0,appCpuPercent:10},batteryLevel:.1}),'economy');
});

test('main-thread long tasks and weak frame pacing lower the profile',()=>{
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},longTaskMs:130}),'economy');
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},fps:18}),'economy');
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},longTaskMs:70}),'balanced');
});

test('high profile requires strong positive hardware evidence and healthy signals',()=>{
  assert.equal(choosePerformanceTier({hardware:{cores:8,memory:8},native:{thermalStatus:0,appCpuPercent:10,batteryTemperatureC:34}}),'high');
  assert.equal(choosePerformanceTier({hardware:{cores:4,memory:8},native:{thermalStatus:0,appCpuPercent:10}}),'balanced');
});

test('Android native monitor exposes only optional, non-blocking system metrics',async()=>{
  const {readFile}=await import('node:fs/promises');
  const plugin=await readFile(new URL('../native/android/DevicePerformancePlugin.java',import.meta.url),'utf8');
  const activity=await readFile(new URL('../native/android/MainActivity.java',import.meta.url),'utf8');
  const installer=await readFile(new URL('../scripts/install-native-updater.mjs',import.meta.url),'utf8');
  for(const token of ['getCurrentThermalStatus','getElapsedCpuTime','EXTRA_TEMPERATURE','isPowerSaveMode','availMem'])assert.ok(plugin.includes(token));
  assert.ok(activity.includes('registerPlugin(DevicePerformancePlugin.class)'));
  assert.ok(installer.includes('DevicePerformancePlugin.java'));
});

test('adaptive profiles reach Pixi, Three.js, the game loop and Settings',async()=>{
  const {readFile}=await import('node:fs/promises');
  const root=new URL('../',import.meta.url);
  const [main,stage,ambient,loop,settings,html,wish]=await Promise.all([
    readFile(new URL('../src/main.js',import.meta.url),'utf8'),
    readFile(new URL('../src/ui/stage-controller.js',import.meta.url),'utf8'),
    readFile(new URL('../src/ui/ambient-world.js',import.meta.url),'utf8'),
    readFile(new URL('../src/core/game-loop.js',import.meta.url),'utf8'),
    readFile(new URL('../src/interactions/settings.js',import.meta.url),'utf8'),
    readFile(new URL('../index.html',import.meta.url),'utf8'),
    readFile(new URL('../src/ui/wish-cinematic.js',import.meta.url),'utf8')
  ]);
  assert.ok(main.includes('createPerformanceManager'));
  assert.ok(stage.includes('pixi.renderer.resolution = resolution'));
  assert.ok(stage.includes('pixi.ticker.maxFPS = Math.max(15'));
  assert.ok(ambient.includes('renderer.setPixelRatio(Math.min'));
  assert.ok(ambient.includes('world.geo.setDrawRange'));
  assert.ok(ambient.includes("if(getPerformanceProfile()?.tier!=='economy')loadModelsForPage?.(scene.mode)"));
  assert.ok(wish.includes('targetFPS=profile.tier'));
  assert.ok(wish.includes('techy-performance-profile'));
  assert.ok(wish.includes('activeBurstCount=Math.max(80'));
  assert.ok(loop.includes('getPerformanceProfile()?.tier'));
  assert.ok(settings.includes("$('#adaptive-performance')"));
  assert.ok(settings.includes("techy-performance-metrics"));
  assert.ok(settings.includes('performance-status-panel'));
  assert.ok(settings.includes('performance-metric-grid'));
  for(const metric of ['appCpuPercent','batteryTemperatureC','thermalStatus','batteryLevel','estimatedFps','memoryAvailablePercent','longTaskAverageMs']) assert.ok(settings.includes(metric));
  assert.ok(html.includes('id="performance-monitor-summary"'));
});

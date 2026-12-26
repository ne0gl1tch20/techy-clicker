import test from 'node:test';
import assert from 'node:assert/strict';
import { getMinigameMistakeCount, getMinigameDifficulty, calculateMinigameGemReward, formatMinigameActiveTime } from '../src/core/minigames.js';

test('medal mistake counting includes legacy minigame errors', () => {
  assert.equal(getMinigameMistakeCount({ mistakes: 3 }), 3);
  assert.equal(getMinigameMistakeCount({ mistakes: 0, engine: { mistakes: 2 } }), 2);
  assert.equal(getMinigameMistakeCount({ mistakes: 4, engine: { mistakes: 2 } }), 4);
});

test('medal mistake counting safely handles missing and malformed counters', () => {
  assert.equal(getMinigameMistakeCount(null), 0);
  assert.equal(getMinigameMistakeCount({ mistakes: -5, engine: { mistakes: 'bad' } }), 0);
  assert.equal(getMinigameMistakeCount({ mistakes: 2.9 }), 2);
});


test('each minigame owns a Three.js scene module that reuses the shared renderer', async () => {
  const games = ['gem-rush','number-sprint','reaction-strike','memory-grid','crystal-breaker','2048','guess-number','dino-run','circuit-connect','factory-flow','signal-sequence','data-sort','core-keeper'];
  for (const id of games) {
    const module = await import('../src/minigames/' + id + '.js');
    const scene = module.createScene();
    assert.equal(scene.isGroup, true, id + ' exports a scene group');
    assert.equal(scene.userData.gameId, id);
    assert.ok(scene.children.length > 0, id + ' has visible scene objects');
    assert.ok(Array.isArray(scene.userData.animated));
    scene.traverse(node => {
      if (!node.isMesh) return;
      node.geometry?.dispose();
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(material => material?.dispose());
    });
  }
  const fs = await import('node:fs/promises');
  const ambient = await fs.readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  assert.match(ambient, /new THREE\.WebGLRenderer/);
  assert.match(ambient, /setMinigameScene/);
  assert.match(ambient, /activeMinigameScene/);
});


test('Arcade stages scale challenge fairly and stay inside mobile-friendly bounds', () => {
  const first = getMinigameDifficulty(1);
  const middle = getMinigameDifficulty(10);
  const final = getMinigameDifficulty(20);
  assert.equal(first.gemTrapChance, 0.2);
  assert.ok(middle.gemTrapChance > first.gemTrapChance);
  assert.ok(final.gemTrapChance <= 0.39);
  assert.ok(middle.numberBonusLevel >= first.numberBonusLevel);
  assert.ok(final.reactionWaitMin < first.reactionWaitMin);
  assert.ok(final.reactionWaitRange < first.reactionWaitRange);
  assert.ok(final.memoryStartingLength > first.memoryStartingLength);
  assert.ok(final.memoryStartingLength <= 4);
  assert.ok(final.crystalInitialSpeed > first.crystalInitialSpeed);
  assert.ok(final.crystalInitialSpeed <= 1.6);
});

test('Arcade difficulty clamps invalid stage values safely', () => {
  assert.equal(getMinigameDifficulty(0).stage, 1);
  assert.equal(getMinigameDifficulty(999).stage, 20);
  assert.equal(getMinigameDifficulty('bad').stage, 1);
});


test('minigame scenes expose a lightweight gameplay-event hook for the shared ambient renderer', async () => {
  const module = await import('../src/minigames/gem-rush.js');
  const scene = module.createScene();
  assert.equal(typeof scene.userData.onGameEvent, 'function');
  scene.userData.onGameEvent({ kind: 'good' });
  assert.equal(scene.userData.eventPulse.kind, 'good');
  assert.equal(scene.userData.eventCount, 1);
  scene.userData.onGameEvent({ kind: 'bad' });
  assert.equal(scene.userData.eventPulse.kind, 'bad');
  assert.equal(scene.userData.eventCount, 2);
  const fs = await import('node:fs/promises');
  const ambient = await fs.readFile(new URL('../src/ui/ambient-world.js', import.meta.url), 'utf8');
  assert.match(ambient, /triggerMinigameEvent\(kind = 'good'\)/);
  assert.match(ambient, /activeMinigameScene\.userData\.onGameEvent/);
  assert.match(ambient, /new THREE\.WebGLRenderer/);
  assert.equal((ambient.match(/new THREE\.WebGLRenderer/g) || []).length, 1);
  scene.traverse(node => {
    if (!node.isMesh) return;
    node.geometry?.dispose();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.forEach(material => material?.dispose());
  });
});

test('Arcade Gem rewards calculate from active time and score, including capped and test runs', () => {
  assert.equal(calculateMinigameGemReward(160, 40), 4);
  assert.equal(calculateMinigameGemReward(0, 20), 1);
  assert.equal(calculateMinigameGemReward(5000, 300), 25);
  assert.equal(calculateMinigameGemReward(5000, 300, true), 0);
  assert.equal(calculateMinigameGemReward(-50, -10), 0);
});


test('Arcade active playtime is formatted as mm:ss', () => {
  assert.equal(formatMinigameActiveTime(0), '00:00');
  assert.equal(formatMinigameActiveTime(9), '00:09');
  assert.equal(formatMinigameActiveTime(65), '01:05');
  assert.equal(formatMinigameActiveTime(300), '05:00');
  assert.equal(formatMinigameActiveTime(-4), '00:00');
});

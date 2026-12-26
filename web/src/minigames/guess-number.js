import { buildMinigameEnvironment } from './shared.js';

// Decorative scene only. The existing ambient renderer owns the single WebGL context.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x80d8f2, secondary: 0xf3bd69, floor: 0x172b3b, style: 'circuit' });
  scene.name = 'guess-number-scene';
  scene.userData.gameId = 'guess-number';
  return scene;
}

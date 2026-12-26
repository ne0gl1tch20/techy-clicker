import { buildMinigameEnvironment } from './shared.js';

// Decorative scene only. The existing ambient renderer owns the single WebGL context.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x8bd6a0, secondary: 0x9bbaef, floor: 0x172b3b, style: 'crystals' });
  scene.name = 'dino-run-scene';
  scene.userData.gameId = 'dino-run';
  return scene;
}

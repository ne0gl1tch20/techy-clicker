import { buildMinigameEnvironment } from './shared.js';

// Decorative scene only. The existing ambient renderer owns the single WebGL context.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x83e2d0, secondary: 0x7189e8, floor: 0x172b3b, style: 'crystals' });
  scene.name = '2048-scene';
  scene.userData.gameId = '2048';
  return scene;
}

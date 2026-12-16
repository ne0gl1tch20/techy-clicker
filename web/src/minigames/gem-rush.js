import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x55e6d1, secondary: 0x5c8cff, floor: 0x71b28, style: 'crystals' });
  scene.name = 'gem-rush-scene';
  scene.userData.gameId = 'gem-rush';
  return scene;
}

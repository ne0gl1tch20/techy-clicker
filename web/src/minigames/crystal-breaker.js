import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x8bdcff, secondary: 0xb38cff, floor: 0x10162b, style: 'crystals' });
  scene.name = 'crystal-breaker-scene';
  scene.userData.gameId = 'crystal-breaker';
  return scene;
}

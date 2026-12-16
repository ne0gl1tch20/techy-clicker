import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x7ee4d0, secondary: 0x9a8cff, floor: 0x111827, style: 'maze' });
  scene.name = 'core-keeper-scene';
  scene.userData.gameId = 'core-keeper';
  return scene;
}

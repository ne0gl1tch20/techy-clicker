import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x65e6d5, secondary: 0x8a9cff, floor: 0xb1728, style: 'grid' });
  scene.name = 'memory-grid-scene';
  scene.userData.gameId = 'memory-grid';
  return scene;
}

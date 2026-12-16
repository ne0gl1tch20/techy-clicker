import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x8e9dff, secondary: 0x68e2d1, floor: 0x101426, style: 'signals' });
  scene.name = 'signal-sequence-scene';
  scene.userData.gameId = 'signal-sequence';
  return scene;
}

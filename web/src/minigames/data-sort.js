import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x68d8f2, secondary: 0xffc46f, floor: 0x101a24, style: 'data' });
  scene.name = 'data-sort-scene';
  scene.userData.gameId = 'data-sort';
  return scene;
}

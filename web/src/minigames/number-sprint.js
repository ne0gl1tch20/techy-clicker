import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x70d7ff, secondary: 0x9c8cff, floor: 0x11142d, style: 'numbers' });
  scene.name = 'number-sprint-scene';
  scene.userData.gameId = 'number-sprint';
  return scene;
}

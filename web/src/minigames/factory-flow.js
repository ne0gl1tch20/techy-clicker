import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0xffc66e, secondary: 0x7ad6bd, floor: 0x1a1712, style: 'factory' });
  scene.name = 'factory-flow-scene';
  scene.userData.gameId = 'factory-flow';
  return scene;
}

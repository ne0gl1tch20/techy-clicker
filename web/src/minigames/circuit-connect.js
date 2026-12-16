import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0x63edbd, secondary: 0x68aaff, floor: 0x71b1a, style: 'circuit' });
  scene.name = 'circuit-connect-scene';
  scene.userData.gameId = 'circuit-connect';
  return scene;
}

import * as THREE from 'three';
import { buildMinigameEnvironment } from './shared.js';

// Three.js is shared with the ambient renderer through the module cache.
// This module contributes only its game-specific scene group, never a renderer.
export function createScene() {
  const scene = buildMinigameEnvironment({ accent: 0xffca72, secondary: 0xff658b, floor: 0x1b101f, style: 'reactor' });
  scene.name = 'reaction-strike-scene';
  scene.userData.gameId = 'reaction-strike';
  return scene;
}

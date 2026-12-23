import test from 'node:test';
import assert from 'node:assert/strict';
import { createRivalAI, predictRivalIntercept, stepRivalAI } from '../src/ui/ping-pong-ai.js';

test('rival predicts where a moving ball will reach its end of the table', () => {
  const intercept = predictRivalIntercept({ x: 0, z: 0, vx: 1, vz: -5 });
  assert.ok(intercept > 0.9 && intercept < 1.2);
});

test('rival prediction reflects a ball off the table side rail', () => {
  const intercept = predictRivalIntercept({ x: 3, z: 0, vx: 0.9, vz: -2 });
  assert.ok(intercept < 3.05);
  assert.ok(intercept > 1.5);
});

test('rival movement accelerates smoothly instead of snapping to the ball', () => {
  const ai = createRivalAI();
  ai.targetX = 2.5;
  const ball = { x: 2, z: -2, vx: 0, vz: -7 };
  const first = stepRivalAI(ai, ball, 1 / 60, () => 0.5);
  assert.equal(first, 0, 'the rival should show a short human reaction delay');
  for (let i = 0; i < 30; i++) stepRivalAI(ai, ball, 1 / 60, () => 0.5);
  assert.ok(ai.x > first);
  assert.ok(ai.x < 2.5);
});

test('rival remains within legal paddle movement limits', () => {
  const ai = createRivalAI();
  const ball = { x: 3.6, z: -5, vx: 8, vz: -7 };
  for (let i = 0; i < 600; i++) {
    stepRivalAI(ai, ball, 1 / 60, () => 0.75);
    assert.ok(ai.x >= -3.05 && ai.x <= 3.05);
  }
});


test('rival resets cleanly for a new match', () => {
  const ai = createRivalAI(2.4);
  ai.velocity = 3;
  ai.targetX = -2;
  const fresh = createRivalAI();
  Object.assign(ai, fresh);
  assert.equal(ai.x, 0);
  assert.equal(ai.velocity, 0);
  assert.equal(ai.targetX, 0);
  assert.equal(ai.lastThreat, false);
});

test('rival returns toward a restrained ready position when the ball is moving away', () => {
  const ai = createRivalAI(2.8);
  const ball = { x: -2.5, z: 0, vx: 0, vz: 5 };
  for (let i = 0; i < 90; i++) stepRivalAI(ai, ball, 1 / 60, () => 0.5);
  assert.ok(Math.abs(ai.x) < 1.35);
});

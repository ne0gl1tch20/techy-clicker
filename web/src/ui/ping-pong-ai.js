const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Predict the rival-side intercept, reflecting horizontal travel off table rails. */
export function predictRivalIntercept({ x, z, vx, vz, targetZ = -5.48, wall = 3.62 }) {
  if (!Number.isFinite(vz) || vz >= -0.01) return clamp(x, -3.05, 3.05);
  const time = Math.max(0, (targetZ - z) / vz);
  const unfolded = x + vx * time;
  const span = wall * 2;
  const wrapped = ((unfolded + wall) % (span * 2) + span * 2) % (span * 2);
  const reflected = wrapped > span ? span * 2 - wrapped : wrapped;
  return clamp(reflected - wall, -3.05, 3.05);
}

export function createRivalAI(startX = 0) {
  return {
    x: startX, velocity: 0, targetX: startX,
    thinkIn: 0, reactionIn: 0, readyOffset: 0,
    lastThreat: false
  };
}

/** Human-ish paddle movement: delayed decisions, acceleration and imperfect positioning. */
export function stepRivalAI(ai, ball, dt, random = Math.random) {
  const incoming = ball.vz < -0.15 && ball.z > -5.9;
  ai.thinkIn -= dt;
  ai.reactionIn = Math.max(0, ai.reactionIn - dt);

  if (ai.thinkIn <= 0) {
    ai.thinkIn = 0.105 + random() * 0.105;
    if (incoming) {
      const intercept = predictRivalIntercept({
        x: ball.x, z: ball.z, vx: ball.vx, vz: ball.vz
      });
      const urgency = clamp((Math.abs(ball.vz) - 5) / 5, 0, 1);
      const readError = (random() - 0.5) * (0.22 + urgency * 0.2);
      ai.targetX = clamp(intercept + readError, -3.05, 3.05);
      if (!ai.lastThreat) ai.reactionIn = 0.13 + random() * 0.13;
      ai.readyOffset = 0;
    } else {
      // Drift toward a useful ready position instead of mirroring the ball.
      ai.targetX = clamp(ball.x * 0.2 + ai.readyOffset, -1.35, 1.35);
      ai.readyOffset = clamp(ai.readyOffset + (random() - 0.5) * 0.24, -0.5, 0.5);
    }
  }
  ai.lastThreat = incoming;

  const desired = ai.reactionIn > 0 ? ai.x : ai.targetX;
  const error = desired - ai.x;
  const maxSpeed = incoming ? 4.35 : 3.15;
  const acceleration = incoming ? 12.5 : 8.5;
  const desiredVelocity = clamp(error * 3.2, -maxSpeed, maxSpeed);
  ai.velocity += clamp(desiredVelocity - ai.velocity, -acceleration * dt, acceleration * dt);
  if (Math.abs(error) < 0.035 && Math.abs(ai.velocity) < 0.12) ai.velocity = 0;
  ai.x = clamp(ai.x + ai.velocity * dt, -3.05, 3.05);
  return ai.x;
}

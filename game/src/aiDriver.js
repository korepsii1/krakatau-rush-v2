// The AI driver: chase a point ahead on the centreline, brake for the corner after
// it, and hold a personal line. Each AI has its own skill (top speed, lookahead,
// wobble) and a rubber band: one that falls behind the player gains a little pace,
// one that pulls away loses a little, so the field stays close for a whole race.
// The same driver steers the player's car in staged screenshot scenes.

import { sampleAhead } from './trackGeometry.js';
import { CAR } from './config.js';

/** An AI's personality: how fast, how far ahead it looks, how clean its line is. */
export function createAiDriver(random, skill) {
  return {
    /** 0.94..0.99 of the car's top speed. */
    pace: 0.94 + random() * 0.05 * skill,
    /** How far ahead it aims, units. */
    lookahead: 110 + random() * 50,
    /** Lateral offset it prefers from the centreline, units. */
    lineOffset: (random() * 2 - 1) * 22,
    /** How much its steering wobbles, radians. */
    wobble: 0.02 + random() * 0.03,
    skill,
  };
}

/**
 * The drive input { throttle, steer, handbrake } for `car` this step. `rivalGap` is
 * the signed distance to the player along the track (positive: this car is ahead);
 * the rubber band trims the target speed from it.
 */
export function driveAi(car, driver, geometry, rivalGap, random, dt) {
  const target = sampleAhead(geometry, car.sampleHint, driver.lookahead);
  const aimX = target.x + -target.tangentY * driver.lineOffset;
  const aimY = target.y + target.tangentX * driver.lineOffset;
  const dx = aimX - car.x;
  const dy = aimY - car.y;
  let wantAngle = Math.atan2(dy, dx);
  let angleError = wrapAngle(wantAngle - car.angle);
  // A little wobble so the AI reads as a driver, not a rail.
  angleError += Math.sin(car.distanceAlong * 0.01 + driver.lookahead) * driver.wobble;

  // The corner after the aim point sets the speed: tight bend, early brake. The
  // hairpin is a real braking zone — under 60 km/h — so the brake lights and the
  // speed drop read on screen, and the player has to brake too.
  const corner = sampleAhead(geometry, car.sampleHint, driver.lookahead + 130);
  const bend = Math.abs(corner.curvature);
  let targetSpeed = CAR.topSpeed * car.def.topSpeed * driver.pace;
  if (bend > 0.0016) targetSpeed = Math.min(targetSpeed, 100);
  else if (bend > 0.0009) targetSpeed = Math.min(targetSpeed, 240);
  else if (bend > 0.00045) targetSpeed = Math.min(targetSpeed, 330);

  // Rubber band: behind the player, a little faster; ahead, a little slower.
  if (rivalGap < -150) targetSpeed *= 1.1;
  else if (rivalGap > 150) targetSpeed *= 0.94;

  const forwardSpeed = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
  const throttle = forwardSpeed < targetSpeed ? 1 : forwardSpeed > targetSpeed + 25 ? -1 : 0;
  const steer = Math.max(-1, Math.min(1, angleError * 2.4));
  // A hard turn at speed is taken as a drift: handbrake, slide, keep the nose in.
  const handbrake = Math.abs(angleError) > 0.18 && forwardSpeed > 120;
  return { throttle, steer, handbrake };
}

/** The player's autopilot for staged screenshots: same driver, player car stats. */
export function driveAutopilot(car, geometry, random) {
  const driver = { pace: 0.96, lookahead: 150, lineOffset: 0, wobble: 0.015, skill: 1 };
  return driveAi(car, driver, geometry, 0, random, 1 / 60);
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

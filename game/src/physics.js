// One car's physics: a simple arcade bicycle model. The velocity is split into a
// forward part (along the nose) and a sideways part (the slide); road grip kills the
// sideways part quickly, the handbrake lets it live, so a drift is a real slide you
// can see in the skid marks, not a scripted animation. Off the road the car drags
// and slides; against the wall it scrapes, sparks and loses speed.

import { CAR } from './config.js';

/** A fresh car state for `carDef` at a start pose, `slot` places back along the grid. */
export function createCarState(carDef, startPose, slot) {
  const back = 46 * slot;
  const lateral = (slot % 2 === 0 ? -1 : 1) * 26;
  const nx = -Math.sin(startPose.angle);
  const ny = Math.cos(startPose.angle);
  return {
    def: carDef,
    x: startPose.x - Math.cos(startPose.angle) * back + nx * lateral,
    y: startPose.y - Math.sin(startPose.angle) * back + ny * lateral,
    angle: startPose.angle,
    vx: 0,
    vy: 0,
    steer: 0,
    speed: 0,
    /** Signed sideways speed: the drift meter reads this. */
    slide: 0,
    throttle: 0,
    braking: false,
    drifting: false,
    offRoad: false,
    scraping: false,
    /** Centreline sample index nearest the car; the caller's hint. */
    sampleHint: 0,
    distanceAlong: 0,
    lateralOffset: 0,
    /** True once the car has crossed the start line for the first time. */
    started: false,
  };
}

/**
 * One fixed step. `drive` is { throttle: -1..1, steer: -1..1, handbrake: bool } and
 * `geometry` is the track the car runs on. Returns nothing; the state is mutated.
 *
 * Steering turns the nose first; the velocity keeps its old direction, so turning
 * opens a slip angle between nose and travel. Road grip then kills that sideways
 * slide quickly, the handbrake lets it live — that is what a drift is.
 */
export function stepCar(car, drive, geometry, dt) {
  const def = car.def;

  // --- steering: less bite at speed, and the nose turns before the velocity ---
  const speedAlongNose = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
  const speedFactor = 1 - Math.min(1, Math.abs(speedAlongNose) / CAR.steerFullSpeed) * (1 - CAR.steerMin / CAR.steerMax);
  const steerAngle = CAR.steerMax * def.steer * speedFactor * drive.steer;
  const turnRate = (speedAlongNose / 26) * Math.tan(steerAngle);
  car.angle += turnRate * dt;

  // Split the (unchanged) velocity into forward and sideways parts against the new
  // nose: the sideways part is the slide the turn just opened.
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const rightX = -forwardY;
  const rightY = forwardX;
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let sideSpeed = car.vx * rightX + car.vy * rightY;

  const onRoad = Math.abs(car.lateralOffset) < CAR.offRoadAt;
  car.offRoad = !onRoad;

  // --- longitudinal: throttle, brake, reverse, drag ---
  car.braking = false;
  if (drive.throttle > 0) {
    const top = CAR.topSpeed * def.topSpeed;
    if (forwardSpeed < top) {
      forwardSpeed += CAR.accel * def.accel * drive.throttle * dt * (1 - forwardSpeed / (top * 1.15));
    }
  } else if (drive.throttle < 0) {
    if (forwardSpeed > 12) {
      forwardSpeed -= CAR.brake * dt;
      car.braking = true;
    } else {
      forwardSpeed += CAR.reverseAccel * drive.throttle * dt;
      if (forwardSpeed < -90) forwardSpeed = -90;
    }
  }
  const drag = onRoad ? CAR.dragRoad : CAR.dragOffRoad;
  forwardSpeed -= forwardSpeed * drag * dt;

  // --- sideways: grip kills the slide, the handbrake lets it live ---
  const grip = drive.handbrake ? CAR.gripDrift : onRoad ? CAR.gripRoad * def.grip : CAR.gripOffRoad;
  sideSpeed -= sideSpeed * Math.min(1, grip * dt);
  car.drifting = drive.handbrake && Math.abs(sideSpeed) > 20 && Math.abs(forwardSpeed) > 60;

  // Recompose the velocity from the new heading.
  car.vx = forwardX * forwardSpeed + rightX * sideSpeed;
  car.vy = forwardY * forwardSpeed + rightY * sideSpeed;
  car.slide = sideSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // --- walls: the road edge is a soft wall that scrapes, sparks and slows ---
  car.scraping = false;
  if (Math.abs(car.lateralOffset) > CAR.wallAt) {
    const sample = geometry.samples[car.sampleHint];
    const push = Math.abs(car.lateralOffset) - CAR.wallAt;
    const nx = -sample.tangentY;
    const ny = sample.tangentX;
    const sign = car.lateralOffset > 0 ? -1 : 1;
    car.x += nx * sign * push;
    car.y += ny * sign * push;
    // Kill the outward velocity and bleed speed: a scrape, not a stop.
    const outward = car.vx * nx * sign + car.vy * ny * sign;
    if (outward > 0) {
      car.vx -= nx * sign * outward * 0.9;
      car.vy -= ny * sign * outward * 0.9;
    }
    const speedNow = Math.hypot(car.vx, car.vy);
    const bleed = speedNow > 1 ? Math.max(0, 1 - (CAR.wallScrape * dt) / speedNow) : 1;
    car.vx *= bleed;
    car.vy *= bleed;
    car.scraping = Math.hypot(car.vx, car.vy) > 40;
  }
  car.speed = Math.hypot(car.vx, car.vy);
}

/** Refresh a car's track position (nearest sample, distance along, lateral offset). */
export function updateTrackPosition(car, geometry, nearest) {
  const found = nearest(geometry, car.x, car.y, car.sampleHint);
  car.sampleHint = found.index;
  car.distanceAlong = geometry.samples[found.index].distance;
  car.lateralOffset = found.lateral;
}

/** Push two overlapping cars apart so the field cannot drive through itself.
 * The minimum gap leaves daylight between bumpers (a car's length plus a little),
 * so a nose-to-tail queue reads as four cars, not one pile. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1;
  const overlap = CAR.length * 1.1 - distance;
  if (overlap <= 0) return;
  const pushX = (dx / distance) * (overlap / 2);
  const pushY = (dy / distance) * (overlap / 2);
  a.x -= pushX;
  a.y -= pushY;
  b.x += pushX;
  b.y += pushY;
  // Trade a little speed so a shunt reads as a bump, not a teleport.
  const exchange = 14;
  a.vx -= pushX * exchange * 0.02;
  a.vy -= pushY * exchange * 0.02;
  b.vx += pushX * exchange * 0.02;
  b.vy += pushY * exchange * 0.02;
}

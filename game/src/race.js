// The race itself: the countdown, the laps, the positions, the clock. It owns no
// drawing and no input; it steps the cars through physics, counts laps off the
// centreline distance with checkpoints (so cutting the course never counts), and
// reports what happened as events the caller can announce or show.

import { RACE, STEP } from './config.js';
import { createCarState, stepCar, separateCars, updateTrackPosition } from './physics.js';
import { nearestSample } from './trackGeometry.js';
import { createAiDriver, driveAi, driveAutopilot } from './aiDriver.js';
import { createRandom } from './random.js';

export const RACE_COUNTDOWN = 0;
export const RACE_RUNNING = 1;
export const RACE_FINISHED = 2;

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_POSITION = 4;

/**
 * Start a race on `geometry` with the player's car `playerDef` and the other
 * `carDefs` as AI. `seed` fixes the AI personalities and the start wobble.
 */
export function createRace(geometry, playerDef, carDefs, seed) {
  const random = createRandom(seed);
  const cars = [];
  const defs = [playerDef, ...carDefs];
  for (let i = 0; i < defs.length; i += 1) {
    const car = createCarState(defs[i], geometry.startPose, i);
    car.lap = 0;
    cars.push(car);
  }
  const drivers = cars.map((car, i) => (i === 0 ? null : createAiDriver(random, 0.75 + random() * 0.25)));
  const state = {
    geometry,
    cars,
    drivers,
    random,
    phase: RACE_COUNTDOWN,
    countdown: RACE.countdownSeconds,
    time: 0,
    lap: 1,
    /** Total progress per car, for positions: laps * lapLength + distanceAlong. */
    progress: cars.map(() => 0),
    positions: cars.map((_, i) => i + 1),
    checkpointsHit: cars.map(() => [false, false, false]),
    lapTimes: cars.map(() => []),
    lapStartTime: cars.map(() => 0),
    bestLap: cars.map(() => null),
    finished: cars.map(() => false),
    finishTimes: cars.map(() => null),
    playerFinished: false,
    playerFinishTime: null,
    message: '',
    messageTimer: 0,
  };
  return state;
}

/**
 * One car's progress along the whole race. Before a car has crossed the start
 * line, its distance sits near the end of the lap (the grid is behind the line);
 * that reads as a negative progress, so the grid order is the race order.
 */
function raceProgress(state, car) {
  let distance = car.distanceAlong;
  if (!car.started && distance > state.geometry.lapLength * 0.5) distance -= state.geometry.lapLength;
  return (car.lap ?? 0) * state.geometry.lapLength + distance;
}

/**
 * One fixed step of the race. `playerDrive` is the player's input; during the
 * countdown the cars hold still. Returns an event bitmask.
 */
export function stepRace(state, playerDrive, dt = STEP) {
  let events = 0;
  if (state.phase === RACE_COUNTDOWN) {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.phase = RACE_RUNNING;
      state.message = 'GO!';
      state.messageTimer = 1.0;
    }
    return events;
  }
  if (state.phase === RACE_FINISHED) return events;
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;

  const { geometry, cars } = state;
  // Positions first: each car's progress along the whole race.
  for (let i = 0; i < cars.length; i += 1) {
    const car = cars[i];
    updateTrackPosition(car, geometry, nearestSample);
    state.progress[i] = raceProgress(state, car);
  }
  for (let i = 0; i < cars.length; i += 1) {
    const car = cars[i];
    let drive = playerDrive;
    if (i > 0) {
      const rivalGap = state.progress[i] - state.progress[0];
      drive = driveAi(car, state.drivers[i], geometry, rivalGap, state.random, dt);
    } else if (state.playerFinished) {
      // The player is home: the autopilot brings their car around while the
      // field finishes, so the results table holds real times, not blanks.
      drive = driveAutopilot(car, geometry, state.random);
    }
    stepCar(car, drive, geometry, dt);
    updateTrackPosition(car, geometry, nearestSample);
    state.progress[i] = raceProgress(state, car);
    if (i === 0) events |= countLap(state, 0);
    else countLap(state, i);
  }
  // Cars cannot occupy each other.
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) separateCars(cars[i], cars[j]);
  }
  updatePositions(state);
  if (state.finished[0] && !state.playerFinished) {
    state.playerFinished = true;
    state.playerFinishTime = state.time;
    state.message = 'FINISH!';
    state.messageTimer = 1.6;
  }
  if (state.playerFinished) {
    const allDone = state.finished.every(Boolean);
    const cooldown = state.time - state.playerFinishTime;
    if (allDone || cooldown > 25) {
      // Stragglers get an estimated finish from their remaining distance.
      for (let i = 0; i < cars.length; i += 1) {
        if (!state.finished[i]) {
          const remaining =
            geometry.lapLength * (RACE.laps - (cars[i].lap ?? 0)) - cars[i].distanceAlong;
          state.finished[i] = true;
          state.finishTimes[i] = state.time + Math.max(0, remaining) / 220;
        }
      }
      updatePositions(state);
      state.phase = RACE_FINISHED;
      events |= EVENT_FINISH;
    }
  }
  return events;
}

/** Lap counting with checkpoints: a lap only counts after all three were passed. */
function countLap(state, index) {
  const car = state.cars[index];
  const lapLength = state.geometry.lapLength;
  const previous = car.lap ?? 0;
  // Track the car's lap from its own distance wrap, guarded by checkpoints.
  if (car.previousDistance === undefined) car.previousDistance = car.distanceAlong;
  const checkpoints = state.checkpointsHit[index];
  for (let c = 0; c < 3; c += 1) {
    const mark = state.geometry.checkpoints[c];
    if (crossed(car.previousDistance, car.distanceAlong, mark, lapLength)) checkpoints[c] = true;
  }
  let events = 0;
  if (crossed(car.previousDistance, car.distanceAlong, 0, lapLength)) {
    car.started = true;
    if (checkpoints[0] && checkpoints[1] && checkpoints[2]) {
      car.lap = previous + 1;
      const lapTime = state.time - state.lapStartTime[index];
      state.lapTimes[index].push(lapTime);
      state.lapStartTime[index] = state.time;
      if (state.bestLap[index] === null || lapTime < state.bestLap[index]) state.bestLap[index] = lapTime;
      state.checkpointsHit[index] = [false, false, false];
      events |= EVENT_LAP;
      if (car.lap === RACE.laps) {
        state.finished[index] = true;
        state.finishTimes[index] = state.time;
      } else if (index === 0) {
        state.message = car.lap + 1 === RACE.laps ? 'FINAL LAP!' : `LAP ${car.lap + 1}/${RACE.laps}`;
        state.messageTimer = 1.6;
      }
    }
  }
  car.previousDistance = car.distanceAlong;
  return events;
}

/** True when the car passed `mark` going forward between two distance readings. */
function crossed(previous, current, mark, lapLength) {
  if (previous <= current) return previous < mark && current >= mark;
  // Wrapped past the start line: the mark is either above previous or below current.
  return (previous < mark && mark < lapLength) || (mark >= 0 && current >= mark && mark < previous);
}

/** Rank the cars: a finished car places by its finish time, ahead of any car still racing. */
function updatePositions(state) {
  const order = state.cars.map((_, i) => i).sort((a, b) => {
    if (state.finished[a] !== state.finished[b]) return state.finished[a] ? -1 : 1;
    if (state.finished[a]) return state.finishTimes[a] - state.finishTimes[b];
    return state.progress[b] - state.progress[a];
  });
  for (let rank = 0; rank < order.length; rank += 1) state.positions[order[rank]] = rank + 1;
}

/** The player's current lap (1-based, capped at the race length). */
export function playerLap(state) {
  return Math.min((state.cars[0].lap ?? 0) + 1, RACE.laps);
}

/** The player's position (1-based). */
export function playerPosition(state) {
  return state.positions[0];
}

/** The standings as car indices, best first. */
export function standings(state) {
  return state.cars.map((_, i) => i).sort((a, b) => {
    if (state.finished[a] !== state.finished[b]) return state.finished[a] ? -1 : 1;
    const timeA = state.finishTimes[a] ?? Infinity;
    const timeB = state.finishTimes[b] ?? Infinity;
    if (timeA !== timeB) return timeA - timeB;
    return state.progress[b] - state.progress[a];
  });
}

/** Format seconds as M:SS.mmm. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

// Krakatau Rush — boot and the one loop. Input is read every frame, the race
// advances in fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between four screens: title (pick a track and a car), race (countdown, then
// three laps), paused, and results.
//
// ?seed=N fixes the AI personalities. ?shot=start|race|overtake|finish (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP, BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { TRACKS, trackById } from './tracks.js';
import { CARS, carById } from './cars.js';
import { buildTrackGeometry } from './trackGeometry.js';
import { createRace, stepRace, RACE_FINISHED, EVENT_FINISH, playerPosition } from './race.js';
import { createParticles, stepParticles, emitCarParticles } from './particles.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_MUTE, ACTION_LEFT, ACTION_RIGHT } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_RESULTS } from './render.js';
import { stageShot, SHOTS } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

/** The current pick: a track index and a car index into TRACKS and CARS. */
const selection = { trackIndex: 0, carIndex: 0 };

/** Geometry and backdrop for the selected track, rebuilt when it changes. */
let geometry = null;
let track = TRACKS[0];
function selectTrack(index) {
  selection.trackIndex = (index + TRACKS.length) % TRACKS.length;
  track = TRACKS[selection.trackIndex];
  geometry = buildTrackGeometry(track);
  renderer.setTrack(track, geometry, 7);
}
selectTrack(0);

/** The AI field: the three cars the player did not pick. */
function aiCars() {
  return CARS.filter((_, i) => i !== selection.carIndex);
}

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '') || null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const shotDef = SHOTS.find((shot) => shot.query.includes(`shot=${name}`)) ?? {};
  const shotTrack = shotDef.trackId ? trackById(shotDef.trackId) : track;
  const shotGeometry = shotTrack === track ? geometry : buildTrackGeometry(shotTrack);
  renderer.setTrack(shotTrack, shotGeometry, 7);
  const playerCar = shotDef.carId ? carById(shotDef.carId) : CARS[1];
  const secondsParam = Number.parseFloat(params.get('seconds') ?? '');
  const staged = stageShot(
    name, shotGeometry, shotTrack, playerCar, CARS.filter((car) => car !== playerCar), seed,
    Number.isFinite(secondsParam) ? secondsParam : undefined,
  );
  const race = staged.race;
  const screen = staged.screen === 'results' ? SCREEN_RESULTS : SCREEN_PLAY;
  let painted = 0;
  function paint() {
    renderer.draw({
      screen,
      race,
      particles: staged.particles,
      track: shotTrack,
      trackIndex: selection.trackIndex,
      carIndex: selection.carIndex,
      bestLap: readBest(),
      demoRace: null,
    });
    input.setRegions(renderer.takeRegions());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let race = null;
  let particles = null;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // A parked grid on the title screen, so the menu sits on the real track.
  function demoRace() {
    const demo = createRace(geometry, CARS[selection.carIndex], aiCars(), 7);
    return demo;
  }

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race = createRace(geometry, CARS[selection.carIndex], aiCars(), seed);
    particles = createParticles(race.random);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.start();
    announce(`Racing on ${track.name}. Three laps.`);
  }

  function finishRace() {
    screen = SCREEN_RESULTS;
    const bestLap = race.bestLap[0];
    if (bestLap !== null && (best === null || bestLap < best)) {
      best = bestLap;
      saveBest(bestLap);
    }
    announce(`Finished P${playerPosition(race)}. Press Enter to race again.`);
  }

  function backToTitle() {
    race = null;
    screen = SCREEN_TITLE;
    announce('Krakatau Rush. Pick a track and a car, then start the race.');
  }

  function handleTitleInput(actions, click) {
    if (click !== null) {
      if (click.startsWith('track-')) selectTrack(Number.parseInt(click.slice(6), 10));
      else if (click.startsWith('car-')) selection.carIndex = Number.parseInt(click.slice(4), 10);
      else if (click === 'start') startRace();
      return;
    }
    if (actions & ACTION_LEFT) selection.carIndex = (selection.carIndex + CARS.length - 1) % CARS.length;
    if (actions & ACTION_RIGHT) selection.carIndex = (selection.carIndex + 1) % CARS.length;
    if (actions & ACTION_CONFIRM) startRace();
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (screen === SCREEN_TITLE) {
      handleTitleInput(actions, click);
      return;
    }
    if (screen === SCREEN_RESULTS) {
      if (click === 'again' || actions & ACTION_CONFIRM) startRace();
      else if (click === 'canvas' || actions & ACTION_PAUSE) backToTitle();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_PLAY;
      else if (click === 'canvas') backToTitle();
      return;
    }
    // SCREEN_PLAY.
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  }

  function step() {
    if (!race || race.phase === RACE_FINISHED) return;
    const events = stepRace(race, input.drive());
    for (const car of race.cars) emitCarParticles(particles, car);
    stepParticles(particles, STEP);
    if (events & EVENT_FINISH) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY && race) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      audio.update(race.cars[0].speed, 430);
    } else {
      accumulator = 0;
    }
    const view = {
      screen,
      race,
      particles: particles ?? createParticles(createRandom(7)),
      track,
      trackIndex: selection.trackIndex,
      carIndex: selection.carIndex,
      bestLap: best,
      demoRace: screen === SCREEN_TITLE ? demoRace() : null,
    };
    renderer.draw(view);
    input.setRegions(renderer.takeRegions());
  }

  // Leaving the tab pauses a running race rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  // The T key returns to the title screen from pause or results.
  window.addEventListener('keydown', (event) => {
    if ((event.key === 't' || event.key === 'T') && (screen === SCREEN_PAUSED || screen === SCREEN_RESULTS)) {
      backToTitle();
    }
  });

  announce('Krakatau Rush. Pick a track and a car, then start the race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

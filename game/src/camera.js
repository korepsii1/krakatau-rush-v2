// The chase camera: it follows the player's car up close instead of showing the
// whole circuit at once, so the cars read big in the frame (about 3x the size of
// the old full-track view). It looks ahead along the car's nose so the next corner
// stays visible, eases out a little with speed, and shakes a touch when the car
// scrapes a wall or slides — all from the race state alone, so a staged shot is
// the same every time it is rendered.

import { VIEW, CAR } from './config.js';
import { WORLD } from './tracks.js';

/** How close the chase camera sits: the car is ~90 px long on screen. */
const CHASE_ZOOM = 2.25;
/** How far the camera pulls back at top speed, so speed reads as space opening up. */
const ZOOM_SPEED_PULLBACK = 0.16;
/** How far ahead of the car the camera looks, in world units: near the car when
 * slow (so the grid and the cars behind stay in frame), further ahead at speed. */
const LOOKAHEAD_SLOW = 50;
const LOOKAHEAD_FAST = 180;

export function createCamera() {
  return {
    /** Centre of the view in world units; null until the first frame snaps to the car. */
    cx: null,
    cy: null,
    zoom: CHASE_ZOOM,
    /** Frame counter: the shake is a function of this, never of wall-clock time. */
    step: 0,
  };
}

/**
 * Ease the camera toward the player's car. `snap` puts it straight on the car
 * (the first frame of a staged shot); otherwise it chases smoothly.
 */
export function updateCamera(camera, race, dt, snap = false) {
  const player = race.cars[0];
  const speedRatio = Math.min(1, player.speed / (CAR.topSpeed * 1.1));
  const lookahead = LOOKAHEAD_SLOW + speedRatio * (LOOKAHEAD_FAST - LOOKAHEAD_SLOW);
  const aheadX = player.x + Math.cos(player.angle) * lookahead;
  const aheadY = player.y + Math.sin(player.angle) * lookahead;
  const targetZoom = CHASE_ZOOM * (1 - speedRatio * ZOOM_SPEED_PULLBACK);
  if (camera.cx === null || snap) {
    camera.cx = aheadX;
    camera.cy = aheadY;
    camera.zoom = targetZoom;
    camera.step = 0;
    return;
  }
  const ease = 1 - Math.exp(-dt * 5);
  camera.cx += (aheadX - camera.cx) * ease;
  camera.cy += (aheadY - camera.cy) * ease;
  camera.zoom += (targetZoom - camera.zoom) * (1 - Math.exp(-dt * 2.5));
  camera.step += 1;
  clampToWorld(camera);
}

/** Keep the view inside the world so no frame shows void past the edge. */
function clampToWorld(camera) {
  const halfW = VIEW.width / 2 / camera.zoom;
  const halfH = VIEW.height / 2 / camera.zoom;
  const minX = Math.min(halfW, WORLD.width / 2);
  const minY = Math.min(halfH, WORLD.height / 2);
  camera.cx = Math.max(minX, Math.min(WORLD.width - minX, camera.cx));
  camera.cy = Math.max(minY, Math.min(WORLD.height - minY, camera.cy));
}

/**
 * The transform the renderer applies: centre + zoom, plus a small deterministic
 * shake while the player scrapes a wall or drifts hard.
 */
export function cameraTransform(camera, race) {
  let shakeX = 0;
  let shakeY = 0;
  if (race) {
    const player = race.cars[0];
    const strength = player.scraping ? 5 : player.drifting ? 2.5 : 0;
    if (strength > 0) {
      // A hash of the frame counter: the same step always shakes the same way.
      const a = Math.sin(camera.step * 12.9898) * 43758.5453;
      const b = Math.sin(camera.step * 78.233 + 1.7) * 12543.1234;
      shakeX = (a - Math.floor(a) - 0.5) * 2 * strength;
      shakeY = (b - Math.floor(b) - 0.5) * 2 * strength;
    }
  }
  return { cx: camera.cx ?? WORLD.width / 2, cy: camera.cy ?? WORLD.height / 2, zoom: camera.zoom, shakeX, shakeY };
}

/** The old full-track view, kept for the title screen backdrop. */
export function overviewTransform(race) {
  const base = Math.min(VIEW.width / WORLD.width, VIEW.height / WORLD.height);
  let cx = WORLD.width / 2;
  let cy = WORLD.height / 2;
  let zoom = base;
  if (race) {
    const player = race.cars[0];
    cx += (player.x - cx) * 0.16;
    cy += (player.y - cy) * 0.16;
    zoom = base * (1 + Math.min(1, player.speed / (CAR.topSpeed * 1.1)) * 0.07);
  }
  return { cx, cy, zoom, shakeX: 0, shakeY: 0 };
}

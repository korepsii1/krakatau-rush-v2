// Krakatau Rush: every tunable number in one place. The canvas is a fixed 1280x720
// stage; the world is a single top-down circuit a little larger than the stage, and
// the chase camera shows a slice of it up close, with a minimap for the whole track.
export const VIEW = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const RACE = {
  laps: 3,
  cars: 4,
  countdownSeconds: 3,
  /** World units per second shown as one km/h on the speed readout. */
  kmhPerUnit: 0.6,
};

// --- car physics (world units are roughly pixels at zoom 1) ---
export const CAR = {
  length: 40,
  width: 21,
  /** Forward acceleration, units/s^2. */
  accel: 300,
  /** Braking, units/s^2. */
  brake: 460,
  /** Reversing, units/s^2. */
  reverseAccel: 170,
  /** Top speed, units/s (x kmhPerUnit = km/h on the dial). */
  topSpeed: 430,
  /** Steering angle at standstill, radians; it shrinks as speed grows. */
  steerMax: 0.62,
  /** Speed above which steering is at its minimum. */
  steerFullSpeed: 320,
  steerMin: 0.16,
  /** How fast sideways slide is killed on tarmac (per second). */
  gripRoad: 6.5,
  /** Same, while the handbrake is held: the car slides instead of gripping. */
  gripDrift: 1.8,
  /** Same, off the road: loose and slow. */
  gripOffRoad: 4.0,
  /** Extra drag off the road, per second. */
  dragOffRoad: 1.6,
  /** Rolling drag on the road, per second. */
  dragRoad: 0.12,
  /** Speed lost per second while scraping a wall. */
  wallScrape: 190,
  /** How far from the centreline the tarmac ends (road half width + margin). */
  offRoadAt: 58,
  /** How far from the centreline the wall bites. */
  wallAt: 74,
};

export const TRACK = {
  /** Half the road width, units. */
  halfWidth: 52,
  /** How many samples the centreline is resampled into. */
  samples: 720,
};

// --- look ---
export const COLORS = {
  grassA: '#2f7a2e',
  grassB: '#2a6e2b',
  grassPatch: '#3f9440',
  grassDark: '#245c24',
  sand: '#c9a86a',
  sandDark: '#b08d55',
  road: '#33373d',
  roadEdge: '#e8e8e8',
  curbRed: '#d23b2e',
  curbWhite: '#f2f2f2',
  centreDash: '#f5c542',
  startLine: '#111111',
  volcano: '#5a3a2c',
  volcanoSlope: '#7a4e38',
  volcanoCrater: '#2a1a12',
  lava: '#ff7a1a',
  lavaCore: '#ffd23e',
  lavaDeep: '#c22e00',
  water: '#2f7fb8',
  hudPanel: 'rgba(10, 14, 20, 0.72)',
  hudText: '#ffffff',
  hudAccent: '#ffd23e',
};

export const BEST_KEY = 'krakatau-rush-best-lap-v1';

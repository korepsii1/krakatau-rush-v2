// A tiny seeded random generator (mulberry32) so a race, a replay and a screenshot
// staged from the same seed always play out the same way. No Math.random anywhere in
// the simulation: the only unseeded numbers are cosmetic particle jitter, which also
// draws from this generator so staged shots are byte-identical frame to frame.

/** A function returning a float in [0, 1) from an integer seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max) from `random`. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** One of `items`, picked by `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

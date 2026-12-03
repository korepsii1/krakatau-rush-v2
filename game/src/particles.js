// Everything that shows speed and contact without sound: skid marks that stay on
// the road, tyre smoke that puffs and fades, sparks when a car scrapes the wall,
// and dust kicked up off the road. All of it is drawn from the same seeded random
// as the race, so a staged screenshot is the same every time.

export function createParticles(random) {
  return {
    random,
    /** Skid marks: short dark segments laid by sliding tyres, fading slowly. */
    skids: [],
    /** Smoke and dust puffs: circles that grow and fade. */
    puffs: [],
    /** Sparks: short bright streaks with a velocity. */
    sparks: [],
  };
}

/** Drop a skid segment under a sliding rear tyre; called every step while drifting. */
export function addSkid(particles, x, y, angle, strength) {
  if (particles.skids.length > 420) particles.skids.shift();
  particles.skids.push({ x, y, angle, strength, life: 1 });
}

/** A puff of tyre smoke at (x, y), drifting up-left and growing — big enough to read at chase-camera zoom, small enough not to bury the cars. */
export function addSmoke(particles, x, y) {
  if (particles.puffs.length > 70) particles.puffs.shift();
  const random = particles.random;
  particles.puffs.push({
    x: x + (random() - 0.5) * 12,
    y: y + (random() - 0.5) * 12,
    vx: (random() - 0.5) * 16,
    vy: -14 - random() * 18,
    radius: 6 + random() * 6,
    life: 1,
  });
}

/** A burst of sparks where a car scrapes the wall. */
export function addSparks(particles, x, y, angle) {
  const random = particles.random;
  for (let i = 0; i < 5; i += 1) {
    if (particles.sparks.length > 70) particles.sparks.shift();
    const spread = angle + (random() - 0.5) * 1.6;
    const speed = 120 + random() * 180;
    particles.sparks.push({
      x,
      y,
      vx: Math.cos(spread) * speed,
      vy: Math.sin(spread) * speed,
      life: 1,
    });
  }
}

/** Dust kicked up when a car runs off the road. */
export function addDust(particles, x, y) {
  if (particles.puffs.length > 90) particles.puffs.shift();
  const random = particles.random;
  particles.puffs.push({
    x: x + (random() - 0.5) * 16,
    y: y + (random() - 0.5) * 16,
    vx: (random() - 0.5) * 20,
    vy: (random() - 0.5) * 20,
    radius: 6 + random() * 7,
    life: 0.8,
    dust: true,
  });
}

/** Age every particle one step; skids fade far slower than smoke and sparks. */
export function stepParticles(particles, dt) {
  for (const skid of particles.skids) skid.life -= dt * 0.05;
  particles.skids = particles.skids.filter((skid) => skid.life > 0);
  for (const puff of particles.puffs) {
    puff.x += puff.vx * dt;
    puff.y += puff.vy * dt;
    puff.radius += 30 * dt;
    puff.life -= dt * 1.4;
  }
  particles.puffs = particles.puffs.filter((puff) => puff.life > 0);
  for (const spark of particles.sparks) {
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.vx *= 1 - 3 * dt;
    spark.vy *= 1 - 3 * dt;
    spark.life -= dt * 3.2;
  }
  particles.sparks = particles.sparks.filter((spark) => spark.life > 0);
}

/**
 * Feed the particles from one car's state this step: skids and smoke while it
 * drifts, sparks while it scrapes, dust while it runs off the road.
 */
export function emitCarParticles(particles, car) {
  // A hard slide lays rubber whether the handbrake is in or not; a drift adds smoke.
  if (car.drifting || Math.abs(car.slide) > 18) {
    const back = 14;
    const rearX = car.x - Math.cos(car.angle) * back;
    const rearY = car.y - Math.sin(car.angle) * back;
    const sideX = -Math.sin(car.angle);
    const sideY = Math.cos(car.angle);
    addSkid(particles, rearX + sideX * 8, rearY + sideY * 8, car.angle, 0.9);
    addSkid(particles, rearX - sideX * 8, rearY - sideY * 8, car.angle, 0.9);
    if (car.drifting || Math.abs(car.slide) > 55) addSmoke(particles, rearX, rearY);
  }
  if (car.scraping) {
    const side = car.lateralOffset > 0 ? 1 : -1;
    const edgeX = car.x + -Math.sin(car.angle) * side * 10;
    const edgeY = car.y + Math.cos(car.angle) * side * 10;
    addSparks(particles, edgeX, edgeY, car.angle + Math.PI / 2);
  }
  if (car.offRoad && car.speed > 120) addDust(particles, car.x, car.y);
}

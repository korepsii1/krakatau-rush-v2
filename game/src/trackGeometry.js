// The circuit's geometry: a closed Catmull-Rom spline through the track's control
// points, resampled into evenly spaced points with a tangent, a curvature and a
// distance-along-track for each. Everything else — the road drawing, the lap counting,
// the AI's racing line — reads from this one table.

import { TRACK } from './config.js';

/**
 * Build the sampled centreline for a track definition. Returns the samples, the lap
 * length, the start pose (position + heading on the start straight) and the three
 * checkpoint distances that stop a driver cutting the course to fake a lap.
 */
export function buildTrackGeometry(track) {
  const points = track.controlPoints;
  const count = points.length;
  const raw = [];
  const subdivisions = 24;
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let step = 0; step < subdivisions; step += 1) {
      const t = step / subdivisions;
      raw.push(catmullRom(p0, p1, p2, p3, t));
    }
  }
  // Resample to even spacing so "distance along track" is a simple index lookup.
  const samples = resampleEvenly(raw, TRACK.samples);
  let lapLength = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const next = samples[(i + 1) % samples.length];
    const dx = next.x - samples[i].x;
    const dy = next.y - samples[i].y;
    const segment = Math.hypot(dx, dy);
    samples[i].distance = lapLength;
    samples[i].tangentX = dx / (segment || 1);
    samples[i].tangentY = dy / (segment || 1);
    lapLength += segment;
  }
  // Curvature from the turn of the tangent over a few samples ahead.
  const look = 6;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + look) % samples.length];
    const turn = Math.atan2(
      a.tangentX * b.tangentY - a.tangentY * b.tangentX,
      a.tangentX * b.tangentX + a.tangentY * b.tangentY,
    );
    const ahead = look * (lapLength / samples.length);
    samples[i].curvature = turn / ahead;
  }
  const start = samples[0];
  const startPose = {
    x: start.x,
    y: start.y,
    angle: Math.atan2(start.tangentY, start.tangentX),
  };
  return {
    samples,
    lapLength,
    startPose,
    checkpoints: [lapLength * 0.25, lapLength * 0.5, lapLength * 0.75],
    halfWidth: TRACK.halfWidth,
  };
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1[0] +
        (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y:
      0.5 *
      (2 * p1[1] +
        (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

function resampleEvenly(raw, targetCount) {
  // Walk the raw polyline and drop a point every (total length / targetCount).
  let total = 0;
  const lengths = [];
  for (let i = 0; i < raw.length; i += 1) {
    const next = raw[(i + 1) % raw.length];
    const segment = Math.hypot(next.x - raw[i].x, next.y - raw[i].y);
    lengths.push(segment);
    total += segment;
  }
  const step = total / targetCount;
  const out = [];
  let carried = 0;
  let index = 0;
  let distanceIntoSegment = 0;
  for (let n = 0; n < targetCount; n += 1) {
    const want = n * step;
    while (carried + lengths[index] < want) {
      carried += lengths[index];
      index = (index + 1) % raw.length;
      distanceIntoSegment = 0;
    }
    distanceIntoSegment = want - carried;
    const a = raw[index];
    const b = raw[(index + 1) % raw.length];
    const segment = lengths[index] || 1;
    const ratio = distanceIntoSegment / segment;
    out.push({
      x: a.x + (b.x - a.x) * ratio,
      y: a.y + (b.y - a.y) * ratio,
      distance: 0,
      tangentX: 1,
      tangentY: 0,
      curvature: 0,
    });
  }
  return out;
}

/**
 * The nearest centreline sample to (x, y), searching a window around `hint` (the
 * caller's last answer) so the scan stays cheap and never jumps across the track.
 * Returns { index, distance, lateral } where lateral is signed: positive is left of
 * the driving direction.
 */
export function nearestSample(geometry, x, y, hint) {
  const { samples } = geometry;
  const count = samples.length;
  const window = 48;
  let best = hint;
  let bestDistance = Infinity;
  for (let offset = -window; offset <= window; offset += 1) {
    const index = (hint + offset + count * 2) % count;
    const sample = samples[index];
    const dx = x - sample.x;
    const dy = y - sample.y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  const sample = samples[best];
  const dx = x - sample.x;
  const dy = y - sample.y;
  // Signed lateral offset: cross product of tangent and offset.
  const lateral = dx * -sample.tangentY + dy * sample.tangentX;
  return { index: best, distance: Math.sqrt(bestDistance), lateral };
}

/** The sample `distance` units ahead of sample `index` along the track. */
export function sampleAhead(geometry, index, distance) {
  const { samples, lapLength } = geometry;
  const step = lapLength / samples.length;
  const ahead = Math.round(distance / step);
  return samples[(index + ahead) % samples.length];
}

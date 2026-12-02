// Ember Ridge: the closed-loop track. A Catmull-Rom loop through control points
// gives the ridge its memorable shape — a long fast straight, a tight hairpin at
// the top, and a sweeping downhill S — sampled into a dense centreline polyline
// so lap progress, steering help and the renderer all share one truth.
import { createRandom } from './random.js';

export const TRACK_HALF_WIDTH = 62;
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 700;

// Control points of the loop, clockwise from the start/finish straight.
const CONTROL_POINTS = [
  [240, 184], [470, 123], [760, 118], [1010, 162], [1125, 289],
  [1075, 455], [890, 564], [650, 582], [430, 547], [205, 477], [150, 319],
];

// Boost pads sit on the racing line: hit one cleanly and you surge.
const BOOST_FRACTIONS = [0.16, 0.5, 0.79];
// Ember gravel zones: sandy patches on the asphalt where grip falls away.
const GRIP_ZONES = [
  { from: 0.31, to: 0.38 },
  { from: 0.66, to: 0.73 },
];
const BOOST_LENGTH = 52;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function sampleCentreline() {
  const points = [];
  const n = CONTROL_POINTS.length;
  const stepsPerSegment = 36;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < stepsPerSegment; s += 1) {
      const t = s / stepsPerSegment;
      points.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }
  return points;
}

// Build the track once: sampled centreline, cumulative lengths, boost pads,
// grip zones and deterministic trackside decoration (trees and rocks).
export function buildTrack(seed) {
  const points = sampleCentreline();
  const cumulative = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cumulative.push(cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cumulative[points.length];
  const random = createRandom(seed);
  const decorations = [];
  for (let i = 0; i < 90; i += 1) {
    const x = 40 + random() * (WORLD_WIDTH - 80);
    const y = 40 + random() * (WORLD_HEIGHT - 80);
    const near = nearestSample({ points, cumulative, length }, x, y);
    if (near.distance < TRACK_HALF_WIDTH + 26) continue;
    decorations.push({
      x, y,
      size: 7 + random() * 13,
      kind: random() < 0.72 ? 'tree' : 'rock',
    });
  }
  return {
    points,
    cumulative,
    length,
    halfWidth: TRACK_HALF_WIDTH,
    boostPads: BOOST_FRACTIONS.map((fraction) => ({
      distance: fraction * length,
      length: BOOST_LENGTH,
    })),
    gripZones: GRIP_ZONES.map((zone) => ({
      from: zone.from * length,
      to: zone.to * length,
    })),
    decorations,
  };
}

// Wrap a distance onto [0, length).
export function wrapDistance(track, distance) {
  let d = distance % track.length;
  if (d < 0) d += track.length;
  return d;
}

// Centreline point and heading at a distance along the track.
export function pointAtDistance(track, distance) {
  const d = wrapDistance(track, distance);
  const pts = track.points;
  let lo = 0;
  let hi = track.cumulative.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cumulative[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[(lo + 1) % pts.length];
  const span = track.cumulative[lo + 1] - track.cumulative[lo] || 1;
  const t = (d - track.cumulative[lo]) / span;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

// Closest centreline sample to (x, y): index and straight-line distance.
export function nearestSample(track, x, y) {
  let bestIndex = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < track.points.length; i += 1) {
    const p = track.points[i];
    const dx = p.x - x;
    const dy = p.y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDistance) {
      bestDistance = dist;
      bestIndex = i;
    }
  }
  return { index: bestIndex, distance: Math.sqrt(bestDistance) };
}

// Distance along the track of the sample nearest (x, y).
export function distanceAlong(track, x, y) {
  const near = nearestSample(track, x, y);
  return track.cumulative[near.index];
}

export function isOnTrack(track, x, y) {
  return nearestSample(track, x, y).distance <= track.halfWidth;
}

export function onBoostPad(track, x, y) {
  const d = distanceAlong(track, x, y);
  const lateral = nearestSample(track, x, y).distance;
  if (lateral > track.halfWidth) return false;
  return track.boostPads.some((pad) => {
    const rel = wrapDistance(track, d - pad.distance);
    return rel < pad.length;
  });
}

export function inGripZone(track, x, y) {
  const d = distanceAlong(track, x, y);
  const lateral = nearestSample(track, x, y).distance;
  if (lateral > track.halfWidth) return false;
  return track.gripZones.some((zone) => d >= zone.from && d <= zone.to);
}

// How sharply the track turns a little way ahead: 0 on a straight, up to ~1
// in the hairpin. The autopilot and the braking hint both read this.
export function curvatureAhead(track, distance, ahead) {
  const now = pointAtDistance(track, distance).angle;
  const later = pointAtDistance(track, distance + ahead).angle;
  let diff = later - now;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

// The start/finish point: distance 0 on the centreline, facing along the track.
export function startPose(track) {
  const at = pointAtDistance(track, 0);
  return { x: at.x, y: at.y, angle: at.angle };
}

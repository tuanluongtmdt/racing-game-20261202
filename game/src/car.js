// One car: arcade physics with a drift feel. Speed lives along the heading,
// steering bites harder the faster you go (up to a point), grass drags you
// down, boost pads surge you, and ember gravel loosens the steering so the
// car slides wide if you stay on the throttle through it.
import { inGripZone, isOnTrack, nearestSample, onBoostPad } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

const ACCEL = 300;
const BRAKE = 520;
const REVERSE_MAX = 130;
const BASE_TOP_SPEED = 430;
const BOOST_TOP_SPEED = 580;
const BOOST_TIME = 1.1;
const OFF_TRACK_TOP_SPEED = 175;
const TURN_RATE = 2.9;

export function createCar(spec) {
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    number: spec.number,
    isPlayer: Boolean(spec.isPlayer),
    x: spec.x,
    y: spec.y,
    angle: spec.angle,
    speed: 0,
    boostTimer: 0,
    boostReady: true,
    drift: 0,
    offTrack: false,
    onGravel: false,
    progress: 0,
    lapProgress: 0,
    lapsDone: 0,
    finished: false,
    finishTime: null,
  };
}

// Advance one car a fixed step. `drive` is { throttle: -1..1, steer: -1..1,
// brake: boolean }. Returns nothing; the car is updated in place.
export function updateCar(car, drive, dt, track) {
  const onTrack = isOnTrack(track, car.x, car.y);
  car.offTrack = !onTrack;
  car.onGravel = onTrack && inGripZone(track, car.x, car.y);

  const topSpeed = car.boostTimer > 0
    ? BOOST_TOP_SPEED
    : (onTrack ? BASE_TOP_SPEED : OFF_TRACK_TOP_SPEED);

  if (drive.brake) {
    car.speed -= BRAKE * dt * Math.sign(car.speed || 1);
    if (Math.abs(car.speed) < 12) car.speed = 0;
  } else if (drive.throttle > 0) {
    const push = ACCEL * (onTrack ? 1 : 0.45) * drive.throttle;
    car.speed += push * dt;
  } else if (drive.throttle < 0) {
    car.speed += ACCEL * 0.55 * drive.throttle * dt;
    if (car.speed < -REVERSE_MAX) car.speed = -REVERSE_MAX;
  } else {
    car.speed -= car.speed * 0.6 * dt;
  }

  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - 500 * dt);
  if (car.speed < -REVERSE_MAX) car.speed = -REVERSE_MAX;

  // Steering: loose on gravel, dead when crawling, capped at high speed.
  const grip = car.onGravel ? 0.55 : 1;
  const speedFactor = Math.min(1, Math.abs(car.speed) / 170);
  const direction = car.speed >= 0 ? 1 : -1;
  const turn = drive.steer * TURN_RATE * grip * speedFactor * direction;
  car.angle += turn * dt;

  // Drift: the car slides a little sideways when turning hard at speed.
  const slide = Math.abs(drive.steer) * Math.min(1, Math.abs(car.speed) / BASE_TOP_SPEED);
  car.drift = car.drift * 0.9 + slide * 0.1;

  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  car.x += forwardX * car.speed * dt;
  car.y += forwardY * car.speed * dt;

  // Boost pads: crossing one with the wheels on the asphalt fires a surge.
  if (car.boostReady && onTrack && onBoostPad(track, car.x, car.y)) {
    car.boostTimer = BOOST_TIME;
    car.boostReady = false;
  }
  if (!onBoostPad(track, car.x, car.y)) car.boostReady = true;
  if (car.boostTimer > 0) car.boostTimer -= dt;

  // Lap progress: nearest centreline distance, unwrapped so laps accumulate.
  const near = nearestSample(track, car.x, car.y);
  const here = track.cumulative[near.index];
  let delta = here - car.lapProgress;
  const half = track.length / 2;
  if (delta > half) delta -= track.length;
  if (delta < -half) delta += track.length;
  // Ignore wild jumps (e.g. a car spun far off the track) so progress stays honest.
  if (Math.abs(delta) < 60) car.progress += delta;
  car.lapProgress = here;
}

// Speed in km/h for the HUD: 1 px/s reads as roughly 0.55 km/h at this scale.
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.55);
}

// Put a car back on the centreline facing the right way, keeping its lap
// progress: the recovery key for a driver who ends up in the trees.
export function resetCarToTrack(car, track) {
  const near = nearestSample(track, car.x, car.y);
  const point = track.points[near.index];
  const next = track.points[(near.index + 1) % track.points.length];
  car.x = point.x;
  car.y = point.y;
  car.angle = Math.atan2(next.y - point.y, next.x - point.x);
  car.speed = 0;
  car.boostTimer = 0;
}

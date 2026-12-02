// The race itself: countdown, 3 laps, lap times, rival drivers and the
// finish. The player and three rivals all race the same track; position is
// whoever has covered the most ground, laps included.
import { createCar, updateCar } from './car.js';
import { pointAtDistance, wrapDistance } from './track.js';

export const TOTAL_LAPS = 3;
export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const COUNTDOWN_SECONDS = 3;

// Four cars, told apart by colour, number and silhouette accent.
const ROSTER = [
  { name: 'YOU', color: '#ffcf3d', accent: '#1c1c22', number: 7, isPlayer: true, pace: 1.0 },
  { name: 'Mara', color: '#e5484d', accent: '#ffffff', number: 12, isPlayer: false, pace: 0.94 },
  { name: 'Juno', color: '#3da5ff', accent: '#ffffff', number: 23, isPlayer: false, pace: 0.97 },
  { name: 'Pip', color: '#7ee787', accent: '#1c1c22', number: 41, isPlayer: false, pace: 0.9 },
];

function gridPose(track, slot) {
  // Two rows on the start straight: the player starts at the back of the
  // grid, so every race begins as a fight through the field.
  const back = 26 + Math.floor(slot / 2) * 46;
  const side = slot % 2 === 0 ? -30 : 30;
  const centre = pointAtDistance(track, -back);
  const normal = { x: -Math.sin(centre.angle), y: Math.cos(centre.angle) };
  return {
    x: centre.x + normal.x * side,
    y: centre.y + normal.y * side,
    angle: centre.angle,
  };
}

export function createRace(track, seed) {
  const cars = ROSTER.map((spec, slot) => {
    const pose = gridPose(track, slot);
    const car = createCar({ ...spec, ...pose });
    car.lapProgress = wrapDistance(track, -26 - Math.floor(slot / 2) * 46);
    return car;
  });
  return {
    track,
    seed,
    cars,
    player: cars[0],
    phase: PHASE_TITLE,
    countdown: COUNTDOWN_SECONDS,
    countdownShown: 3,
    raceTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    message: '',
    messageTimer: 0,
    finishedOrder: [],
  };
}

export function playerPosition(race) {
  const ordered = [...race.cars].sort((a, b) => b.progress - a.progress);
  return ordered.indexOf(race.player) + 1;
}

export function startRace(race) {
  for (const car of race.cars) {
    car.speed = 0;
    car.progress = 0;
    car.lapsDone = 0;
    car.finished = false;
    car.finishTime = null;
  }
  race.raceTime = 0;
  race.lapStart = 0;
  race.lapTimes = [];
  race.bestLap = null;
  race.finishedOrder = [];
  race.phase = PHASE_COUNTDOWN;
  race.countdown = COUNTDOWN_SECONDS;
  race.countdownShown = 3;
  race.message = 'Get ready…';
  race.messageTimer = 1;
}

// Steer a rival toward a point ahead on the racing line, at its own pace.
function rivalDrive(race, car, dt) {
  const lookAhead = 130 + Math.abs(car.speed) * 0.35;
  const target = pointAtDistance(race.track, car.lapProgress + lookAhead);
  // Each rival holds its own line through the corners.
  const wobble = Math.sin(race.raceTime * 0.7 + car.number) * 22;
  const normal = { x: -Math.sin(target.angle), y: Math.cos(target.angle) };
  const tx = target.x + normal.x * wobble;
  const ty = target.y + normal.y * wobble;
  let diff = Math.atan2(ty - car.y, tx - car.x) - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  const pace = ROSTER.find((r) => r.number === car.number)?.pace ?? 0.93;
  const targetSpeed = 400 * pace * (0.96 + 0.04 * Math.sin(race.raceTime * 0.5 + car.number));
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = Math.abs(diff) > 0.9 && car.speed > 260;
  return { throttle, steer, brake };
}

function recordLap(race, car) {
  if (car.isPlayer) {
    const lapTime = race.raceTime - race.lapStart;
    race.lapTimes.push(lapTime);
    if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
    race.lapStart = race.raceTime;
  }
  if (!car.finished && car.lapsDone >= TOTAL_LAPS) {
    car.finished = true;
    car.finishTime = race.raceTime;
    race.finishedOrder.push(car);
    if (car.isPlayer) {
      race.phase = PHASE_FINISHED;
      race.message = 'Race finished!';
      race.messageTimer = 3;
    }
  }
}

// Advance the race one fixed step. `drive` is the player's input for this step.
export function updateRace(race, drive, dt) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown);
    if (shown !== race.countdownShown) {
      race.countdownShown = shown;
      race.message = shown > 0 ? String(shown) : 'GO!';
      race.messageTimer = 0.8;
    }
    if (race.countdown <= 0) {
      race.phase = PHASE_RACING;
      race.message = 'GO!';
      race.messageTimer = 0.8;
    }
    // Cars hold still on the grid until the lights go out.
    return;
  }
  if (race.phase !== PHASE_RACING) return;

  race.raceTime += dt;
  if (race.messageTimer > 0) race.messageTimer -= dt;

  for (const car of race.cars) {
    if (car.finished) continue;
    const input = car.isPlayer ? drive : rivalDrive(race, car, dt);
    const before = car.progress;
    updateCar(car, input, dt, race.track);
    // A lap is a full track length of forward progress.
    const laps = Math.floor(car.progress / race.track.length);
    if (laps > car.lapsDone) {
      car.lapsDone = laps;
      recordLap(race, car);
    }
    if (car.isPlayer && before < race.track.length && car.progress >= race.track.length && car.lapsDone === 1) {
      race.message = 'Lap 2 — keep it clean!';
      race.messageTimer = 2;
    }
  }
}

// Format seconds as M:SS.t for the HUD and the results screen.
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
}

// The lap the player is on now, clamped to the race total.
export function currentLapNumber(race) {
  return Math.min(TOTAL_LAPS, race.player.lapsDone + 1);
}

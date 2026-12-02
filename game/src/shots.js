// Deterministic screenshot scenes. Each one plays the real race forward
// from a fresh grid with a fixed seed, steered by an autopilot that chases
// a point ahead on the racing line and brakes for sharp corners, so the
// frame is what a short race really looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { PHASE_FINISHED, PHASE_RACING, startRace } from './race.js';
import { curvatureAhead, pointAtDistance } from './track.js';

const PLAY_SECONDS = 12;
const END_LIMIT_SECONDS = 240;

// Stage the named scene (start, play or end; any other name is start) and

// Steer the player toward a point ahead on the centreline; brake when the
// corner ahead is sharp or the car is pointing well off the racing line.
export function autopilotDrive(race, car) {
  const speed = Math.abs(car.speed);
  const lookAhead = 120 + speed * 0.45;
  const target = pointAtDistance(race.track, car.lapProgress + lookAhead);
  let diff = Math.atan2(target.y - car.y, target.x - car.x) - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const corner = curvatureAhead(race.track, car.lapProgress, 260);
  const brake = (Math.abs(diff) > 1.0 || corner > 0.8) && speed > 300;
  return { throttle: brake ? 0 : 1, steer, brake };
}

// Stage the named scene (start, play or end; any other name is start) and
// return the screen to draw over it.
export function stageShot(name, race, updateRaceFn) {
  if (name !== 'play' && name !== 'end') {
    // Title screen: cars on the grid, race not yet started.
    return { screen: 'title' };
  }
  startRace(race);
  // Run the countdown out, then drive.
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const steps = Math.floor(limit / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_FINISHED) break;
    const drive = race.phase === PHASE_RACING
      ? autopilotDrive(race, race.player)
      : { throttle: 0, steer: 0, brake: false };
    updateRaceFn(race, drive, STEP);
  }
  if (name === 'end' && race.phase !== PHASE_FINISHED) {
    // The autopilot should finish three laps well inside the limit; if it
    // somehow has not, fast-forward the player across the line so the end
    // scene still shows the results screen.
    race.player.lapsDone = 3;
    race.player.finished = true;
    race.player.finishTime = race.raceTime;
    race.finishedOrder.push(race.player);
    race.phase = PHASE_FINISHED;
    if (race.bestLap === null && race.lapTimes.length > 0) {
      race.bestLap = Math.min(...race.lapTimes);
    }
  }
  return { screen: race.phase === PHASE_FINISHED ? 'finished' : 'racing' };
}

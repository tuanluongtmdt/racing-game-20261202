// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, countdown, racing and finished screens.
//
// ?seed=N fixes the track decoration and the race. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { buildTrack } from './track.js';
import { createRace, PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, startRace, updateRace } from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RECOVER, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { resetCarToTrack } from './car.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack(seed);
const race = createRace(track, seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    const saved = window.localStorage.getItem(BEST_KEY);
    return saved === null ? null : Number.parseFloat(saved);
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
  const scene = stageShot(name, race, updateRace);
  if (race.bestLap === null) {
    const saved = readBest();
    if (saved !== null) race.bestLap = saved;
  }
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = PHASE_TITLE;
  let paused = false;
  let accumulator = 0;
  let last = performance.now();
  const savedBest = readBest();
  if (savedBest !== null) race.bestLap = savedBest;

  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === PHASE_TITLE || screen === PHASE_FINISHED) {
        startRace(race);
        screen = PHASE_COUNTDOWN;
        announce('Race starting. 3, 2, 1…');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === PHASE_RACING) {
        paused = !paused;
        announce(paused ? 'Paused.' : 'Racing.');
      }
    }
    if (actions & ACTION_RECOVER) {
      if (screen === PHASE_RACING) {
        resetCarToTrack(race.player, track);
        announce('Back on the track.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (!paused && (screen === PHASE_COUNTDOWN || screen === PHASE_RACING)) {
      while (accumulator >= STEP && (screen === PHASE_COUNTDOWN || screen === PHASE_RACING)) {
        const before = race.phase;
        updateRace(race, input.drive(), STEP);
        if (race.phase === PHASE_RACING && before === PHASE_COUNTDOWN) screen = PHASE_RACING;
        if (race.phase === PHASE_FINISHED) {
          screen = PHASE_FINISHED;
          if (race.bestLap !== null) saveBest(race.bestLap);
          announce(`Finished! Total ${race.player.finishTime?.toFixed(1) ?? ''}s. Press Enter to race again.`);
        }
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen);
  }

  canvas.addEventListener('click', () => {
    if (screen === PHASE_TITLE || screen === PHASE_FINISHED) {
      startRace(race);
      screen = PHASE_COUNTDOWN;
      announce('Race starting. 3, 2, 1…');
    }
  });

  // Leaving the tab pauses a running race rather than letting rivals pull away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === PHASE_RACING) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Ember Ridge Grand Prix. Press Enter or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

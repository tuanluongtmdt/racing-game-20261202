# Ember Ridge Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/tuanluongtmdt/racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/tuanluongtmdt/racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Entry for the make.fun bounty **"Make the best racing game"**
($100, free to enter):
https://make.fun/bounty/best-racing-game-20261202-2000

## The game

**Ember Ridge Grand Prix** — an original top-down 2D canvas racing game.
Open `game/index.html` in any desktop browser and play: no build step, no
server, no network, no install. Serve it locally with `node serve.ts` and
open http://localhost:8080.

Race 3 laps around Ember Ridge, a closed loop with a long fast straight, a
tight hairpin and a sweeping downhill S, against three rivals — Mara, Juno
and Pip. You start at the back of the grid, so every race is a fight
through the field.

- **Boost pads** (cyan chevrons on the racing line) surge you forward —
  hit one cleanly and you pull away.
- **Ember gravel** (sandy patches on the asphalt) loosens your grip — stay
  on the throttle through it and you slide wide. The HUD warns you with
  a "LOOSE GRIP!" flag while you are on it.
- **Brake early for the hairpin** — clean lines win races.

The HUD shows the lap counter (LAP 1/3), race timer, best lap, speed in
km/h, your position out of 4, and a boost meter. The checkered band on the
start straight is the finish line: cross it after 3 laps to see your
results — total time, best lap and every lap time.

## How to play

- **↑ / W** — accelerate, **↓ / S** — brake / reverse
- **← → / A D** — steer
- **Space** — brake, **R** — recover to the track, **P** — pause
- **Enter** or click — start the race / race again

Deterministic screenshot scenes: `?shot=start|play|end&seed=1` stages the
title screen, a mid-race frame, or the results screen from the same seed.

## Files

- `game/index.html` — the page; `game/src/` — the game, split by job:
  `track.js` (the loop, boost pads, gravel), `car.js` (physics),
  `race.js` (laps, rivals, countdown), `render.js` (drawing + HUD),
  `input.js`, `shots.js` (screenshot scenes), `main.js` (boot + loop),
  `config.js`, `random.js`
- `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

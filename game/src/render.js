// Everything the player sees: the ridge, the track, the cars, the HUD and
// the title / results panels. All drawing is plain canvas 2D, no images, so
// every frame is a render of this file's code alone.
import { speedKmh } from './car.js';
import {
  PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, TOTAL_LAPS,
  currentLapNumber, formatTime, playerPosition,
} from './race.js';
import { pointAtDistance } from './track.js';

export const SCREEN_TITLE = PHASE_TITLE;
export const SCREEN_PLAY = PHASE_RACING;
export const SCREEN_OVER = PHASE_FINISHED;

const GRASS_A = '#2f7a33';
const GRASS_B = '#2a6e2e';

function drawTrackShape(ctx, track, width, color) {
  ctx.beginPath();
  track.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawDecorations(ctx, track) {
  for (const d of track.decorations) {
    if (d.kind === 'tree') {
      ctx.fillStyle = '#1d5c22';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2f8f3a';
      ctx.beginPath();
      ctx.arc(d.x - d.size * 0.2, d.y - d.size * 0.2, d.size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#8a8f96';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.size, d.size * 0.7, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBoostPads(ctx, track) {
  for (const pad of track.boostPads) {
    const at = pointAtDistance(track, pad.distance + pad.length / 2);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(at.angle);
    ctx.fillStyle = '#19d3e6';
    ctx.fillRect(-pad.length / 2, -track.halfWidth + 6, pad.length, track.halfWidth * 2 - 12);
    ctx.fillStyle = '#e8fbff';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-14 + i * 16, -26);
      ctx.lineTo(2 + i * 16, 0);
      ctx.lineTo(-14 + i * 16, 26);
      ctx.lineTo(-26 + i * 16, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawGripZones(ctx, track) {
  for (const zone of track.gripZones) {
    const mid = pointAtDistance(track, (zone.from + zone.to) / 2);
    const span = zone.to - zone.from;
    ctx.save();
    ctx.translate(mid.x, mid.y);
    ctx.rotate(mid.angle);
    ctx.fillStyle = 'rgba(214, 178, 110, 0.55)';
    ctx.fillRect(-span / 2, -track.halfWidth + 4, span, track.halfWidth * 2 - 8);
    ctx.fillStyle = 'rgba(120, 84, 32, 0.8)';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBER GRAVEL — LOOSE GRIP', 0, 0);
    ctx.restore();
  }
}

function drawFinishLine(ctx, track) {
  const at = pointAtDistance(track, 0);
  // The checkered band across the road: squares alternating along the track width.
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(at.angle + Math.PI / 2);
  const half = track.halfWidth;
  for (let i = 0; i < 10; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#f5f5f5' : '#141414';
      ctx.fillRect(-half + (i * half * 2) / 10, -12 + j * 12, (half * 2) / 10, 12);
    }
  }
  ctx.restore();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (car.boostTimer > 0) {
    // Deterministic flame flicker, driven by the boost timer, so the same
    // race state always paints the same frame.
    const flicker = 6 + 4 * Math.sin(car.boostTimer * 40);
    ctx.fillStyle = 'rgba(25, 211, 230, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-17, -9);
    ctx.lineTo(-34 - flicker, 0);
    ctx.lineTo(-17, 9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(-17, -8, 36, 20);
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-18, -9, 36, 18, 6);
  ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.fillRect(2, -7, 10, 14);
  ctx.fillStyle = '#dfe9f5';
  ctx.fillRect(-12, -7, 8, 14);
  ctx.fillStyle = car.isPlayer ? '#141414' : '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -8, 0);
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.moveTo(18, -6);
  ctx.lineTo(24, 0);
  ctx.lineTo(18, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, race) {
  const player = race.player;
  ctx.fillStyle = 'rgba(10, 14, 20, 0.82)';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LAP ${currentLapNumber(race)}/${TOTAL_LAPS}`, 24, 32);
  ctx.fillText(`TIME ${formatTime(race.raceTime)}`, 190, 32);
  ctx.fillText(`BEST ${formatTime(race.bestLap)}`, 420, 32);
  ctx.fillStyle = '#ffcf3d';
  ctx.fillText(`SPEED ${speedKmh(player)} km/h`, 640, 32);
  const position = playerPosition(race);
  ctx.fillStyle = position === 1 ? '#7ee787' : '#ffffff';
  ctx.fillText(`POS ${position}/4`, 900, 32);
  // Boost meter: full while a pad surge is running.
  ctx.fillStyle = '#222a33';
  ctx.fillRect(1020, 20, 150, 24);
  ctx.fillStyle = player.boostTimer > 0 ? '#19d3e6' : '#3a6b7a';
  ctx.fillRect(1020, 20, 150 * (player.boostTimer > 0 ? 1 : 0.25), 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('BOOST', 1180, 32);
  if (player.onGravel) {
    ctx.fillStyle = '#ffb454';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('LOOSE GRIP!', 1020, 56);
  }
  if (race.messageTimer > 0 && race.message) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.7)';
    ctx.fillRect(440, 84, 400, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(race.message, 640, 104);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(8, 12, 18, 0.62)';
  ctx.fillRect(0, 0, 1280, 700);
  ctx.fillStyle = 'rgba(10, 16, 24, 0.94)';
  ctx.fillRect(290, 80, 700, 540);
  ctx.strokeStyle = '#ffcf3d';
  ctx.lineWidth = 3;
  ctx.strokeRect(290, 80, 700, 540);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('EMBER RIDGE', 640, 155);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('GRAND PRIX', 640, 198);
  ctx.fillStyle = '#c9d4e0';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps around the ridge. Beat Mara, Juno and Pip.', 640, 245);
  ctx.fillText('Boost pads surge you forward. Ember gravel loosens your grip.', 640, 278);
  ctx.fillText('Brake early for the hairpin — clean lines win races.', 640, 311);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('HOW TO PLAY', 640, 360);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#e8eef5';
  ctx.fillText('↑ / W — accelerate      ↓ / S — brake / reverse', 640, 394);
  ctx.fillText('← → / A D — steer      R — recover to track', 640, 424);
  ctx.fillText('P — pause      Enter — start      3 laps to the flag', 640, 454);
  ctx.fillStyle = '#7ee787';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click to race', 640, 515);
  ctx.fillStyle = '#9fb0c3';
  ctx.font = '16px sans-serif';
  ctx.fillText('Finish line: the checkered band on the start straight.', 640, 560);
  ctx.fillText('Lap counter, timer, best lap, speed and position at the top.', 640, 586);
  ctx.textAlign = 'left';
}

function drawCountdown(ctx, race) {
  if (race.phase !== PHASE_COUNTDOWN) return;
  const shown = race.countdown > 0 ? String(Math.ceil(race.countdown)) : 'GO!';
  ctx.fillStyle = race.countdown > 0 ? '#ffcf3d' : '#7ee787';
  ctx.font = 'bold 110px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shown, 640, 380);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(8, 12, 18, 0.66)';
  ctx.fillRect(0, 0, 1280, 700);
  ctx.fillStyle = 'rgba(10, 16, 24, 0.95)';
  ctx.fillRect(340, 130, 600, 500);
  ctx.strokeStyle = '#ffcf3d';
  ctx.lineWidth = 3;
  ctx.strokeRect(340, 130, 600, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3d';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('RACE FINISHED', 640, 205);
  const position = playerPosition(race);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`You finished ${position}${position === 1 ? 'st' : position === 2 ? 'nd' : position === 3 ? 'rd' : 'th'} of 4`, 640, 262);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#e8eef5';
  ctx.fillText(`Total time  ${formatTime(race.player.finishTime ?? race.raceTime)}`, 640, 320);
  ctx.fillText(`Best lap  ${formatTime(race.bestLap)}`, 640, 356);
  race.lapTimes.forEach((time, i) => {
    ctx.fillText(`Lap ${i + 1}   ${formatTime(time)}`, 640, 396 + i * 34);
  });
  ctx.fillStyle = '#7ee787';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER to race again', 640, 560);
  ctx.textAlign = 'left';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(race, screen) {
      const track = race.track;
      // Grass with a subtle checker of mowing stripes.
      ctx.fillStyle = GRASS_A;
      ctx.fillRect(0, 0, 1280, 700);
      ctx.fillStyle = GRASS_B;
      for (let x = 0; x < 1280; x += 160) {
        ctx.fillRect(x, 0, 80, 700);
      }
      drawDecorations(ctx, track);
      drawTrackShape(ctx, track, track.halfWidth * 2 + 12, '#c23b2e');
      drawTrackShape(ctx, track, track.halfWidth * 2, '#3d424d');
      drawTrackShape(ctx, track, track.halfWidth * 2 - 16, '#4b515e');
      drawBoostPads(ctx, track);
      drawGripZones(ctx, track);
      // Dashed centre line.
      ctx.setLineDash([26, 30]);
      drawTrackShape(ctx, track, 3, 'rgba(240, 244, 250, 0.75)');
      ctx.setLineDash([]);
      drawFinishLine(ctx, track);
      // Cars, slowest first so the leader paints on top.
      const ordered = [...race.cars].sort((a, b) => a.progress - b.progress);
      for (const car of ordered) drawCar(ctx, car);
      drawHud(ctx, race);
      if (screen === SCREEN_TITLE) drawTitle(ctx, race);
      else if (screen === PHASE_COUNTDOWN) drawCountdown(ctx, race);
      else if (screen === SCREEN_OVER) drawResults(ctx, race);
    },
  };
}

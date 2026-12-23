// Sunset Kart Racer — a pseudo-3D chase-view kart racer on a coastal circuit
// at golden hour. Eight karts, three laps, drift boosts and item boxes.
// Canvas 2D, procedural art and audio, no libraries, no network.
//
// Screenshot scenes are staged deterministically with ?shot=cover|drift|item|finish
// (and ?shot=title), each freezing a real rendered frame of the game.

import { buildTrack, segmentAt, SEG_LEN, ROAD_HALF } from './track.js';
import { drawKart, drawPalm, drawRock, drawUmbrella, drawBillboard, drawFlag, drawLighthouse, drawArch, drawItemBox } from './art.js';
import { KartAudio } from './audio.js';

const W = 1280, H = 720;
const CAM_H = 1060;
const CAM_DEPTH = 0.84;
const PLAYER_Z = CAM_H * CAM_DEPTH;
const DRAW_DIST = 105;
const MAX_SPEED = SEG_LEN * 22;          // 4,400 units/s, ~17s a lap
const BOOST_SPEED = MAX_SPEED * 1.32;
const OFFROAD_SPEED = MAX_SPEED * 0.34;
const LAPS = 3;
const START_Z = 5 * SEG_LEN;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new KartAudio();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');
const track = buildTrack(seed);
const N = track.segments.length;

const PLAYER_STYLE = {
  body: '#e83e4f', bodyLight: '#ff7a5c', bodyDark: '#a81f38',
  accent: '#ffcf3f', helmet: '#ff5d47', helmetLight: '#ffb03d',
  suit: '#2a4d8f', number: 7,
};
const RIVAL_DEFS = [
  { name: 'MIO',  number: 3, skill: 0.96, body: '#2fd4c4', bodyLight: '#7df0e2', bodyDark: '#159a8c', accent: '#fff3df', helmet: '#2fd4c4', helmetLight: '#a8fff4', suit: '#173f5f' },
  { name: 'PIP',  number: 5, skill: 0.90, body: '#3d8bff', bodyLight: '#7db8ff', bodyDark: '#1f56b8', accent: '#ffcf3f', helmet: '#3d8bff', helmetLight: '#a8d4ff', suit: '#f2f2f2' },
  { name: 'JUN',  number: 9, skill: 0.93, body: '#ff9a3d', bodyLight: '#ffc46b', bodyDark: '#c65f14', accent: '#2a1745', helmet: '#fff3df', helmetLight: '#ffffff', suit: '#c63d2a' },
  { name: 'SABLE',number: 2, skill: 0.88, body: '#7a4dff', bodyLight: '#a884ff', bodyDark: '#4c26b8', accent: '#2fd4c4', helmet: '#2c2140', helmetLight: '#5a4a7a', suit: '#241b33' },
  { name: 'ROSA', number: 8, skill: 0.91, body: '#ff5da2', bodyLight: '#ff9ac4', bodyDark: '#c22a72', accent: '#fff3df', helmet: '#ff5da2', helmetLight: '#ffc4dd', suit: '#7a1f4d' },
  { name: 'FERN', number: 4, skill: 0.85, body: '#37b24d', bodyLight: '#6fd67f', bodyDark: '#1e7a34', accent: '#ffcf3f', helmet: '#37b24d', helmetLight: '#a8ecb4', suit: '#1e4d2a' },
  { name: 'SOL',  number: 6, skill: 0.94, body: '#f2c230', bodyLight: '#ffe27a', bodyDark: '#b8860f', accent: '#e83e4f', helmet: '#f2c230', helmetLight: '#fff0a8', suit: '#8f5a1f' },
];
const ITEMS = [
  { id: 'turbo',  name: 'TURBO PEPPER', icon: 'pepper', color: '#ff5d47' },
  { id: 'shield', name: 'BUBBLE SHIELD', icon: 'bubble', color: '#2fd4c4' },
  { id: 'storm',  name: 'STORM CHARM', icon: 'bolt', color: '#ffcf3f' },
];

let state = 'title';            // title | countdown | race | finished
let paused = false;
let frozen = false;             // screenshot staging
let clock = 0;                  // animation clock (s)
let raceTime = 0;
let countdownT = 0;
let banner = null;              // {text, sub, until}
let popup = null;               // item popup {text, until}
let shake = 0;
let skyShift = 0, hillShift = 0;
let finishPlace = null;
let lapStartTime = 0, bestLap = null, lastLap = 0;

const player = {
  name: 'YOU', x: 0, speed: 0, total: 0, item: null,
  shieldT: 0, boostT: 0, drifting: false, driftCharge: 0, steerVis: 0, finished: false,
};
let rivals = [];

function resetRace() {
  player.x = 0; player.speed = 0; player.total = 0; player.item = null;
  player.shieldT = 0; player.boostT = 0; player.drifting = false;
  player.driftCharge = 0; player.steerVis = 0; player.finished = false;
  raceTime = 0; lapStartTime = 0; bestLap = null; lastLap = 0;
  finishPlace = null; banner = null; popup = null; shake = 0;
  skyShift = 0; hillShift = 0;
  particles.length = 0;
  for (const seg of track.segments) for (const it of seg.items) { it.taken = false; it.respawn = 0; }
  const grid = [2650, 2450, 1950, 1750, 1250, 1050, 550];
  const lanes = [-0.42, 0.42, -0.42, 0.42, -0.42, 0.42, 0];
  rivals = RIVAL_DEFS.map((def, i) => ({
    ...def, total: grid[i], x: lanes[i], speed: 0,
    phase: i * 1.7 + 0.6, slowT: 0, spinT: 0, finished: false, finishTime: null,
  }));
}

const playerZ = () => (START_Z + player.total) % track.trackLength;
const rivalZ = (r) => (START_Z + r.total) % track.trackLength;
const lapOf = (total) => Math.min(LAPS, Math.floor(total / track.trackLength) + 1);
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

function standings() {
  const all = [{ name: 'YOU', total: player.total, color: PLAYER_STYLE.body, isPlayer: true, finished: player.finished },
    ...rivals.map((r) => ({ name: r.name, total: r.total, color: r.body, isPlayer: false, finished: r.finished, finishTime: r.finishTime }))];
  return all.sort((a, b) => b.total - a.total);
}
const playerPlace = () => standings().findIndex((s) => s.isPlayer) + 1;

// --- particles (screen space) ------------------------------------------------
const particles = [];
function spawn(kind, x, y, vx, vy, life, size, color) {
  if (particles.length > 420) particles.shift();
  particles.push({ kind, x, y, vx, vy, life, maxLife: life, size, color, rot: Math.random() * 6.28 });
}
function burstSparks(n, big = false) {
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    spawn('spark', W / 2 + side * 162, H - 66,
      side * (130 + Math.random() * 340), -(30 + Math.random() * 210),
      0.35 + Math.random() * 0.4, (big ? 4.2 : 2.8) + Math.random() * 2.8,
      // charged drifts throw blue-white sparks, the classic "boost ready" cue
      big ? ['#bdf3ff', '#7dd8ff', '#ffe27a', '#fff3df'][i % 4]
          : ['#ffe27a', '#ffb03d', '#ff7a3d', '#fff3df'][i % 4]);
  }
}
function burstConfetti(n) {
  const cols = ['#ff5d47', '#ffcf3f', '#2fd4c4', '#ff5da2', '#7db8ff', '#fff3df'];
  for (let i = 0; i < n; i++) {
    spawn('confetti', Math.random() * W, -20 - Math.random() * 260,
      (Math.random() - 0.5) * 90, 130 + Math.random() * 190,
      2.6 + Math.random() * 1.6, 6 + Math.random() * 7, cols[i % cols.length]);
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    if (p.kind === 'spark') p.vy += 620 * dt;
    if (p.kind === 'confetti') { p.vx += Math.sin(clock * 3 + p.rot) * 60 * dt; p.rot += dt * 6; }
    if (p.kind === 'dust') { p.vx *= 0.94; p.vy -= 26 * dt; p.size += 26 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function drawParticles() {
  for (const p of particles) {
    const a = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.55)));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(p.x, p.y);
    if (p.kind === 'confetti') {
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else if (p.kind === 'dust') {
      ctx.fillStyle = 'rgba(232,190,150,0.5)';
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, 6.29); ctx.fill();
    } else {
      ctx.strokeStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = p.size * 2.2;
      ctx.lineWidth = p.size * 0.62; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-p.vx * 0.028, -p.vy * 0.028);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// --- input -------------------------------------------------------------------
const keys = new Set();
let mouseSteer = null;
addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  audio.ensure();
  if (e.code === 'Enter') startOrRestart();
  if (e.code === 'KeyR' && state !== 'title') { resetRace(); beginCountdown(); }
  if (e.code === 'KeyP' && (state === 'race' || state === 'finished')) paused = !paused;
  if (e.code === 'KeyM') audio.setMuted(!audio.muted);
  if (e.code === 'Space' || e.code === 'KeyE') useItem();
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  if (state === 'title' || state === 'finished') { startOrRestart(); return; }
  mouseSteer = e.clientX;
});
addEventListener('pointermove', (e) => { if (mouseSteer !== null) mouseSteer = e.clientX; });
addEventListener('pointerup', () => { mouseSteer = null; });
canvas.addEventListener('dblclick', () => useItem());

function startOrRestart() {
  if (state === 'title' || state === 'finished') { resetRace(); beginCountdown(); }
}
function beginCountdown() {
  state = 'countdown'; countdownT = 3.6; paused = false;
  statusEl.textContent = 'Race starting. Three laps against seven rivals.';
}

function useItem() {
  if (state !== 'race' || !player.item || frozen) return;
  const item = player.item;
  player.item = null;
  audio.useItem();
  if (item.id === 'turbo') { player.boostT = Math.max(player.boostT, 2.3); popup = { text: 'TURBO PEPPER!', until: clock + 1.4, color: item.color }; }
  if (item.id === 'shield') { player.shieldT = 7; popup = { text: 'BUBBLE SHIELD!', until: clock + 1.4, color: item.color }; }
  if (item.id === 'storm') {
    for (const r of rivals) if (r.total > player.total && r.total - player.total < 3400) r.slowT = Math.max(r.slowT, 2.4);
    popup = { text: 'STORM CHARM!', until: clock + 1.4, color: item.color };
    shake = Math.max(shake, 0.25);
  }
}

// --- simulation ---------------------------------------------------------------
function update(dt) {
  clock += dt;
  updateParticles(dt);
  if (shake > 0) shake = Math.max(0, shake - dt * 1.6);

  if (state === 'countdown') {
    const prev = Math.ceil(countdownT);
    countdownT -= dt;
    const now = Math.ceil(countdownT);
    if (now !== prev && now >= 1 && now <= 3) audio.beep(false);
    if (countdownT <= 0) { state = 'race'; audio.beep(true); banner = { text: 'GO!', sub: '', until: clock + 0.9 }; }
    revEngine();
    return;
  }
  if (state !== 'race' && state !== 'finished') { audio.update(0, false, false, false); return; }

  raceTime += dt;
  const seg = segmentAt(track, playerZ());
  const speedRatio = player.speed / MAX_SPEED;
  const boosting = player.boostT > 0;
  if (player.boostT > 0) player.boostT -= dt;
  if (player.shieldT > 0) player.shieldT -= dt;

  // steering
  let steer = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
  if (mouseSteer !== null) {
    const rect = canvas.getBoundingClientRect();
    const rel = (mouseSteer - rect.left) / rect.width - 0.5;
    steer = Math.max(-1, Math.min(1, rel * 3.2));
  }
  player.steerVis += (steer - player.steerVis) * Math.min(1, dt * 10);

  const driftHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const wasDrifting = player.drifting;
  player.drifting = driftHeld && steer !== 0 && speedRatio > 0.40 && state === 'race';
  if (player.drifting) {
    player.driftCharge = Math.min(1.6, player.driftCharge + dt * 0.85);
    burstSparks(3, player.driftCharge > 0.8);
  } else {
    if (wasDrifting && player.driftCharge >= 0.6) {
      player.boostT = Math.max(player.boostT, 0.75 + player.driftCharge * 0.55);
      popup = { text: 'DRIFT BOOST!', until: clock + 1.1, color: '#ffb03d' };
      audio.useItem();
    }
    player.driftCharge = Math.max(0, player.driftCharge - dt * 2.2);
  }

  const steerRate = dt * 2.05 * Math.max(speedRatio, player.speed > 60 ? 0.22 : 0) * (player.drifting ? 1.6 : 1);
  player.x += steer * steerRate;
  player.x -= seg.curve * dt * 0.62 * speedRatio * speedRatio;   // centrifugal push
  player.x = Math.max(-2.4, Math.min(2.4, player.x));

  // longitudinal
  const offroad = Math.abs(player.x) > 1.04;
  const topSpeed = boosting ? BOOST_SPEED : offroad ? OFFROAD_SPEED : MAX_SPEED;
  const accelKey = keys.has('ArrowUp') || keys.has('KeyW') || mouseSteer !== null || state === 'finished';
  const brakeKey = keys.has('ArrowDown') || keys.has('KeyS');
  if (boosting) player.speed += MAX_SPEED * 0.85 * dt;
  else if (accelKey) player.speed += MAX_SPEED * 0.42 * dt * (1 - speedRatio * 0.55);
  else player.speed -= MAX_SPEED * 0.16 * dt;
  if (brakeKey) player.speed -= MAX_SPEED * 0.85 * dt;
  if (player.drifting) player.speed -= MAX_SPEED * 0.05 * dt;
  if (offroad && player.speed > OFFROAD_SPEED) {
    player.speed -= MAX_SPEED * 0.9 * dt;
    if (Math.random() < 0.7) spawn('dust', W / 2 + (Math.random() - 0.5) * 300, H - 46, (Math.random() - 0.5) * 90, -30 - Math.random() * 60, 0.7, 12 + Math.random() * 14, '');
  }
  player.speed = Math.max(0, Math.min(boosting ? BOOST_SPEED : MAX_SPEED * 1.02, player.speed));
  if (!boosting && player.speed > topSpeed && !offroad) player.speed = Math.max(topSpeed, player.speed - MAX_SPEED * 0.5 * dt);

  const prevLap = lapOf(player.total);
  player.total += player.speed * dt;
  const newLap = lapOf(player.total);
  if (state === 'race' && newLap > prevLap) {
    const lapTime = raceTime - lapStartTime;
    lapStartTime = raceTime;
    if (bestLap === null || lapTime < bestLap) bestLap = lapTime;
    if (newLap === LAPS) { banner = { text: 'FINAL LAP!', sub: `Lap ${fmtTime(lapTime)}`, until: clock + 2.2 }; audio.lap(); }
    else { banner = { text: `LAP ${newLap}`, sub: `Lap ${fmtTime(lapTime)}`, until: clock + 2.0 }; audio.lap(); }
    statusEl.textContent = `Lap ${newLap} of ${LAPS}, position ${playerPlace()}.`;
  }

  // item boxes
  for (const it of seg.items) {
    if (it.taken) continue;
    if (!player.item && Math.abs(player.x - it.offset) < 0.34 && player.speed > 400) {
      it.taken = true; it.respawn = 9;
      player.item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      popup = { text: `+ ${player.item.name}`, sub: 'SPACE to use', until: clock + 1.8, color: player.item.color };
      audio.pickup();
      for (let i = 0; i < 14; i++) spawn('spark', W / 2 + (Math.random() - 0.5) * 260, H - 150 + (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 160, -60 - Math.random() * 120, 0.6, 3, '#ffe27a');
    }
  }
  for (const s of track.segments) for (const it of s.items) {
    if (it.taken && it.respawn > 0) { it.respawn -= dt; if (it.respawn <= 0) it.taken = false; }
  }

  updateRivals(dt);

  // rival contact
  for (const r of rivals) {
    const dz = r.total - player.total;
    if (Math.abs(dz) < 300 && Math.abs(r.x - player.x) < 0.36 && player.speed > r.speed) {
      if (player.shieldT > 0) {
        r.spinT = 1.6; r.slowT = Math.max(r.slowT, 1.6);
        popup = { text: `${r.name} BOUNCED OFF!`, until: clock + 1.2, color: '#2fd4c4' };
        audio.bump();
      } else {
        player.speed = r.speed * 0.94;
        player.x += (player.x < r.x ? -1 : 1) * 0.10;
        shake = Math.max(shake, 0.35);
        audio.bump();
      }
    }
  }

  // finish
  if (state === 'race' && player.total >= LAPS * track.trackLength) {
    player.finished = true;
    finishPlace = playerPlace();
    state = 'finished';
    banner = { text: 'FINISH!', sub: `${ordinal(finishPlace)} place · ${fmtTime(raceTime)}`, until: clock + 4 };
    burstConfetti(finishPlace === 1 ? 170 : 90);
    audio.fanfare();
    statusEl.textContent = `Finished ${ordinal(finishPlace)} in ${fmtTime(raceTime)}.`;
  }

  // parallax drift with the road
  skyShift += seg.curve * speedRatio * dt * 14;
  hillShift += seg.curve * speedRatio * dt * 42;

  revEngine();
}

function revEngine() {
  const ratio = player.speed / MAX_SPEED;
  audio.update(state === 'countdown' ? 0.25 + 0.1 * Math.sin(clock * 9) : ratio,
    state === 'race' || state === 'finished' || state === 'countdown',
    player.drifting, player.boostT > 0);
}

function updateRivals(dt) {
  for (const r of rivals) {
    const ahead = segmentAt(track, rivalZ(r) + SEG_LEN * 7);
    let target = MAX_SPEED * (0.78 + r.skill * 0.16);
    target *= 1 - Math.min(0.30, Math.abs(ahead.curve) * 0.055);
    const diff = player.total - r.total;                    // gentle rubber-banding
    target *= 1 + Math.max(-0.045, Math.min(0.055, diff / 30000));
    if (r.slowT > 0) { r.slowT -= dt; target *= 0.42; }
    if (r.spinT > 0) r.spinT -= dt;
    const rate = r.speed < target ? MAX_SPEED * 0.30 : MAX_SPEED * 0.85;
    r.speed += Math.max(-rate * dt, Math.min(rate * dt, target - r.speed));
    r.total += r.speed * dt;
    const wander = Math.sin(clock * 0.55 + r.phase) * 0.52 + Math.sin(clock * 0.23 + r.phase * 2) * 0.22;
    r.x += (wander - r.x) * Math.min(1, dt * 0.8);
    if (!r.finished && r.total >= LAPS * track.trackLength) {
      r.finished = true; r.finishTime = raceTime;
    }
  }
}

function fmtTime(s) {
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, '0')}`;
}

// --- rendering -----------------------------------------------------------------
function project(p, camX, camY, camZ) {
  const dz = p.z - camZ;
  const scale = CAM_DEPTH / Math.max(1, dz);
  p.screen = {
    scale,
    x: W / 2 + scale * (0 - camX) * W / 2,
    y: H / 2 - scale * (p.y - camY) * H / 2,
    w: scale * ROAD_HALF * W / 2,
  };
  p.camZ = dz;
}

function poly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

const BANDS = [
  { ground: '#2e8f6e', sea: '#1f7a8c', rumble: '#fff3df', road: '#4a4460', lane: '#ffe9a8' },
  { ground: '#27795c', sea: '#1a6a7d', rumble: '#ff5d47', road: '#443e58', lane: null },
];

function renderSegment(seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const c = BANDS[seg.band];
  ctx.fillStyle = c.ground;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // the sea runs alongside the right-hand side of the circuit
  ctx.fillStyle = c.sea;
  const seaX = Math.max(0, Math.min(W, (p1.x + p2.x) / 2 + (p1.w + p2.w) * 0.85));
  ctx.fillRect(seaX, p2.y, W - seaX, p1.y - p2.y);
  // warm sand shoulder between grass and rumble strip
  poly(p1.x - p1.w * 1.34, p1.y, p1.x + p1.w * 1.34, p1.y, p2.x + p2.w * 1.34, p2.y, p2.x - p2.w * 1.34, p2.y, seg.band ? '#e8b478' : '#f0c184');
  poly(p1.x - p1.w * 1.13, p1.y, p1.x + p1.w * 1.13, p1.y, p2.x + p2.w * 1.13, p2.y, p2.x - p2.w * 1.13, p2.y, c.rumble);
  poly(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
  // sunlit centre sheen
  poly(p1.x - p1.w * 0.55, p1.y, p1.x + p1.w * 0.55, p1.y, p2.x + p2.w * 0.55, p2.y, p2.x - p2.w * 0.55, p2.y, 'rgba(255,170,110,0.07)');
  if (c.lane) {
    for (const lx of [-0.34, 0.34]) {
      const w1 = p1.w * 0.022, w2 = p2.w * 0.022;
      poly(p1.x + p1.w * lx - w1, p1.y, p1.x + p1.w * lx + w1, p1.y,
           p2.x + p2.w * lx + w2, p2.y, p2.x + p2.w * lx - w2, p2.y, c.lane);
    }
  }
  if (seg.index === 0 || seg.index === 1) {
    // chequered start / finish line painted across the road
    const rows = 2, cols = 10;
    for (let rI = 0; rI < rows; rI++) {
      const t0 = rI / rows, t1 = (rI + 1) / rows;
      const yA = p1.y + (p2.y - p1.y) * t0, yB = p1.y + (p2.y - p1.y) * t1;
      const xA = p1.x + (p2.x - p1.x) * t0, xB = p1.x + (p2.x - p1.x) * t1;
      const wA = p1.w + (p2.w - p1.w) * t0, wB = p1.w + (p2.w - p1.w) * t1;
      for (let cI = 0; cI < cols; cI++) {
        const f0 = -1 + (2 * cI) / cols, f1 = -1 + (2 * (cI + 1)) / cols;
        poly(xA + wA * f0, yA, xA + wA * f1, yA, xB + wB * f1, yB, xB + wB * f0, yB,
          (rI + cI + seg.index) % 2 ? '#1c1429' : '#fff7e8');
      }
    }
  }
  if (seg.fog > 0.01) {
    ctx.fillStyle = `rgba(255,150,110,${Math.min(0.82, seg.fog)})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

function drawBackground() {
  const horizon = H * 0.5;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  sky.addColorStop(0, '#2a1a5e');
  sky.addColorStop(0.34, '#7a2a7a');
  sky.addColorStop(0.62, '#e83e6b');
  sky.addColorStop(0.86, '#ff7a3d');
  sky.addColorStop(1, '#ffc46b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // low sun with halo, drifting slowly against the turns
  const sunX = W * 0.63 - (skyShift % (W * 2)) * 0.4;
  const sunY = horizon - 66;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 300);
  halo.addColorStop(0, 'rgba(255,230,160,0.85)');
  halo.addColorStop(0.35, 'rgba(255,170,90,0.38)');
  halo.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 300, sunY - 300, 600, 600);
  const sunGrad = ctx.createLinearGradient(0, sunY - 74, 0, sunY + 74);
  sunGrad.addColorStop(0, '#fff3c4'); sunGrad.addColorStop(0.6, '#ffb03d'); sunGrad.addColorStop(1, '#ff7a3d');
  ctx.fillStyle = sunGrad;
  ctx.beginPath(); ctx.arc(sunX, sunY, 72, 0, 6.29); ctx.fill();

  // pink clouds
  ctx.fillStyle = 'rgba(255,180,190,0.5)';
  const clouds = [[0.10, 0.13, 150], [0.30, 0.07, 110], [0.52, 0.16, 180], [0.80, 0.09, 130], [0.94, 0.20, 160], [0.18, 0.26, 120]];
  for (const [fx, fy, cw] of clouds) {
    const cx = ((fx * W - skyShift * 0.55) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = fy * H;
    for (const [ox, oy, r] of [[0, 0, 0.30], [-0.32, 0.10, 0.22], [0.34, 0.08, 0.24], [0.05, -0.16, 0.24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * cw, cy + oy * cw * 0.4, r * cw, r * cw * 0.34, 0, 0, 6.29);
      ctx.fill();
    }
  }
  // birds
  ctx.strokeStyle = 'rgba(42,20,64,0.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 263 + clock * 14 - skyShift) % (W + 120) + W + 120) % (W + 120) - 60;
    const by = 84 + (i % 3) * 34 + Math.sin(clock * 2 + i * 2) * 5;
    const flap = Math.sin(clock * 7 + i * 1.8) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }

  // distant headlands, two parallax layers
  const ridge = (baseY, amp, color, shift, seedOff) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 4);
    for (let x = 0; x <= W; x += 32) {
      const wx = x + shift + seedOff;
      const y = baseY - (Math.sin(wx * 0.004) * 0.6 + Math.sin(wx * 0.011 + 2) * 0.4 + 1) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, horizon + 4);
    ctx.closePath(); ctx.fill();
  };
  ridge(horizon - 6, 58, 'rgba(90,42,110,0.75)', hillShift * 0.35, 400);
  ridge(horizon + 2, 40, 'rgba(58,30,84,0.92)', hillShift * 0.7, 1200);

  // sea glittering to the right of the headland
  const sea = ctx.createLinearGradient(0, horizon, 0, horizon + 130);
  sea.addColorStop(0, '#ff9a5c'); sea.addColorStop(0.25, '#c94f7a'); sea.addColorStop(1, '#3a2a6e');
  ctx.fillStyle = sea;
  ctx.fillRect(W * 0.55, horizon, W * 0.45, 150);
  ctx.fillStyle = 'rgba(255,240,190,0.8)';
  for (let i = 0; i < 46; i++) {
    const sx = W * 0.56 + ((i * 197.3) % (W * 0.42));
    const sy = horizon + 6 + ((i * 53.7) % 120);
    const len = 8 + (i % 5) * 7 + Math.sin(clock * 3 + i * 2.4) * 5;
    if (len > 3) ctx.fillRect(sx, sy, len, 2.2);
  }
  // sandy ground base under everything the road does not cover
  const ground = ctx.createLinearGradient(0, horizon, 0, H);
  ground.addColorStop(0, '#e8a468'); ground.addColorStop(1, '#b86a3d');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon + 148, W, H - horizon - 148);
  ctx.fillRect(0, horizon, W * 0.55, 150);
}

const SPRITE_WORLD_W = { palm: 760, rock: 860, umbrella: 820, billboard: 1650, flag: 300, lighthouse: 1350 };

function render() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 16, (Math.random() - 0.5) * shake * 12);
  drawBackground();

  const camPos = ((playerZ() - PLAYER_Z) % track.trackLength + track.trackLength) % track.trackLength;
  const baseSeg = segmentAt(track, camPos);
  const basePct = ((camPos % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerSeg = segmentAt(track, playerZ());
  const playerPct = (playerZ() % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.y + (playerSeg.p2.y - playerSeg.p1.y) * playerPct;
  const camY = CAM_H + playerY;

  let maxy = H;
  let xAcc = 0;
  let dxAcc = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % N];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2.1) * 0.9;
    seg.clip = maxy;
    const zOff = seg.looped ? track.trackLength : 0;
    project(seg.p1, player.x * ROAD_HALF - xAcc, camY, camPos - zOff);
    project(seg.p2, player.x * ROAD_HALF - xAcc - dxAcc, camY, camPos - zOff);
    xAcc += dxAcc;
    dxAcc += seg.curve;
    if (seg.p1.camZ <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    renderSegment(seg);
    drawn.push(seg);
    maxy = seg.p1.screen.y;
  }

  // sprites, item boxes and rival karts, far to near
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const p1 = seg.p1.screen;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();

    for (const spr of seg.sprites) {
      if (spr.type === 'arch' || spr.type === 'gantry') {
        if (p1.w > 14) drawArch(ctx, p1.x, p1.y, p1.w, spr.type, clock);
        continue;
      }
      const w = p1.w * (SPRITE_WORLD_W[spr.type] / ROAD_HALF) * spr.scale;
      if (w < 3) continue;
      const sx = p1.x + p1.w * spr.offset;
      if (sx < -w * 2 || sx > W + w * 2) continue;
      if (spr.type === 'palm') drawPalm(ctx, sx, p1.y, w, clock, seg.index);
      else if (spr.type === 'rock') drawRock(ctx, sx, p1.y, w);
      else if (spr.type === 'umbrella') drawUmbrella(ctx, sx, p1.y, w, spr.offset < 0 ? 1 : -1);
      else if (spr.type === 'billboard') drawBillboard(ctx, sx, p1.y, w);
      else if (spr.type === 'flag') drawFlag(ctx, sx, p1.y, w, clock, seg.index * 0.7);
      else if (spr.type === 'lighthouse') drawLighthouse(ctx, sx, p1.y, w, clock);
    }

    for (const it of seg.items) {
      if (it.taken) continue;
      const w = p1.w * (470 / ROAD_HALF);
      if (w < 4) continue;
      drawItemBox(ctx, p1.x + p1.w * it.offset, p1.y, w, clock, seg.index + it.offset * 4);
    }

    for (const r of rivals) {
      const rz = rivalZ(r);
      if (segmentAt(track, rz) !== seg) continue;
      const pct = (rz % SEG_LEN) / SEG_LEN;
      const p2 = seg.p2.screen;
      const scale = p1.scale + (p2.scale - p1.scale) * pct;
      const sx = (p1.x + (p2.x - p1.x) * pct) + scale * r.x * ROAD_HALF * W / 2;
      const sy = p1.y + (p2.y - p1.y) * pct;
      const w = scale * W / 2 * 1010;
      if (w < 5 || sx < -w || sx > W + w) continue;
      const spin = r.spinT > 0 ? Math.sin(clock * 14) * 0.9 : 0;
      drawKart(ctx, sx, sy, w, {
        ...r, t: clock, phase: r.phase,
        steer: Math.max(-1, Math.min(1, spin + Math.sin(clock * 0.9 + r.phase) * 0.25)),
        boost: r.slowT > 0 ? 0 : 0.16,
      });
      if (w > 86) {
        // rival name plate with a downward caret + team-colour dot, so the
        // pack ahead reads as named opponents, not background traffic
        ctx.font = `900 ${Math.max(13, w * 0.085)}px Arial, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        const tw = ctx.measureText(r.name).width + 30;
        const py = sy - w * 1.02;
        ctx.fillStyle = 'rgba(24,10,40,0.68)';
        ctx.beginPath(); ctx.roundRect(sx - tw / 2, py, tw, w * 0.13, 7); ctx.fill();
        ctx.strokeStyle = r.body; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - 6, py + w * 0.13); ctx.lineTo(sx + 6, py + w * 0.13); ctx.lineTo(sx, py + w * 0.13 + 8);
        ctx.closePath(); ctx.fillStyle = 'rgba(24,10,40,0.68)'; ctx.fill();
        ctx.fillStyle = r.body;
        ctx.beginPath(); ctx.arc(sx - tw / 2 + 12, py + w * 0.065, 4.5, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#fff7e8';
        ctx.fillText(r.name, sx + 7, sy - w * 0.90);
      }
    }
    ctx.restore();
  }

  // speed streaks + warm edge vignette while boosting
  if (player.boostT > 0 && state === 'race') {
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(255,140,50,0)');
    vg.addColorStop(1, 'rgba(255,110,40,0.20)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,240,210,0.5)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const sx = W / 2 + side * (330 + (i * 67) % 300);
      const sy = 120 + (i * 113 + clock * 900) % 520;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + side * 26, sy + 64); ctx.stroke();
    }
  }

  // the player's kart, big in the foreground
  const kartW = 384;
  drawKart(ctx, W / 2 + player.steerVis * 14, H - 38, kartW, {
    ...PLAYER_STYLE, t: clock, phase: 0,
    steer: player.steerVis,
    boost: player.boostT > 0 ? 1 : (state === 'race' && player.speed > MAX_SPEED * 0.92 ? 0.35 : 0),
    shield: player.shieldT > 0,
  });

  drawParticles();
  ctx.restore();

  drawHUD();
  drawOverlays();
}

// --- HUD -----------------------------------------------------------------------
function panel(x, y, w, h, alpha = 0.52) {
  ctx.fillStyle = `rgba(26,12,44,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  // gold top accent so every HUD card catches the eye the same way
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(255,122,61,0)');
  g.addColorStop(0.5, 'rgba(255,207,63,0.95)');
  g.addColorStop(1, 'rgba(255,122,61,0)');
  ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 16, y + 1.5); ctx.lineTo(x + w - 16, y + 1.5); ctx.stroke();
}
function text(str, x, y, size, color = '#fff7e8', align = 'left', weight = 900, italic = true) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(30,8,40,0.65)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

function drawItemIcon(cx, cy, size, item) {
  ctx.save(); ctx.translate(cx, cy);
  if (item.icon === 'pepper') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#e83e2a';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.42);
    ctx.quadraticCurveTo(size * 0.42, -size * 0.1, size * 0.16, size * 0.44);
    ctx.quadraticCurveTo(0, size * 0.52, -size * 0.10, size * 0.30);
    ctx.quadraticCurveTo(-size * 0.34, -size * 0.12, 0, -size * 0.42);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(-size * 0.10, -size * 0.05, size * 0.08, size * 0.22, 0.3, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = size * 0.11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -size * 0.40); ctx.quadraticCurveTo(size * 0.16, -size * 0.62, size * 0.34, -size * 0.58); ctx.stroke();
  } else if (item.icon === 'bubble') {
    const g = ctx.createRadialGradient(-size * 0.16, -size * 0.18, size * 0.06, 0, 0, size * 0.5);
    g.addColorStop(0, 'rgba(220,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(90,220,255,0.45)');
    g.addColorStop(1, 'rgba(60,160,255,0.55)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.46, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = size * 0.05; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-size * 0.17, -size * 0.20, size * 0.13, size * 0.07, -0.6, 0, 6.29); ctx.fill();
  } else {
    ctx.fillStyle = '#ffcf3f';
    ctx.strokeStyle = '#e8862a'; ctx.lineWidth = size * 0.045;
    ctx.beginPath();
    ctx.moveTo(size * 0.14, -size * 0.52); ctx.lineTo(-size * 0.30, size * 0.08);
    ctx.lineTo(-size * 0.02, size * 0.08); ctx.lineTo(-size * 0.16, size * 0.52);
    ctx.lineTo(size * 0.32, -size * 0.10); ctx.lineTo(size * 0.02, -size * 0.10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawMinimap(x, y, w, h) {
  panel(x, y, w, h, 0.5);
  const pts = track.outline;
  const ow = pts[0].w, oh = pts[0].h;
  const scale = Math.min((w - 26) / ow, (h - 26) / oh);
  const ox = x + (w - ow * scale) / 2, oy = y + (h - oh * scale) / 2;
  ctx.strokeStyle = 'rgba(255,243,223,0.85)';
  ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = ox + p.x * scale, py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  // start tick
  ctx.fillStyle = '#ffcf3f';
  ctx.fillRect(ox + pts[0].x * scale - 3, oy + pts[0].y * scale - 3, 6, 6);
  const dot = (total, color, r) => {
    const idx = Math.floor(((START_Z + total) % track.trackLength) / SEG_LEN) % N;
    const p = pts[idx];
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1c1429'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(ox + p.x * scale, oy + p.y * scale, r, 0, 6.29); ctx.fill(); ctx.stroke();
  };
  for (const r of rivals) dot(r.total, r.body, 4.5);
  dot(player.total, '#ffffff', 6.5);
  dot(player.total, PLAYER_STYLE.body, 4.2);
}

function drawHUD() {
  if (state === 'title') return;
  const place = playerPlace();
  const lap = lapOf(player.total);

  // position + standings (top left)
  panel(18, 16, 196, 96);
  text(ordinal(place), 34, 52, 54, place === 1 ? '#ffcf3f' : '#fff7e8');
  text('/ 8', 138, 66, 26, 'rgba(255,243,223,0.75)');
  text('POSITION', 36, 94, 15, '#ffb03d');
  const rows = standings();
  panel(18, 122, 196, rows.length * 24 + 14, 0.42);
  rows.forEach((s, i) => {
    const y = 122 + 19 + i * 24;
    if (s.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.28)';
      ctx.beginPath(); ctx.roundRect(24, y - 11, 184, 22, 6); ctx.fill();
    }
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(42, y, 6, 0, 6.29); ctx.fill();
    text(`${i + 1}`, 56, y, 15, 'rgba(255,243,223,0.8)', 'left', 900, false);
    text(s.name, 76, y, 15, s.isPlayer ? '#ffcf3f' : '#fff7e8', 'left', 900, false);
    if (s.finished) {
      ctx.strokeStyle = '#2fd4c4'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(186, y); ctx.lineTo(191, y + 5); ctx.lineTo(200, y - 6); ctx.stroke();
    }
  });

  // race time (top centre)
  panel(W / 2 - 92, 16, 184, 52, 0.42);
  text(fmtTime(raceTime), W / 2, 36, 27, '#fff7e8', 'center');
  text(bestLap ? `BEST ${fmtTime(bestLap)}` : 'RACE TIME', W / 2, 58, 12, '#ffb03d', 'center');

  // lap + item slot (top right)
  panel(W - 214, 16, 196, 96);
  text(`LAP ${lap}/${LAPS}`, W - 116, 48, 38, '#fff7e8', 'center');
  text(lap === LAPS ? 'FINAL LAP' : 'SUNSET COAST GP', W - 116, 88, 14, '#ffb03d', 'center');
  panel(W - 214, 122, 196, 124, 0.42);
  text('ITEM', W - 116, 140, 14, '#ffb03d', 'center');
  ctx.strokeStyle = player.item ? player.item.color : 'rgba(255,243,223,0.35)';
  ctx.lineWidth = 3;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.roundRect(W - 156, 152, 80, 66, 12); ctx.fill(); ctx.stroke();
  if (player.item) {
    drawItemIcon(W - 116, 185, 56, player.item);
    text(player.item.name, W - 116, 233, 13, player.item.color, 'center');
  } else {
    text('?', W - 116, 186, 40, 'rgba(255,243,223,0.4)', 'center');
  }
  if (player.shieldT > 0) text(`SHIELD ${player.shieldT.toFixed(0)}s`, W - 116, 264, 13, '#2fd4c4', 'center');

  // minimap (bottom left)
  drawMinimap(18, H - 168, 188, 150);

  // drift / boost meter (bottom centre-left)
  const mx = 224, my = H - 52, mw = 250;
  panel(mx - 12, my - 26, mw + 24, 52, 0.42);
  const charge = Math.min(1, player.driftCharge / 1.1);
  text(player.boostT > 0 ? 'BOOST!' : 'DRIFT', mx, my - 12, 14, player.boostT > 0 ? '#ffcf3f' : '#ffb03d');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, 13, 6); ctx.fill();
  const fill = player.boostT > 0 ? Math.min(1, player.boostT / 2.3) : charge;
  if (fill > 0.01) {
    const g = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    g.addColorStop(0, '#ffb03d'); g.addColorStop(0.6, '#ff7a3d'); g.addColorStop(1, '#ffcf3f');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(mx, my, mw * fill, 13, 6); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(mx + mw * (0.6 / 1.1), my - 3, 2.5, 19);

  // speed (bottom right)
  const kmh = Math.round(player.speed / MAX_SPEED * 132);
  panel(W - 232, H - 118, 214, 100);
  text(String(kmh), W - 92, H - 76, 62, player.boostT > 0 ? '#ffcf3f' : '#fff7e8', 'right');
  text('km/h', W - 36, H - 52, 20, '#ffb03d', 'right');
  text(player.boostT > 0 ? 'TURBO!' : 'SPEED', W - 214, H - 96, 14, '#ffb03d');
}

function drawTitleBanner(big) {
  const y = big ? 128 : 108;
  const size = big ? 92 : 58;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `italic 900 ${size}px "Arial Black", Arial, sans-serif`;
  const grad = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  grad.addColorStop(0, '#fff3c4'); grad.addColorStop(0.55, '#ffb03d'); grad.addColorStop(1, '#ff5d47');
  ctx.shadowColor = 'rgba(60,10,60,0.75)'; ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#3a1450';
  ctx.fillText('SUNSET KART', W / 2, y);
  ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  // thick dark outline under the gradient fill: title stays readable
  // over the bright sky and sun in the cover frame
  ctx.strokeStyle = '#2a0f42';
  ctx.lineWidth = size * 0.14; ctx.lineJoin = 'round';
  ctx.strokeText('SUNSET KART', W / 2, y);
  ctx.fillStyle = grad;
  ctx.fillText('SUNSET KART', W / 2, y);
  ctx.font = `italic 900 ${size * 0.42}px "Arial Black", Arial, sans-serif`;
  ctx.fillStyle = '#fff7e8';
  ctx.shadowColor = 'rgba(60,10,60,0.8)'; ctx.shadowOffsetY = 3;
  ctx.fillText('R A C E R', W / 2, y + size * 0.62);
  ctx.restore();
}

function drawOverlays() {
  if (state === 'title') {
    drawTitleBanner(true);
    const pulse = 0.72 + 0.28 * Math.sin(clock * 4);
    ctx.save(); ctx.globalAlpha = pulse;
    text('PRESS ENTER OR CLICK TO RACE', W / 2, H - 168, 30, '#fff7e8', 'center');
    ctx.restore();
    panel(W / 2 - 430, H - 140, 860, 44, 0.5);
    text('↑/W accelerate · ←→/AD steer · SHIFT drift · SPACE item · 3 laps vs 7 rivals',
      W / 2, H - 117, 19, '#ffe9c4', 'center', 700, false);
    // grid caption
    panel(18, 16, 250, 64, 0.45);
    text('STARTING GRID', 36, 38, 20, '#ffcf3f');
    text('You start 8th — chase them down!', 36, 62, 15, '#fff7e8', 'left', 700, false);
    return;
  }

  if (state === 'countdown') {
    const n = Math.ceil(countdownT);
    const frac = countdownT - Math.floor(countdownT);
    const scale = 1 + (1 - frac) * 0.25;
    ctx.save();
    ctx.translate(W / 2, 250); ctx.scale(scale, scale);
    text(n >= 1 && n <= 3 ? String(n) : 'GO!', 0, 0, 150, n === 1 ? '#ff5d47' : '#ffcf3f', 'center');
    ctx.restore();
    text('GET READY…', W / 2, 150, 30, '#fff7e8', 'center');
  }

  if (banner && clock < banner.until && state !== 'countdown') {
    const remain = banner.until - clock;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remain / 0.4);
    const by = banner.text === 'FINISH!' ? 132 : 196;
    text(banner.text, W / 2, by, banner.text.length > 8 ? 76 : 92,
      banner.text === 'GO!' || banner.text === 'FINISH!' ? '#ffcf3f' : '#fff7e8', 'center');
    if (banner.sub) text(banner.sub, W / 2, by + 64, 30, '#ffe9c4', 'center');
    ctx.restore();
  }

  if (popup && clock < popup.until) {
    const remain = popup.until - clock;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remain / 0.35);
    panel(W / 2 - 190, 300, 380, popup.sub ? 74 : 56, 0.55);
    text(popup.text, W / 2, popup.sub ? 326 : 328, 30, popup.color, 'center');
    if (popup.sub) text(popup.sub, W / 2, 356, 16, '#ffe9c4', 'center', 700, false);
    ctx.restore();
  }

  if (paused) {
    ctx.fillStyle = 'rgba(20,8,36,0.55)';
    ctx.fillRect(0, 0, W, H);
    text('PAUSED', W / 2, H / 2 - 30, 72, '#fff7e8', 'center');
    text('P to resume · R to restart · M mute', W / 2, H / 2 + 34, 22, '#ffe9c4', 'center', 700, false);
  }

  if (state === 'finished' && !frozen) drawResults(false);
  if (state === 'finished' && frozen) drawResults(true);
}

function drawResults(compact) {
  const rows = standings();
  const w = 400, h = 92 + rows.length * 34;
  const x = compact ? W - w - 30 : W / 2 - w / 2;
  const y = compact ? 248 : 300;
  panel(x, y, w, h, 0.72);
  text('RESULTS', x + w / 2, y + 36, 34, '#ffcf3f', 'center');
  text(`${ordinal(finishPlace || playerPlace())} · ${fmtTime(raceTime)}${bestLap ? ` · best ${fmtTime(bestLap)}` : ''}`,
    x + w / 2, y + 70, 18, '#ffe9c4', 'center', 700, false);
  rows.forEach((s, i) => {
    const ry = y + 108 + i * 34;
    if (s.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.30)';
      ctx.beginPath(); ctx.roundRect(x + 14, ry - 15, w - 28, 30, 8); ctx.fill();
    }
    text(ordinal(i + 1), x + 34, ry, 19, i === 0 ? '#ffcf3f' : '#fff7e8', 'left');
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(x + 108, ry, 8, 0, 6.29); ctx.fill();
    text(s.name, x + 128, ry, 19, s.isPlayer ? '#ffcf3f' : '#fff7e8', 'left', 900, false);
    const gap = s.isPlayer ? fmtTime(raceTime)
      : s.finishTime ? fmtTime(s.finishTime)
      : `+${Math.max(0, (player.total - s.total) / MAX_SPEED).toFixed(1)}s`;
    text(gap, x + w - 30, ry, 17, 'rgba(255,243,223,0.85)', 'right', 700, false);
  });
  if (!compact) text('ENTER / R — race again', x + w / 2, y + h + 30, 20, '#fff7e8', 'center');
}

// --- screenshot staging ----------------------------------------------------------
// Each scene sets the exact race state, then freezes: the frame a screenshot
// captures is the game's own renderer drawing that state.
function stageShot(name) {
  frozen = true;
  clock = 12.34;
  resetRace();
  state = 'race';
  const placeAt = (segIndex, lap, speedKmh) => {
    const z = segIndex * SEG_LEN;
    player.total = (lap - 1) * track.trackLength + ((z - START_Z) + track.trackLength) % track.trackLength;
    player.speed = speedKmh / 132 * MAX_SPEED;
  };
  const setRivals = (deltas) => {
    rivals.forEach((r, i) => {
      r.total = player.total + deltas[i][0];
      r.x = deltas[i][1];
      r.speed = MAX_SPEED * 0.9;
    });
  };

  if (name === 'cover') {
    placeAt(288, 2, 141);
    player.x = -0.18; player.steerVis = 0.35;
    player.item = ITEMS[0]; player.boostT = 1.6; player.driftCharge = 0.4;
    raceTime = 24.32; bestLap = 17.08;
    // three rivals in frame ahead -> 4th, chasing the pack into the last curve
    setRivals([[1050, 0.52], [2150, -0.45], [-900, 0.3], [-2100, -0.3], [3450, -0.55], [-3400, 0], [-1500, 0.4]]);
    burstSparks(26, true);
  } else if (name === 'drift') {
    placeAt(118, 2, 97);
    player.x = 0.42; player.steerVis = -1; player.drifting = true;
    player.driftCharge = 0.95; player.item = ITEMS[1];
    raceTime = 31.54; bestLap = 17.08;
    setRivals([[1700, -0.08], [-1100, 0.2], [3400, 0.32], [-2600, -0.2], [-3900, 0.1], [-5200, -0.4], [5200, -0.1]]);
    rivals[6].total = player.total - 1700; rivals[2].total = player.total + 3100;
    burstSparks(90, true);
    for (let i = 0; i < 26; i++) updateParticles(0.016);
    burstSparks(46, true);
  } else if (name === 'item') {
    placeAt(57, 1, 154);
    player.x = 0.05; player.steerVis = 0.15;
    player.item = ITEMS[0]; player.boostT = 2.0;
    raceTime = 12.17;
    setRivals([[900, -0.62], [2050, 0.55], [3600, -0.15], [-1200, 0.3], [-2800, -0.3], [-4300, 0], [-5600, 0.4]]);
    popup = { text: '+ TURBO PEPPER', sub: 'SPACE to use', until: clock + 9, color: '#ff5d47' };
    burstSparks(18, true);
  } else if (name === 'finish') {
    placeAt(317, 3, 138);
    player.total = LAPS * track.trackLength - 3300;
    player.x = 0; player.steerVis = 0.1; player.boostT = 1.2;
    player.item = ITEMS[2];
    raceTime = 52.46; bestLap = 16.82;
    state = 'finished'; player.finished = true; finishPlace = 1;
    banner = { text: 'FINISH!', sub: '1st place · 0:52.46', until: clock + 99 };
    setRivals([[-1500, 0.55], [-2600, -0.5], [-3900, 0.2], [-5400, -0.25], [-7100, 0.45], [-9000, -0.1], [-11200, 0.3]]);
    burstConfetti(150);
    for (let i = 0; i < 40; i++) updateParticles(0.016);
    burstSparks(16, true);
  } else if (name === 'title') {
    state = 'title';
    player.speed = 0;
  }
  if (name === 'cover') {
    // title ribbon over the live race for the cover frame
    const draw = drawOverlays;
    drawOverlays = () => { draw(); drawTitleBanner(false); };
  }
}


// --- main loop -------------------------------------------------------------------
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.style.position = 'fixed';
  canvas.style.left = `${Math.floor((innerWidth - W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((innerHeight - H * scale) / 2)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

resetRace();
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen && !paused) update(dt);
  else if (!frozen && paused) { /* hold the frame */ }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

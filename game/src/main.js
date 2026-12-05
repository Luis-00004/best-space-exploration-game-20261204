// Starlight Cartographer — the game loop and the wiring between modules.
// Owns the mission state (title / playing / won / lost), the clock, the HUD
// and the end screens. In ?shot= mode it skips the title, plays the scene
// forward deterministically, renders one frame and stops.

import { CONFIG, clamp, distance, formatClock, formatCredits } from './config.js';
import { generateWorld, planetsCharted, allPlanetsCharted } from './world.js';
import { createShip, stepShip } from './ship.js';
import { createCargo, tryScan, scoreFor } from './scan.js';
import { createDiscoveryLog } from './log.js';
import { createSoundBank } from './audio.js';
import { createInput } from './input.js';
import {
  createCamera, updateCamera, drawScene, drawMinimap,
  worldToScreen, screenToWorld,
} from './render.js';
import { playShotScene, SHOT_SCENES } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const miniCtx = minimap.getContext('2d');

const sounds = createSoundBank();
const state = newGame(seed);
wireOverlays();

function newGame(seedValue) {
  const world = generateWorld(seedValue);
  const ship = createShip(world);
  const cargo = createCargo();
  const log = createDiscoveryLog(document.getElementById('log-body'));
  const camera = createCamera();
  camera.x = ship.x;
  camera.y = ship.y;
  const fresh = {
    seed: seedValue,
    world,
    ship,
    cargo,
    log,
    camera,
    phase: 'title',
    clock: CONFIG.missionSeconds,
    elapsed: 0,
    scanPulse: null,
    beacon: { x: null, y: null },
    inputOverride: null,
    time: 0,
    won: false,
    finalScore: 0,
    onDiscovery: null,
  };
  fresh.onDiscovery = (body, reward, at) => {
    const kind = body.resource === 'relic' ? 'relic' : body.charted ? 'find' : 'info';
    fresh.log.add(`${body.name} — ${reward.text}`, kind, fresh.clock);
    if (reward.fuel) fresh.ship.fuel = Math.min(CONFIG.fuelMax, fresh.ship.fuel + reward.fuel);
    sounds.chime(body.resource === 'relic');
    if (body.resource === 'relic') {
      fresh.log.add('RELIC WORLD CHARTED — the old cartographers were here', 'relic', fresh.clock);
    }
  };
  return fresh;
}

const input = createInput(canvas, (sx, sy) => screenToWorld(state.camera, canvas, sx, sy));

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function update(dt, overrideThrust) {
  if (state.phase !== 'playing' && state.phase !== 'shot') return;
  state.time += dt;
  state.elapsed += dt;
  state.clock = Math.max(0, state.clock - dt);
  const thrust = overrideThrust || input.thrustVector(state.ship);
  const events = [];
  stepShip(state.ship, thrust, state.world, dt, events);
  for (const event of events) {
    if (event.type === 'bump' || event.type === 'burn') {
      sounds.thud();
      state.log.add(event.type === 'burn' ? 'Hull scorched near Ember Star!' : 'Hull bump — asteroid strike', 'warn', state.clock);
    }
    if (event.type === 'overheat') sounds.alarm();
    if (event.type === 'refuel') sounds.ping();
  }
  if (state.ship.thrusting) sounds.thrustStart();
  else sounds.thrustStop();

  if (state.scanPulse) {
    state.scanPulse.r += dt * 900;
    state.scanPulse.alpha = Math.max(0, state.scanPulse.alpha - dt * 1.1);
    if (state.scanPulse.alpha <= 0) state.scanPulse = null;
  }

  // Mission end: charted everything and home, or the clock / hull / fuel ran out.
  const homeDist = distance(state.ship.x, state.ship.y, state.world.homeStation.x, state.world.homeStation.y);
  if (allPlanetsCharted(state.world) && homeDist < 260) {
    endMission(true, 'All six planets charted — survey complete. Welcome home, Cartographer.');
  } else if (state.clock <= 0) {
    endMission(false, 'Mission clock expired — the survey window closed.');
  } else if (state.ship.hull <= 0) {
    endMission(false, 'Hull integrity lost — the survey ship broke apart.');
  } else if (state.ship.stranded) {
    endMission(false, 'Out of fuel, adrift — the ship never came home.');
  }
  updateCamera(state.camera, state.ship, canvas, dt);
}

function endMission(won, reason) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  const wasShot = state.phase === 'shot';
  state.phase = won ? 'won' : 'lost';
  state.won = won;
  state.finalScore = scoreFor(state.cargo, state.clock, won);
  sounds.thrustStop();
  if (won) sounds.fanfare();
  state.log.add(reason, won ? 'relic' : 'warn', state.clock);
  // A screenshot scene must never show the end overlay: the frozen frame is
  // the deliverable, and the overlay would cover the map, HUD and log.
  if (!wasShot) showEndScreen(won, reason);
}

function playerScan() {
  const found = tryScan(state.ship, state.world, state.cargo, state.clock, state.onDiscovery);
  if (found.length > 0) {
    state.scanPulse = { x: state.ship.x, y: state.ship.y, r: 40, alpha: 0.9 };
  } else {
    sounds.ping();
  }
}

function startPlaying() {
  if (state.phase !== 'title') return;
  state.phase = 'playing';
  sounds.unlock();
  document.getElementById('title-screen').classList.add('hidden');
  state.log.add('Departed Hearth Station — survey of the Ember system begins', 'info', state.clock);
  state.log.add('Objective: chart all 6 planets, then return home before 00:00', 'info', state.clock);
  state.log.add('Scan with SPACE or E. Scoop fuel near Ember Star — watch the heat.', 'info', state.clock);
}

function restartGame() {
  const next = newGame(Math.floor(Math.random() * 100000) + 2);
  Object.assign(state, next);
  state.phase = 'playing';
  document.getElementById('end-screen').classList.add('hidden');
  document.getElementById('title-screen').classList.add('hidden');
  state.log.add('Departed Hearth Station — survey of the Ember system begins', 'info', state.clock);
}

function showEndScreen(won, reason) {
  const screen = document.getElementById('end-screen');
  document.getElementById('end-title').textContent = won ? 'MISSION COMPLETE' : 'MISSION LOST';
  document.getElementById('end-title').className = won ? 'end-win' : 'end-lose';
  document.getElementById('end-reason').textContent = reason;
  document.getElementById('end-score').textContent = 'SCORE ' + formatCredits(state.finalScore);
  document.getElementById('end-detail').textContent =
    `Planets charted ${planetsCharted(state.world)}/6 · Discoveries ${state.cargo.discoveries} · ` +
    `Helium-3 ${state.cargo.helium3} · Minerals ${state.cargo.minerals} · Relics ${state.cargo.relics} · ` +
    `Credits ${formatCredits(state.cargo.credits)} · Clock ${formatClock(state.clock)} left`;
  screen.classList.remove('hidden');
}

function wireOverlays() {
  document.getElementById('title-screen').addEventListener('click', () => {
    startPlaying();
  });
  document.getElementById('end-screen').addEventListener('click', () => {
    restartGame();
  });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && state.phase === 'title') startPlaying();
    if (event.code === 'KeyR' && (state.phase === 'won' || state.phase === 'lost')) restartGame();
  });
}

function updateHud() {
  const ship = state.ship;
  const cargo = state.cargo;
  setBar('fuel-bar', ship.fuel);
  setBar('hull-bar', ship.hull);
  setBar('heat-bar', ship.heat);
  document.getElementById('fuel-num').textContent = Math.round(ship.fuel) + '%';
  document.getElementById('hull-num').textContent = Math.round(ship.hull) + '%';
  document.getElementById('heat-num').textContent = Math.round(ship.heat) + '°';
  document.getElementById('clock-num').textContent = formatClock(state.clock);
  document.getElementById('clock-num').classList.toggle('clock-low', state.clock < 120);
  document.getElementById('credits-num').textContent = formatCredits(cargo.credits);
  document.getElementById('he3-num').textContent = cargo.helium3;
  document.getElementById('min-num').textContent = cargo.minerals;
  document.getElementById('rel-num').textContent = cargo.relics;
  document.getElementById('planets-num').textContent = planetsCharted(state.world) + '/6';
  document.getElementById('objective').textContent =
    allPlanetsCharted(state.world)
      ? 'ALL PLANETS CHARTED — RETURN TO HEARTH STATION'
      : `CHART ALL 6 PLANETS · THEN RETURN TO HEARTH STATION · ${planetsCharted(state.world)}/6`;
  drawMinimap(miniCtx, state);
}

function setBar(id, value) {
  const el = document.getElementById(id);
  if (el) el.style.width = clamp(value, 0, 100) + '%';
}

// ---- Screenshot mode: deterministic, one frozen frame, no title screen ----
if (shotName && SHOT_SCENES[shotName]) {
  state.phase = 'shot';
  state.camera.zoomOverride = SHOT_SCENES[shotName].zoom;
  document.getElementById('title-screen').classList.add('hidden');
  state.log.add('Departed Hearth Station — survey of the Ember system begins', 'info', state.clock);
  state.log.add('Objective: chart all 6 planets, then return home before 00:00', 'info', state.clock);
  const steps = playShotScene(state, shotName, update);
  state.phase = 'shot';
  updateCamera(state.camera, state.ship, canvas, 1);
  state.time = steps / 60;
  drawScene(ctx, canvas, state, state.time);
  updateHud();
  document.title = 'Starlight Cartographer — ' + shotName;
} else {
  // ---- Live play: title screen, then a real-time loop ----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.phase === 'playing') {
      if (input.scanPressed()) {
        playerScan();
        input.consumeScanKey();
      }
      if (input.consumeClick()) {
        const worldPoint = screenToWorld(state.camera, canvas, input.mouse.clickX, input.mouse.clickY);
        state.beacon.x = worldPoint.x;
        state.beacon.y = worldPoint.y;
        playerScan();
      }
      update(dt);
    }
    if (input.restartPressed() && (state.phase === 'won' || state.phase === 'lost')) {
      input.consumeRestart();
      restartGame();
    }
    drawScene(ctx, canvas, state, state.time);
    updateHud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

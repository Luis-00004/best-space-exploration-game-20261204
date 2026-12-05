// Starlight Cartographer — deterministic screenshot scenes.
// Each ?shot= scene plays the real rules forward from a fresh seeded world
// with a simple autopilot (steer at the nearest uncharted planet, scan on
// arrival, swing to a station or the star when fuel runs low, keep clear of
// the star's heat). Fixed steps, fixed seed: the same seed always gives the
// same frame, and the frame is what real play looks like.

import { CONFIG, distance } from './config.js';
import { allPlanetsCharted } from './world.js';
import { tryScan } from './scan.js';

export const SHOT_SCENES = {
  // Mid-flight, two planets charted, log alive, fuel about two-thirds.
  // Wide lens: the cover must read as a map — several labelled planets,
  // the star and a belt in one frame.
  cover: { until: (s) => chartedPlanets(s) >= 2, extraSteps: 500, maxSteps: 6000, zoom: 0.30 },
  // Early survey: en route to the first planet, log just opened.
  survey: { steps: 700, zoom: 0.45 },
  // The moment the relic world Ostro is scanned: log flash, gold ring.
  discovery: { until: (s) => s.world.planets[5].charted, extraSteps: 0, maxSteps: 24000, zoom: 0.5 },
  // Mission complete: all six charted, ship home at Hearth Station.
  return: { until: (s) => s.phase === 'won', extraSteps: 240, maxSteps: 30000, zoom: 0.38 },
};

function chartedPlanets(state) {
  return state.world.planets.filter((p) => p.charted).length;
}

// One autopilot decision: a thrust vector for this fixed step.
export function autopilotThrust(state) {
  const { ship, world } = state;
  const starDist = distance(ship.x, ship.y, world.star.x, world.star.y);

  // Too hot near the star: run for open space first.
  if (ship.heat > 55 || (starDist < 700 && ship.heat > 30)) {
    const away = { x: ship.x - world.star.x, y: ship.y - world.star.y };
    return steerToward(ship, ship.x + away.x, ship.y + away.y);
  }
  // Low on fuel: head for the nearest station, or the star to scoop.
  if (ship.fuel < 28) {
    let target = null;
    let best = Infinity;
    for (const station of world.stations) {
      const d = distance(ship.x, ship.y, station.x, station.y);
      if (d < best) {
        best = d;
        target = station;
      }
    }
    if (starDist < best) return steerToward(ship, world.star.x + 420, world.star.y);
    return steerToward(ship, target.x, target.y);
  }
  // All charted: fly home to Hearth Station.
  if (allPlanetsCharted(world)) {
    return steerToward(ship, world.homeStation.x + 120, world.homeStation.y + 90);
  }
  // Otherwise: the nearest uncharted planet.
  let target = null;
  let best = Infinity;
  for (const planet of world.planets) {
    if (planet.charted) continue;
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d < best) {
      best = d;
      target = planet;
    }
  }
  if (!target) return { x: 0, y: 0 };
  return steerToward(ship, target.x, target.y);
}

// Steer with arrival slowdown: aim at a velocity toward the target, thrust
// along the difference between that and the current velocity.
function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 40) return { x: 0, y: 0 };
  const desiredSpeed = Math.min(CONFIG.maxSpeed * 0.85, 60 + d * 0.25);
  const dvx = (dx / d) * desiredSpeed - ship.vx;
  const dvy = (dy / d) * desiredSpeed - ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 8) return { x: 0, y: 0 };
  return { x: dvx / mag, y: dvy / mag };
}

// Run one fixed step of the game through the real update function, with the
// autopilot flying and the scanner firing whenever anything is in range.
export function runShotStep(state, dt, update) {
  state.inputOverride = autopilotThrust(state);
  const found = tryScan(state.ship, state.world, state.cargo, state.clock, state.onDiscovery);
  if (found.length > 0) {
    state.scanPulse = { x: state.ship.x, y: state.ship.y, r: 40, alpha: 0.9 };
  }
  update(dt, state.inputOverride);
}

// Play a scene forward from the fresh world. Returns how many steps ran.
export function playShotScene(state, sceneName, update) {
  const scene = SHOT_SCENES[sceneName] || SHOT_SCENES.cover;
  const dt = 1 / 60;
  let steps = 0;
  const maxSteps = scene.maxSteps || scene.steps || 6000;
  while (steps < maxSteps) {
    runShotStep(state, dt, update);
    steps++;
    if (scene.steps && steps >= scene.steps) break;
    if (scene.until && scene.until(state)) {
      for (let e = 0; e < (scene.extraSteps || 0); e++) {
        runShotStep(state, dt, update);
        steps++;
      }
      break;
    }
    if (state.phase === 'lost') break;
  }
  // Freeze the scan pulse mid-bloom so the discovery frame reads clearly.
  if (state.scanPulse) state.scanPulse.r = 420;
  return steps;
}

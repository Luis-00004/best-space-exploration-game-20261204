// Starlight Cartographer — scanning and discoveries.
// A scan answers: every uncharted body inside range is charted, its resource
// is banked, and the discovery log gets a timestamped line. What you find
// changes the next move: a rich planet is worth the fuel, a relic is worth
// the detour, an anomaly hands you a one-time boost.

import { CONFIG, distance } from './config.js';
import { chartableBodies } from './world.js';

export function createCargo() {
  return { helium3: 0, minerals: 0, relics: 0, credits: 0, discoveries: 0 };
}

// Try to scan from the ship's position. Returns the bodies charted this scan,
// or an empty array when the scanner is still cooling down.
export function tryScan(ship, world, cargo, clockSeconds, onDiscovery) {
  if (ship.scanCooldown > 0) return [];
  ship.scanCooldown = CONFIG.scanCooldown;
  const found = [];
  for (const body of chartableBodies(world)) {
    if (body.charted) continue;
    if (distance(ship.x, ship.y, body.x, body.y) > CONFIG.scanRange) continue;
    body.charted = true;
    body.scannedAt = clockSeconds;
    const reward = rewardFor(body);
    applyReward(cargo, reward);
    found.push({ body, reward });
    onDiscovery(body, reward, clockSeconds);
  }
  return found;
}

function rewardFor(body) {
  if (body.resource === 'relic') {
    return { relics: 1, credits: 150, text: 'RELIC recovered — ancient cartographer cache' };
  }
  if (body.resource === 'helium3') {
    const amount = 10 + body.richness * 8;
    return { helium3: amount, credits: 25 + body.richness * 12, text: `Helium-3 surveyed: ${amount} units` };
  }
  if (body.resource === 'minerals') {
    const amount = 15 + body.richness * 10;
    return { minerals: amount, credits: 20 + body.richness * 10, text: `Mineral survey: ${amount} units` };
  }
  if (body.kind === 'home') {
    return { credits: 10, text: 'Hearth Station charted — home beacon locked' };
  }
  if (body.kind === 'derelict') {
    return { credits: 40, text: 'Derelict station charted — salvage manifest recovered' };
  }
  if (body.bonus === 'fuel') {
    return { fuel: 40, credits: 30, text: 'Anomaly tapped — quantum siphon +40 fuel' };
  }
  return { credits: 60, text: 'Anomaly charted — signal archive +60 credits' };
}

function applyReward(cargo, reward) {
  if (reward.helium3) cargo.helium3 += reward.helium3;
  if (reward.minerals) cargo.minerals += reward.minerals;
  if (reward.relics) cargo.relics += reward.relics;
  if (reward.credits) cargo.credits += reward.credits;
  cargo.discoveries += 1;
}

export function scoreFor(cargo, clockLeft, won) {
  const timeBonus = won ? Math.round(clockLeft) * 2 : 0;
  return cargo.credits + cargo.discoveries * 100 + cargo.relics * 250 + timeBonus;
}

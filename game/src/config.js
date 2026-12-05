// Starlight Cartographer — tuning constants and small shared helpers.
// Every number here is a design decision of this game: fuel that makes a route
// a decision, a clock that makes dawdling cost, and a scan range that rewards
// flying close instead of sniping from afar.

export const CONFIG = {
  worldRadius: 6200,
  missionSeconds: 720, // 12:00 on the mission clock
  shipRadius: 14,
  thrustAccel: 175, // world units per second squared
  maxSpeed: 320,
  drag: 0.22, // gentle drift: the ship keeps sliding after you cut thrust
  fuelMax: 100,
  thrustDrain: 5, // fuel per second while thrusting
  hullMax: 100,
  heatMax: 100,
  scanRange: 950,
  scanCooldown: 1.2,
  starRadius: 230,
  scoopRange: 560, // scoop fuel this close to the star
  scoopRate: 26, // fuel per second while scooping
  heatRate: 30, // heat per second while scooping
  heatCool: 14, // heat shed per second away from the star
  heatDamage: 8, // hull per second while overheated
  stationRange: 200, // refuel + repair this close to a station
  refuelRate: 42,
  repairRate: 6,
  planetCount: 6,
  cameraZoom: 0.62,
};

// Deterministic seeded random: mulberry32. The same seed always builds the
// same star system, so a screenshot scene replays exactly.
export function createRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

export function formatCredits(n) {
  return n.toLocaleString('en-US');
}

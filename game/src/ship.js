// Starlight Cartographer — the survey ship: thrust, drift, fuel, heat, hull.
// The ship never steers like an arcade rocket: thrust adds velocity, drag only
// slowly bleeds it, so every burn is a commitment and stopping takes planning.

import { CONFIG, clamp, distance } from './config.js';

export function createShip(world) {
  return {
    x: world.homeStation.x + 120,
    y: world.homeStation.y + 90,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 4,
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    heat: 0,
    scanCooldown: 0,
    thrusting: false,
    thrustAngle: 0,
    trail: [],
    bumpCooldown: 0,
    stranded: false,
  };
}

// One fixed physics step. `thrust` is {x, y} in [-1, 1] (already normalised),
// `events` collects things the game should announce (scoop, refuel, bumps).
export function stepShip(ship, thrust, world, dt, events) {
  const mag = Math.hypot(thrust.x, thrust.y);
  ship.thrusting = mag > 0.05 && ship.fuel > 0;
  if (ship.thrusting) {
    const nx = thrust.x / mag;
    const ny = thrust.y / mag;
    ship.vx += nx * CONFIG.thrustAccel * dt;
    ship.vy += ny * CONFIG.thrustAccel * dt;
    ship.thrustAngle = Math.atan2(ny, nx);
    ship.angle = ship.thrustAngle;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustDrain * dt);
    pushTrail(ship);
  }
  // Drift: velocity decays slowly, so the ship keeps sliding after a burn.
  const dragFactor = Math.exp(-CONFIG.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World edge: a soft wall that turns the ship back instead of a hard stop.
  const edge = CONFIG.worldRadius;
  const fromCentre = Math.hypot(ship.x, ship.y);
  if (fromCentre > edge) {
    const nx = ship.x / fromCentre;
    const ny = ship.y / fromCentre;
    ship.x = nx * edge;
    ship.y = ny * edge;
    const outward = ship.vx * nx + ship.vy * ny;
    if (outward > 0) {
      ship.vx -= outward * nx * 1.6;
      ship.vy -= outward * ny * 1.6;
    }
    events.push({ type: 'edge' });
  }

  // The star: scoop fuel close in, but heat builds fast — a real trade-off.
  const starDist = distance(ship.x, ship.y, world.star.x, world.star.y);
  if (starDist < CONFIG.starRadius + CONFIG.scoopRange) {
    const before = ship.fuel;
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.scoopRate * dt);
    ship.heat = Math.min(CONFIG.heatMax, ship.heat + CONFIG.heatRate * dt);
    if (ship.fuel > before + 0.01) events.push({ type: 'scoop' });
  } else {
    ship.heat = Math.max(0, ship.heat - CONFIG.heatCool * dt);
  }
  if (ship.heat >= CONFIG.heatMax) {
    ship.hull = Math.max(0, ship.hull - CONFIG.heatDamage * dt);
    events.push({ type: 'overheat' });
  }

  // Stations refuel and patch the hull.
  for (const station of world.stations) {
    if (distance(ship.x, ship.y, station.x, station.y) < CONFIG.stationRange) {
      const beforeFuel = ship.fuel;
      const beforeHull = ship.hull;
      ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.refuelRate * dt);
      ship.hull = Math.min(CONFIG.hullMax, ship.hull + CONFIG.repairRate * dt);
      if (ship.fuel > beforeFuel + 0.01) events.push({ type: 'refuel', station });
      if (ship.hull > beforeHull + 0.01) events.push({ type: 'repair', station });
    }
  }

  // Asteroid bumps: a glancing hit, a hull dent, and a bounce away.
  ship.bumpCooldown = Math.max(0, ship.bumpCooldown - dt);
  for (const belt of world.belts) {
    for (const rock of belt.rocks) {
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.size + CONFIG.shipRadius && ship.bumpCooldown <= 0) {
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 140 + ship.vx * 0.3;
        ship.vy = ny * 140 + ship.vy * 0.3;
        ship.hull = Math.max(0, ship.hull - 6);
        ship.bumpCooldown = 0.6;
        events.push({ type: 'bump', rock });
      }
    }
  }

  // Planets are charted from range, but ramming one still dents the hull.
  for (const planet of world.planets) {
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d < planet.radius + CONFIG.shipRadius && ship.bumpCooldown <= 0) {
      const nx = (ship.x - planet.x) / (d || 1);
      const ny = (ship.y - planet.y) / (d || 1);
      ship.x = planet.x + nx * (planet.radius + CONFIG.shipRadius + 2);
      ship.y = planet.y + ny * (planet.radius + CONFIG.shipRadius + 2);
      const outward = ship.vx * nx + ship.vy * ny;
      if (outward < 0) {
        ship.vx -= outward * nx * 1.8;
        ship.vy -= outward * ny * 1.8;
      }
      ship.hull = Math.max(0, ship.hull - 4);
      ship.bumpCooldown = 0.6;
      events.push({ type: 'bump', planet });
    }
  }

  // The star itself is lethal up close.
  if (starDist < world.star.radius + CONFIG.shipRadius && ship.bumpCooldown <= 0) {
    const nx = (ship.x - world.star.x) / (starDist || 1);
    const ny = (ship.y - world.star.y) / (starDist || 1);
    ship.vx = nx * 220;
    ship.vy = ny * 220;
    ship.hull = Math.max(0, ship.hull - 12);
    ship.bumpCooldown = 0.8;
    events.push({ type: 'burn' });
  }

  if (ship.scanCooldown > 0) ship.scanCooldown -= dt;
  if (ship.fuel <= 0 && speed < 5) ship.stranded = true;

  // Age the thrust trail.
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    ship.trail[i].life -= dt * 1.4;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
}

function pushTrail(ship) {
  const bx = ship.x - Math.cos(ship.thrustAngle) * 16;
  const by = ship.y - Math.sin(ship.thrustAngle) * 16;
  ship.trail.push({ x: bx, y: by, life: 0.7 });
  if (ship.trail.length > 42) ship.trail.shift();
}

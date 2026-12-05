// Starlight Cartographer — the star system itself.
// One seeded generator builds everything the player can fly to: a star to
// scoop from, six named planets (each with its own look and resource), two
// asteroid belts, two derelict stations and three anomalies. Nothing here is
// copied from any other game: names, colours and orbits are this game's own.

import { CONFIG, createRng } from './config.js';

const PLANET_DEFS = [
  {
    name: 'Vireo',
    kind: 'Verdant world',
    base: '#3fae6a',
    deep: '#14532d',
    band: '#8fd6a4',
    resource: 'minerals',
    richness: 2,
  },
  {
    name: 'Kestrel',
    kind: 'Rust desert',
    base: '#c96a3b',
    deep: '#5c2410',
    band: '#e8a06a',
    resource: 'minerals',
    richness: 3,
  },
  {
    name: 'Halcyon',
    kind: 'Ice world',
    base: '#7fc4e8',
    deep: '#123a5c',
    band: '#d8f0ff',
    resource: 'helium3',
    richness: 3,
  },
  {
    name: 'Thessaly',
    kind: 'Violet gas giant',
    base: '#8a6fd6',
    deep: '#2c1a5e',
    band: '#c3aef2',
    resource: 'helium3',
    richness: 4,
  },
  {
    name: 'Nadir',
    kind: 'Dark rock',
    base: '#8a8f98',
    deep: '#23262b',
    band: '#c2c7cf',
    resource: 'minerals',
    richness: 4,
  },
  {
    name: 'Ostro',
    kind: 'Relic world',
    base: '#d9a441',
    deep: '#4d3208',
    band: '#f2d488',
    resource: 'relic',
    richness: 5,
  },
];

const STATION_DEFS = [
  { name: 'Hearth Station', kind: 'home', x: 760, y: -420 },
  { name: 'Vesper Hulk', kind: 'derelict', x: -3450, y: 2150 },
  { name: 'Astraea Wreck', kind: 'derelict', x: 3900, y: 3050 },
];

const ANOMALY_DEFS = [
  { name: 'Whisper Anomaly', bonus: 'fuel' },
  { name: 'Pale Signal', bonus: 'credits' },
  { name: 'Hollow Choir', bonus: 'fuel' },
];

export function generateWorld(seed) {
  const rng = createRng(seed);
  const planets = PLANET_DEFS.map((def, i) => {
    const orbit = 1050 + i * 640 + rng() * 260;
    const angle = (i / PLANET_DEFS.length) * Math.PI * 2 + (rng() - 0.5) * 0.7;
    const x = Math.cos(angle) * orbit;
    const y = Math.sin(angle) * orbit;
    const radius = def.resource === 'relic' ? 62 : 46 + rng() * 44;
    const moons = [];
    const moonCount = rng() < 0.55 ? 1 : 0;
    for (let m = 0; m < moonCount; m++) {
      moons.push({
        name: def.name + ' ' + ['I', 'II'][m],
        orbit: radius + 42 + rng() * 26,
        angle: rng() * Math.PI * 2,
        radius: 9 + rng() * 7,
        speed: 0.12 + rng() * 0.2,
      });
    }
    const craters = [];
    const craterCount = 3 + Math.floor(rng() * 5);
    for (let c = 0; c < craterCount; c++) {
      craters.push({
        dx: (rng() - 0.5) * radius * 1.2,
        dy: (rng() - 0.5) * radius * 1.2,
        r: 3 + rng() * radius * 0.16,
      });
    }
    return {
      id: 'planet-' + i,
      ...def,
      x,
      y,
      orbit,
      radius,
      moons,
      craters,
      charted: false,
      scannedAt: null,
    };
  });

  const belts = [
    { radius: 2560, rocks: makeBeltRocks(rng, 2560, 84) },
    { radius: 4380, rocks: makeBeltRocks(rng, 4380, 96) },
  ];

  const stations = STATION_DEFS.map((def) => ({
    id: def.name.toLowerCase().replace(/[^a-z]+/g, '-'),
    name: def.name,
    kind: def.kind,
    x: def.x,
    y: def.y,
    radius: 46,
    charted: false,
    scannedAt: null,
  }));

  const anomalies = ANOMALY_DEFS.map((def, i) => {
    const angle = 0.9 + i * 2.1 + rng() * 0.5;
    const orbit = 4800 + rng() * 900;
    return {
      id: 'anomaly-' + i,
      name: def.name,
      bonus: def.bonus,
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      radius: 54,
      phase: rng() * Math.PI * 2,
      charted: false,
      scannedAt: null,
    };
  });

  const starfield = [];
  for (let layer = 0; layer < 3; layer++) {
    const layerStars = [];
    const count = 150 - layer * 30;
    for (let i = 0; i < count; i++) {
      layerStars.push({
        x: (rng() * 2 - 1) * (CONFIG.worldRadius + 800),
        y: (rng() * 2 - 1) * (CONFIG.worldRadius + 800),
        size: 0.6 + rng() * (1.6 - layer * 0.4),
        twinkle: rng() * Math.PI * 2,
        warm: rng() < 0.25,
      });
    }
    starfield.push({ parallax: 0.25 + layer * 0.22, stars: layerStars });
  }

  return {
    seed,
    star: { x: 0, y: 0, radius: CONFIG.starRadius, name: 'Ember Star' },
    planets,
    belts,
    stations,
    anomalies,
    starfield,
    homeStation: stations[0],
  };
}

function makeBeltRocks(rng, radius, count) {
  const rocks = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
    const r = radius + (rng() - 0.5) * 260;
    const size = 6 + rng() * 16;
    const points = [];
    const vertices = 6 + Math.floor(rng() * 3);
    for (let v = 0; v < vertices; v++) {
      const a = (v / vertices) * Math.PI * 2;
      const d = size * (0.7 + rng() * 0.5);
      points.push({ x: Math.cos(a) * d, y: Math.sin(a) * d });
    }
    rocks.push({
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      size,
      points,
      spin: (rng() - 0.5) * 0.4,
      angle: rng() * Math.PI * 2,
    });
  }
  return rocks;
}

export function chartableBodies(world) {
  return [...world.planets, ...world.stations, ...world.anomalies];
}

export function planetsCharted(world) {
  return world.planets.filter((p) => p.charted).length;
}

export function allPlanetsCharted(world) {
  return world.planets.every((p) => p.charted);
}

// Starlight Cartographer — everything the eye sees, drawn on canvas.
// Planets are painted with radial gradients, bands and seeded craters so each
// reads as a place; the ship is a bright silhouette with a visible flame and
// a fading trail; labels are drawn in screen space so they stay legible at
// any zoom. A corner minimap shows the whole system at a glance.

import { CONFIG, clamp, distance } from './config.js';

export function createCamera() {
  return { x: 0, y: 0, zoom: CONFIG.cameraZoom };
}

export function updateCamera(camera, ship, canvas, dt) {
  const targetX = ship.x;
  const targetY = ship.y;
  const t = 1 - Math.exp(-4 * dt);
  camera.x += (targetX - camera.x) * t;
  camera.y += (targetY - camera.y) * t;
  // Screenshot scenes may widen the lens so the frame reads as a map;
  // live play always uses the standard zoom.
  camera.zoom = camera.zoomOverride ?? CONFIG.cameraZoom;
}

export function worldToScreen(camera, canvas, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom + canvas.width / 2,
    y: (wy - camera.y) * camera.zoom + canvas.height / 2,
  };
}

export function screenToWorld(camera, canvas, sx, sy) {
  return {
    x: (sx - canvas.width / 2) / camera.zoom + camera.x,
    y: (sy - canvas.height / 2) / camera.zoom + camera.y,
  };
}

export function drawScene(ctx, canvas, state, time) {
  const { world, ship, camera } = state;
  const w = canvas.width;
  const h = canvas.height;

  // Deep-space backdrop.
  const bg = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, Math.max(w, h) * 0.75);
  bg.addColorStop(0, '#0a1226');
  bg.addColorStop(0.6, '#05070f');
  bg.addColorStop(1, '#02030a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawStarfield(ctx, canvas, world, camera, time);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawStar(ctx, world.star, time);
  drawBelts(ctx, world, time);
  for (const station of world.stations) drawStation(ctx, station, time);
  for (const anomaly of world.anomalies) drawAnomaly(ctx, anomaly, time);
  for (const planet of world.planets) drawPlanet(ctx, planet, time);
  drawScanPulse(ctx, state);
  drawBeacon(ctx, state);
  drawShipTrail(ctx, ship);
  drawShip(ctx, ship, time, camera.zoom);
  ctx.restore();

  drawLabels(ctx, canvas, state, time);
}

function drawStarfield(ctx, canvas, world, camera, time) {
  for (const layer of world.starfield) {
    const ox = canvas.width / 2 - camera.x * camera.zoom * layer.parallax;
    const oy = canvas.height / 2 - camera.y * camera.zoom * layer.parallax;
    for (const star of layer.stars) {
      const sx = star.x * camera.zoom * layer.parallax + ox;
      const sy = star.y * camera.zoom * layer.parallax + oy;
      if (sx < -10 || sx > canvas.width + 10 || sy < -10 || sy > canvas.height + 10) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = star.warm ? '#ffe6b8' : '#cfe4ff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, star, time) {
  const pulse = 1 + 0.03 * Math.sin(time * 0.8);
  const r = star.radius * pulse;
  const glow = ctx.createRadialGradient(star.x, star.y, r * 0.2, star.x, star.y, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(star.x - r * 0.25, star.y - r * 0.25, r * 0.1, star.x, star.y, r);
  body.addColorStop(0, '#fff7d6');
  body.addColorStop(0.55, '#ffd76a');
  body.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(star.x, star.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBelts(ctx, world, time) {
  for (const belt of world.belts) {
    ctx.strokeStyle = 'rgba(150, 160, 190, 0.10)';
    ctx.lineWidth = 240 / 1;
    ctx.beginPath();
    ctx.arc(0, 0, belt.radius, 0, Math.PI * 2);
    ctx.stroke();
    for (const rock of belt.rocks) {
      const a = rock.angle + time * rock.spin * 0.05;
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(a);
      ctx.fillStyle = '#6d7280';
      ctx.strokeStyle = '#3a3e48';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rock.points[0].x, rock.points[0].y);
      for (let i = 1; i < rock.points.length; i++) ctx.lineTo(rock.points[i].x, rock.points[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawPlanet(ctx, planet, time) {
  // Moons orbit visibly.
  for (const moon of planet.moons) {
    const a = moon.angle + time * moon.speed * 0.4;
    const mx = planet.x + Math.cos(a) * moon.orbit;
    const my = planet.y + Math.sin(a) * moon.orbit;
    ctx.strokeStyle = 'rgba(160, 180, 220, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, moon.orbit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#9aa4b5';
    ctx.beginPath();
    ctx.arc(mx, my, moon.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const r = planet.radius;
  const grad = ctx.createRadialGradient(
    planet.x - r * 0.35, planet.y - r * 0.35, r * 0.1,
    planet.x, planet.y, r,
  );
  grad.addColorStop(0, planet.base);
  grad.addColorStop(0.7, planet.base);
  grad.addColorStop(1, planet.deep);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Latitude bands and seeded craters give each planet a face.
  ctx.save();
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = planet.band;
  for (let i = 0; i < 3; i++) {
    const y = planet.y - r * 0.5 + i * r * 0.5;
    ctx.fillRect(planet.x - r, y, r * 2, r * 0.16);
  }
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = planet.deep;
  for (const crater of planet.craters) {
    ctx.beginPath();
    ctx.arc(planet.x + crater.dx, planet.y + crater.dy, crater.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // A charted planet wears a gold survey ring; an uncharted one a faint ring.
  // (The "CHARTED ✓" in the label above the planet says the rest.)
  ctx.strokeStyle = planet.charted ? '#ffd76a' : 'rgba(200, 220, 255, 0.35)';
  ctx.lineWidth = planet.charted ? 3 : 1.5;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, r + 7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStation(ctx, station, time) {
  const blink = 0.5 + 0.5 * Math.sin(time * 2.4);
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(Math.sin(time * 0.1) * 0.05);
  ctx.fillStyle = station.kind === 'home' ? '#2b6cb0' : '#5a4a35';
  ctx.strokeStyle = station.kind === 'home' ? '#7fd4ff' : '#c9a86a';
  ctx.lineWidth = 2.5;
  ctx.fillRect(-34, -12, 68, 24);
  ctx.strokeRect(-34, -12, 68, 24);
  ctx.fillRect(-12, -26, 24, 14);
  ctx.strokeRect(-12, -26, 24, 14);
  ctx.beginPath();
  ctx.arc(34, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 215, 106, ${0.4 + blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(-34, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (station.charted) {
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(station.x, station.y, station.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAnomaly(ctx, anomaly, time) {
  const r = anomaly.radius * (1 + 0.08 * Math.sin(time * 1.8 + anomaly.phase));
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(190, 140, 255, ${0.5 - i * 0.14})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(anomaly.x, anomaly.y, r * (0.5 + i * 0.25), time * (0.4 + i * 0.2) + anomaly.phase, time * (0.4 + i * 0.2) + anomaly.phase + Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#e6d4ff';
  ctx.beginPath();
  ctx.arc(anomaly.x, anomaly.y, 5, 0, Math.PI * 2);
  ctx.fill();
  if (anomaly.charted) {
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(anomaly.x, anomaly.y, r + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScanPulse(ctx, state) {
  const pulse = state.scanPulse;
  if (!pulse) return;
  ctx.strokeStyle = `rgba(127, 212, 255, ${pulse.alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, pulse.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(127, 212, 255, ${pulse.alpha * 0.5})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, pulse.r * 0.7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBeacon(ctx, state) {
  const beacon = state.beacon;
  const ship = state.ship;
  if (beacon.x === null || beacon.x === undefined) return;
  ctx.strokeStyle = 'rgba(255, 200, 90, 0.55)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(beacon.x, beacon.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffc857';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(beacon.x - 18, beacon.y);
  ctx.lineTo(beacon.x + 18, beacon.y);
  ctx.moveTo(beacon.x, beacon.y - 18);
  ctx.lineTo(beacon.x, beacon.y + 18);
  ctx.stroke();
}

function drawShipTrail(ctx, ship) {
  for (const p of ship.trail) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.55;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5 + p.life * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, ship, time, zoom) {
  // Keep the ship readable when the camera zooms out for a wide shot: never
  // let the silhouette shrink below roughly 30 screen pixels long.
  const shipScale = Math.min(2.4, Math.max(1, 0.62 / (zoom || 0.62)));
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(shipScale, shipScale);
  if (ship.thrusting) {
    // Deterministic flicker: a function of time only, so a screenshot scene
    // replays the same flame frame after frame.
    const flick = 14 + Math.sin(time * 40) * 4 + Math.sin(time * 97) * 2;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fill();
  }
  // The survey ship: a dart silhouette with surveyor-orange trim.
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#ff8c42';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Labels in screen space: names, distances and scan hints stay readable.
function drawLabels(ctx, canvas, state, time) {
  const { world, ship, camera } = state;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const starPos = worldToScreen(camera, canvas, world.star.x, world.star.y);
  drawLabel(ctx, starPos.x, starPos.y - (world.star.radius + 26) * camera.zoom, 'EMBER STAR', '#ffb347', true);

  for (const planet of world.planets) {
    const pos = worldToScreen(camera, canvas, planet.x, planet.y);
    if (pos.x < -80 || pos.x > canvas.width + 80 || pos.y < -60 || pos.y > canvas.height + 60) continue;
    const d = Math.round(distance(ship.x, ship.y, planet.x, planet.y));
    const labelY = pos.y - (planet.radius + 30) * camera.zoom;
    const sub = `${planet.kind} · ${d} u · ${planet.charted ? 'CHARTED ✓' : 'UNSCANNED'}`;
    // Keep the whole label on screen: clamp its centre so neither line clips
    // at the canvas edge, and keep it below the top HUD bar.
    const nameW = ctx.measureText(planet.name.toUpperCase()).width + 14;
    ctx.font = '12px system-ui, sans-serif';
    const subW = ctx.measureText(sub).width + 14;
    const halfW = Math.max(nameW, subW) / 2 + 18;
    const cx = clamp(pos.x, halfW, canvas.width - halfW);
    const cy = Math.max(112, labelY);
    drawLabel(ctx, cx, cy, planet.name.toUpperCase(), planet.charted ? '#ffd76a' : '#e8f2ff', true);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(210, 225, 250, 0.85)';
    ctx.fillText(sub, cx, cy + 17);
  }
  for (const station of world.stations) {
    const pos = worldToScreen(camera, canvas, station.x, station.y);
    if (pos.x < -80 || pos.x > canvas.width + 80 || pos.y < -60 || pos.y > canvas.height + 60) continue;
    drawLabel(ctx, pos.x, pos.y - 52, station.name.toUpperCase(), station.kind === 'home' ? '#7fd4ff' : '#d8c9a3', false);
  }
  for (const anomaly of world.anomalies) {
    const pos = worldToScreen(camera, canvas, anomaly.x, anomaly.y);
    if (pos.x < -80 || pos.x > canvas.width + 80 || pos.y < -60 || pos.y > canvas.height + 60) continue;
    drawLabel(ctx, pos.x, pos.y - (anomaly.radius + 24) * camera.zoom, anomaly.name.toUpperCase(), '#c9aef2', false);
  }
}

function drawLabel(ctx, x, y, text, color, bold) {
  ctx.font = (bold ? 'bold 14px' : '13px') + ' system-ui, sans-serif';
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 10, w, 20, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 0.5);
}

// The corner minimap: the whole system, the ship, and what is charted.
export function drawMinimap(miniCtx, state) {
  const { world, ship } = state;
  const size = miniCtx.canvas.width;
  const half = size / 2;
  const scale = half / (CONFIG.worldRadius + 300);
  miniCtx.clearRect(0, 0, size, size);
  miniCtx.fillStyle = 'rgba(4, 8, 20, 0.85)';
  miniCtx.fillRect(0, 0, size, size);
  miniCtx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
  miniCtx.strokeRect(0.5, 0.5, size - 1, size - 1);
  const toMini = (x, y) => ({ x: half + x * scale, y: half + y * scale });

  for (const belt of world.belts) {
    miniCtx.strokeStyle = 'rgba(150, 160, 190, 0.25)';
    miniCtx.beginPath();
    miniCtx.arc(half, half, belt.radius * scale, 0, Math.PI * 2);
    miniCtx.stroke();
  }
  const starPos = toMini(world.star.x, world.star.y);
  miniCtx.fillStyle = '#ffb347';
  miniCtx.beginPath();
  miniCtx.arc(starPos.x, starPos.y, 5, 0, Math.PI * 2);
  miniCtx.fill();
  for (const planet of world.planets) {
    const p = toMini(planet.x, planet.y);
    miniCtx.fillStyle = planet.charted ? '#ffd76a' : '#e8f2ff';
    miniCtx.beginPath();
    miniCtx.arc(p.x, p.y, planet.charted ? 4 : 3, 0, Math.PI * 2);
    miniCtx.fill();
  }
  for (const station of world.stations) {
    const p = toMini(station.x, station.y);
    miniCtx.fillStyle = station.kind === 'home' ? '#7fd4ff' : '#c9a86a';
    miniCtx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  for (const anomaly of world.anomalies) {
    const p = toMini(anomaly.x, anomaly.y);
    miniCtx.strokeStyle = '#c9aef2';
    miniCtx.beginPath();
    miniCtx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    miniCtx.stroke();
  }
  const shipPos = toMini(ship.x, ship.y);
  miniCtx.fillStyle = '#ff8c42';
  miniCtx.beginPath();
  miniCtx.arc(shipPos.x, shipPos.y, 4, 0, Math.PI * 2);
  miniCtx.fill();
  miniCtx.strokeStyle = '#ffffff';
  miniCtx.beginPath();
  miniCtx.arc(shipPos.x, shipPos.y, 6.5, 0, Math.PI * 2);
  miniCtx.stroke();
}

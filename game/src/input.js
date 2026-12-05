// Starlight Cartographer — keyboard and mouse.
// WASD / arrows thrust, Space or E scans, mouse click drops a nav beacon (and
// scans a body if you click close to one). Holding the mouse button thrusts
// toward the cursor, for players who prefer to steer by pointing.

export function createInput(canvas, toWorld) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  const beacon = { x: null, y: null };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    Space: 'scan', KeyE: 'scan',
  };

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (action) {
      keys.add(action);
      if (action === 'scan' || event.code.startsWith('Arrow')) event.preventDefault();
    }
    if (event.code === 'KeyR') keys.add('restart');
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
    if (event.code === 'KeyR') keys.delete('restart');
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    mouse.down = true;
    mouse.x = event.clientX - canvas.getBoundingClientRect().left;
    mouse.y = event.clientY - canvas.getBoundingClientRect().top;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.clicked = true;
    mouse.clickX = event.clientX - rect.left;
    mouse.clickY = event.clientY - rect.top;
    const worldPoint = toWorld(mouse.clickX, mouse.clickY);
    beacon.x = worldPoint.x;
    beacon.y = worldPoint.y;
  });

  return {
    keys,
    mouse,
    beacon,
    // Thrust vector from keys, or toward the cursor while the mouse is held.
    thrustVector(ship) {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x === 0 && y === 0 && mouse.down) {
        const worldPoint = toWorld(mouse.x, mouse.y);
        const dx = worldPoint.x - ship.x;
        const dy = worldPoint.y - ship.y;
        const d = Math.hypot(dx, dy);
        if (d > 30) {
          x = dx / d;
          y = dy / d;
        }
      }
      const mag = Math.hypot(x, y);
      if (mag > 1) {
        x /= mag;
        y /= mag;
      }
      return { x, y };
    },
    scanPressed() {
      return keys.has('scan');
    },
    consumeScanKey() {
      keys.delete('scan');
    },
    consumeClick() {
      const was = mouse.clicked;
      mouse.clicked = false;
      return was;
    },
    restartPressed() {
      return keys.has('restart');
    },
    consumeRestart() {
      keys.delete('restart');
    },
  };
}
